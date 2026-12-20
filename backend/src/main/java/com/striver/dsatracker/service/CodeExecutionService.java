package com.striver.dsatracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.striver.dsatracker.dto.AttemptDto.*;
import com.striver.dsatracker.dto.CodeExecutionDto.*;
import com.striver.dsatracker.entity.AttemptResult;
import com.striver.dsatracker.entity.SheetQuestion;
import com.striver.dsatracker.exception.ResourceNotFoundException;
import com.striver.dsatracker.repository.SheetQuestionRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;

@Service
public class CodeExecutionService {

    private static final String PORTABLE_CPP_HEADERS = """
        #include <iostream>
        #include <vector>
        #include <string>
        #include <algorithm>
        #include <unordered_map>
        #include <unordered_set>
        #include <map>
        #include <set>
        #include <queue>
        #include <stack>
        #include <cmath>
        #include <numeric>
        #include <climits>
        using namespace std;
        """;

    private final SheetQuestionRepository sheetQuestionRepository;
    private final AttemptService attemptService;
    private final ErrorHintService errorHintService;
    private final GeminiCodeReviewService geminiCodeReviewService;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;
    private final String wandboxUrl;

    public CodeExecutionService(
        SheetQuestionRepository sheetQuestionRepository,
        AttemptService attemptService,
        ErrorHintService errorHintService,
        GeminiCodeReviewService geminiCodeReviewService,
        ObjectMapper objectMapper,
        @Value("${app.runner.wandbox-url:https://wandbox.org/api/compile.json}") String wandboxUrl
    ) {
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.attemptService = attemptService;
        this.errorHintService = errorHintService;
        this.geminiCodeReviewService = geminiCodeReviewService;
        this.objectMapper = objectMapper;
        this.restTemplate = new RestTemplate();
        this.wandboxUrl = wandboxUrl;
    }

    public ExecuteCodeResponse execute(Long userId, Long sheetQuestionId, ExecuteCodeRequest req) {
        SheetQuestion sq = sheetQuestionRepository.findByIdWithDetails(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));

        String wrappedCode = wrapWithDriverIfNeeded(req.language(), req.code(), sq.getQuestion().getFunctionMeta());
        String stdin = (req.stdin() != null && !req.stdin().isBlank())
            ? req.stdin()
            : (req.submit() && sq.getQuestion().getSampleInput() != null ? sq.getQuestion().getSampleInput() : "");

        RunOutcome outcome = tryLocalExecution(req.language(), wrappedCode, stdin);
        if (outcome == null) {
            outcome = executeViaWandbox(req.language(), wrappedCode, stdin);
        }

        AttemptResult result = outcome.result();
        String effectiveExpected = (req.expectedOutput() != null && !req.expectedOutput().isBlank())
            ? req.expectedOutput()
            : (req.submit() && (req.stdin() == null || req.stdin().isBlank()) ? sq.getQuestion().getSampleOutput() : null);

        if (result == AttemptResult.ACCEPTED && effectiveExpected != null && !effectiveExpected.isBlank()) {
            String actualNorm = normalize(outcome.stdout());
            String expectedNorm = normalize(effectiveExpected);
            result = actualNorm.equals(expectedNorm) ? AttemptResult.ACCEPTED : AttemptResult.WRONG_ANSWER;
        }

        GeminiCodeReviewService.AiReviewResult aiReview = null;
        if (req.submit()) {
            String compilerErr = !outcome.compileOutput().isBlank() ? outcome.compileOutput() : outcome.stderr();
            aiReview = geminiCodeReviewService.reviewSubmission(sq.getQuestion(), req.language(), req.code(), result, compilerErr);
            if (aiReview != null && aiReview.verdict() != null
                && result == AttemptResult.ACCEPTED && aiReview.verdict() != AttemptResult.OTHER) {
                result = aiReview.verdict();
            }
        }

        String hint;
        if (aiReview != null && (aiReview.failingTestCase() != null || aiReview.suggestion() != null)) {
            hint = aiReview.failingTestCase() != null ? aiReview.failingTestCase() : aiReview.suggestion();
        } else {
            hint = errorHintService.generateHint(result, req.language(), outcome.stderr(), outcome.compileOutput(), sq);
        }

        boolean recorded = false;
        Integer attemptNumber = null;
        if (req.submit() && result != AttemptResult.OTHER) {
            // Only record execution verdict and submitted code in DB; AI review details stay transient.
            String note = result == AttemptResult.ACCEPTED ? "In-app submit passed" : "In-app submit failed (" + result + ")";
            AttemptItemDto saved = attemptService.recordAttempt(
                userId,
                sheetQuestionId,
                new CreateAttemptRequest(req.language(), result, null, note, req.code())
            );
            recorded = true;
            attemptNumber = saved.attemptNumber();
        }

        return new ExecuteCodeResponse(
            result,
            outcome.stdout(),
            outcome.stderr(),
            outcome.compileOutput(),
            outcome.exitCode(),
            hint,
            recorded,
            attemptNumber,
            aiReview != null ? aiReview.summary() : null,
            aiReview != null ? aiReview.timeComplexity() : null,
            aiReview != null ? aiReview.spaceComplexity() : null,
            aiReview != null ? aiReview.isOptimal() : null,
            aiReview != null ? aiReview.failingTestCase() : null,
            aiReview != null ? aiReview.suggestion() : null
        );
    }

    private record RunOutcome(AttemptResult result, String stdout, String stderr, String compileOutput, Integer exitCode) {}

    private RunOutcome tryLocalExecution(String language, String code, String stdin) {
        String lang = language.trim().toLowerCase();
        Path tempDir = null;
        try {
            tempDir = Files.createTempDirectory("basecase_run_");
            return switch (lang) {
                case "c++", "cpp" -> runLocalCpp(tempDir, code, stdin);
                case "java" -> runLocalJava(tempDir, code, stdin);
                case "python", "python3" -> runLocalInterpreted(tempDir, "main.py", "python3", code, stdin);
                case "javascript", "js", "node" -> runLocalInterpreted(tempDir, "main.js", "node", code, stdin);
                default -> null;
            };
        } catch (IOException e) {
            return null;
        } finally {
            if (tempDir != null) {
                try (var walk = Files.walk(tempDir)) {
                    walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                        try { Files.deleteIfExists(p); } catch (IOException ignored) {}
                    });
                } catch (IOException ignored) {}
            }
        }
    }

    private RunOutcome runLocalCpp(Path dir, String code, String stdin) throws IOException {
        Path src = dir.resolve("main.cpp");
        Path bin = dir.resolve("main");
        Files.writeString(src, code, StandardCharsets.UTF_8);

        ProcessResult comp = runProcess(dir, List.of("g++", "-std=c++17", "-O2", src.toString(), "-o", bin.toString()), "", 10);
        if (comp == null) return null; // g++ not installed
        if (comp.timedOut() || comp.exitCode() != 0) {
            return new RunOutcome(AttemptResult.COMPILATION_ERROR, "", "", comp.stderr() + comp.stdout(), comp.exitCode());
        }

        ProcessResult run = runProcess(dir, List.of(bin.toString()), stdin, 5);
        if (run == null) return null;
        if (run.timedOut()) {
            return new RunOutcome(AttemptResult.TIME_LIMIT_EXCEEDED, run.stdout(), "Time Limit Exceeded (5s)", "", 124);
        }
        AttemptResult res = run.exitCode() == 0 ? AttemptResult.ACCEPTED : AttemptResult.RUNTIME_ERROR;
        return new RunOutcome(res, run.stdout(), run.stderr(), "", run.exitCode());
    }

    private RunOutcome runLocalJava(Path dir, String code, String stdin) throws IOException {
        Path src = dir.resolve("Main.java");
        Files.writeString(src, code, StandardCharsets.UTF_8);

        ProcessResult comp = runProcess(dir, List.of("javac", src.toString()), "", 10);
        if (comp == null) return null;
        if (comp.timedOut() || comp.exitCode() != 0) {
            return new RunOutcome(AttemptResult.COMPILATION_ERROR, "", "", comp.stderr() + comp.stdout(), comp.exitCode());
        }

        ProcessResult run = runProcess(dir, List.of("java", "-cp", dir.toString(), "Main"), stdin, 5);
        if (run == null) return null;
        if (run.timedOut()) {
            return new RunOutcome(AttemptResult.TIME_LIMIT_EXCEEDED, run.stdout(), "Time Limit Exceeded (5s)", "", 124);
        }
        AttemptResult res = run.exitCode() == 0 ? AttemptResult.ACCEPTED : AttemptResult.RUNTIME_ERROR;
        return new RunOutcome(res, run.stdout(), run.stderr(), "", run.exitCode());
    }

    private RunOutcome runLocalInterpreted(Path dir, String fileName, String cmd, String code, String stdin) throws IOException {
        Path src = dir.resolve(fileName);
        Files.writeString(src, code, StandardCharsets.UTF_8);

        ProcessResult run = runProcess(dir, List.of(cmd, src.toString()), stdin, 5);
        if (run == null) return null;
        if (run.timedOut()) {
            return new RunOutcome(AttemptResult.TIME_LIMIT_EXCEEDED, run.stdout(), "Time Limit Exceeded (5s)", "", 124);
        }
        AttemptResult res = run.exitCode() == 0 ? AttemptResult.ACCEPTED : AttemptResult.RUNTIME_ERROR;
        return new RunOutcome(res, run.stdout(), run.stderr(), "", run.exitCode());
    }

    private record ProcessResult(int exitCode, String stdout, String stderr, boolean timedOut) {}

    private ProcessResult runProcess(Path workDir, List<String> cmd, String stdin, int timeoutSeconds) {
        try {
            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.directory(workDir.toFile());
            Process proc = pb.start();
            try (var os = proc.getOutputStream()) {
                os.write(stdin.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }
            boolean finished = proc.waitFor(timeoutSeconds, TimeUnit.SECONDS);
            if (!finished) {
                proc.destroyForcibly();
                return new ProcessResult(124, "", "Process timed out", true);
            }
            String stdout = new String(proc.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            String stderr = new String(proc.getErrorStream().readAllBytes(), StandardCharsets.UTF_8);
            return new ProcessResult(proc.exitValue(), stdout, stderr, false);
        } catch (IOException e) {
            return null; // Binary not installed locally -> fallback to Wandbox
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new ProcessResult(1, "", "Execution interrupted", false);
        }
    }

    private RunOutcome executeViaWandbox(String language, String code, String stdin) {
        String compiler = switch (language.trim().toLowerCase()) {
            case "c++", "cpp" -> "gcc-head";
            case "java" -> "openjdk-head";
            case "python", "python3" -> "cpython-head";
            case "javascript", "js", "node" -> "nodejs-head";
            default -> "gcc-head";
        };
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            Map<String, Object> payload = Map.of(
                "compiler", compiler,
                "code", code,
                "stdin", stdin
            );
            ResponseEntity<String> resp = restTemplate.postForEntity(wandboxUrl, new HttpEntity<>(payload, headers), String.class);
            JsonNode root = objectMapper.readTree(resp.getBody());

            String compErr = root.path("compiler_error").asText("");
            String compMsg = root.path("compiler_message").asText("");
            String statusStr = root.path("status").asText("0");
            int exitCode = statusStr.isBlank() ? 0 : Integer.parseInt(statusStr);
            String stdout = root.path("program_output").asText("");
            String stderr = root.path("program_error").asText("");

            if (!compErr.isBlank() || (exitCode != 0 && stdout.isBlank() && stderr.isBlank() && !compMsg.isBlank())) {
                return new RunOutcome(AttemptResult.COMPILATION_ERROR, "", "", compErr.isBlank() ? compMsg : compErr, exitCode);
            }
            if (exitCode != 0) {
                return new RunOutcome(AttemptResult.RUNTIME_ERROR, stdout, stderr, "", exitCode);
            }
            return new RunOutcome(AttemptResult.ACCEPTED, stdout, stderr, "", 0);
        } catch (Exception ex) {
            return new RunOutcome(
                AttemptResult.OTHER,
                "",
                "Compiler service unreachable (" + ex.getMessage() + "). Ensure outbound network is enabled or record attempt manually.",
                "",
                1
            );
        }
    }

    private String normalize(String s) {
        return s.replace("\r\n", "\n").trim();
    }

    private record ParamSpec(String name, String type) {}
    private record FunctionMeta(String name, List<ParamSpec> params, String returnType, boolean manual) {}

    private FunctionMeta parseMeta(String functionMetaJson) {
        if (functionMetaJson == null || functionMetaJson.isBlank()) return null;
        try {
            JsonNode node = objectMapper.readTree(functionMetaJson);
            if (node.path("manual").asBoolean(false)) return null;
            String fnName = node.path("name").asText("");
            if (fnName.isBlank()) return null;
            List<ParamSpec> params = new ArrayList<>();
            for (JsonNode p : node.path("params")) {
                params.add(new ParamSpec(p.path("name").asText(), p.path("type").asText()));
            }
            String retType = node.path("return").path("type").asText("void");
            return new FunctionMeta(fnName, params, retType, false);
        } catch (Exception e) {
            return null;
        }
    }

    private boolean isSupportedStandardType(String t) {
        return switch (t) {
            case "integer", "long", "double", "boolean", "string", "integer[]", "string[]", "integer[][]", "void" -> true;
            default -> false;
        };
    }

    String wrapWithDriverIfNeeded(String language, String userCode, String functionMetaJson) {
        String lang = language.trim().toLowerCase();
        FunctionMeta meta = parseMeta(functionMetaJson);
        boolean canUseMeta = meta != null
            && meta.params().stream().allMatch(p -> isSupportedStandardType(p.type()))
            && isSupportedStandardType(meta.returnType());

        return switch (lang) {
            case "python", "python3" -> {
                if (userCode.contains("__main__")) yield userCode;
                if (canUseMeta && userCode.contains("def " + meta.name())) {
                    yield buildPythonDriver(userCode, meta);
                }
                yield "import sys\n\n" + userCode + "\n\nif __name__ == \"__main__\":\n    Solution().solve()\n";
            }
            case "javascript", "js", "node" -> {
                if (userCode.contains("readFileSync")) yield userCode;
                if (canUseMeta && userCode.contains(meta.name())) {
                    yield buildJsDriver(userCode, meta);
                }
                yield userCode + "\n\nconst fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\nnew Solution().solve(input);\n";
            }
            case "c++", "cpp" -> {
                if (userCode.contains("int main(") || userCode.contains("int main (")) yield userCode;
                if (canUseMeta && userCode.contains(meta.name() + "(")) {
                    yield buildCppDriver(userCode, meta);
                }
                yield PORTABLE_CPP_HEADERS + "\n" + userCode
                    + "\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    Solution sol;\n    sol.solve();\n    return 0;\n}\n";
            }
            case "java" -> {
                if (userCode.contains("class Main")) yield userCode;
                if (canUseMeta && userCode.contains(meta.name() + "(")) {
                    yield buildJavaDriver(userCode, meta);
                }
                yield "import java.util.*;\n\n" + userCode
                    + "\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        new Solution().solve(sc);\n    }\n}\n";
            }
            default -> userCode;
        };
    }

    private String buildPythonDriver(String userCode, FunctionMeta meta) {
        int n = meta.params().size();
        String call = "res = sol." + meta.name() + "(*args[:" + n + "])";
        String out = meta.returnType().equals("void")
            ? "print(json.dumps(args[0], separators=(',', ':')))"
            : "print(json.dumps(res, separators=(',', ':')) if isinstance(res, (list, bool)) else res)";
        return """
            import sys, json
            from typing import List, Optional

            """ + userCode + """

            if __name__ == "__main__":
                lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]
                args = []
                for l in lines:
                    try:
                        args.append(json.loads(l))
                    except Exception:
                        args.append(l)
                sol = Solution()
                """ + call + "\n    " + out + "\n";
    }

    private String buildJsDriver(String userCode, FunctionMeta meta) {
        int n = meta.params().size();
        String call = "const res = " + meta.name() + "(...args.slice(0, " + n + "));";
        String out = meta.returnType().equals("void")
            ? "console.log(JSON.stringify(args[0]));"
            : "console.log(typeof res === 'object' || typeof res === 'boolean' ? JSON.stringify(res) : res);";
        return userCode + """

            const fs = require('fs');
            const lines = fs.readFileSync(0, 'utf8').split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
            const args = lines.map(l => { try { return JSON.parse(l); } catch { return l; } });
            """ + call + "\n" + out + "\n";
    }

    private String buildCppDriver(String userCode, FunctionMeta meta) {
        StringBuilder sb = new StringBuilder();
        sb.append(PORTABLE_CPP_HEADERS).append("\n");
        sb.append(userCode).append("\n\n");
        sb.append("""
            static vector<int> _parseIntVec(const string& s) {
                vector<int> res; string num;
                for (char c : s) {
                    if (isdigit(c) || c == '-') num += c;
                    else if (!num.empty()) { res.push_back(stoi(num)); num.clear(); }
                }
                if (!num.empty()) res.push_back(stoi(num));
                return res;
            }
            static vector<string> _parseStrVec(const string& s) {
                vector<string> res; string cur; bool inQ = false;
                for (char c : s) {
                    if (c == '"') { if (inQ) { res.push_back(cur); cur.clear(); } inQ = !inQ; }
                    else if (inQ) cur += c;
                }
                return res;
            }
            static vector<vector<int>> _parseIntMat(const string& s) {
                vector<vector<int>> res;
                int depth = 0; string cur;
                for (char c : s) {
                    if (c == '[') { depth++; if (depth == 2) cur.clear(); }
                    else if (c == ']') { if (depth == 2) res.push_back(_parseIntVec(cur)); depth--; }
                    else if (depth == 2) cur += c;
                }
                return res;
            }
            static string _stripQuotes(string s) {
                if (s.size() >= 2 && s.front() == '"' && s.back() == '"') return s.substr(1, s.size() - 2);
                return s;
            }
            int main() {
                ios::sync_with_stdio(false);
                cin.tie(nullptr);
                vector<string> lines; string line;
                while (getline(cin, line)) {
                    if (!line.empty() && line.back() == '\\r') line.pop_back();
                    if (!line.empty()) lines.push_back(line);
                }
                Solution sol;
            """);

        List<String> argNames = new ArrayList<>();
        for (int i = 0; i < meta.params().size(); i++) {
            ParamSpec p = meta.params().get(i);
            String var = "arg" + i;
            argNames.add(var);
            String lineExpr = "(lines.size() > " + i + " ? lines[" + i + "] : \"\")";
            switch (p.type()) {
                case "integer" -> sb.append("    int ").append(var).append(" = lines.size() > ").append(i).append(" ? stoi(lines[").append(i).append("]) : 0;\n");
                case "long" -> sb.append("    long long ").append(var).append(" = lines.size() > ").append(i).append(" ? stoll(lines[").append(i).append("]) : 0;\n");
                case "double" -> sb.append("    double ").append(var).append(" = lines.size() > ").append(i).append(" ? stod(lines[").append(i).append("]) : 0.0;\n");
                case "boolean" -> sb.append("    bool ").append(var).append(" = lines.size() > ").append(i).append(" && lines[").append(i).append("] == \"true\";\n");
                case "string" -> sb.append("    string ").append(var).append(" = _stripQuotes(").append(lineExpr).append(");\n");
                case "integer[]" -> sb.append("    vector<int> ").append(var).append(" = _parseIntVec(").append(lineExpr).append(");\n");
                case "string[]" -> sb.append("    vector<string> ").append(var).append(" = _parseStrVec(").append(lineExpr).append(");\n");
                case "integer[][]" -> sb.append("    vector<vector<int>> ").append(var).append(" = _parseIntMat(").append(lineExpr).append(");\n");
            }
        }

        String callArgs = String.join(", ", argNames);
        if (meta.returnType().equals("void")) {
            sb.append("    sol.").append(meta.name()).append("(").append(callArgs).append(");\n");
            if (!meta.params().isEmpty() && meta.params().get(0).type().equals("integer[]")) {
                sb.append("    cout << \"[\"; for (size_t i = 0; i < arg0.size(); ++i) cout << (i ? \",\" : \"\") << arg0[i]; cout << \"]\\n\";\n");
            }
        } else {
            sb.append("    auto res = sol.").append(meta.name()).append("(").append(callArgs).append(");\n");
            switch (meta.returnType()) {
                case "boolean" -> sb.append("    cout << (res ? \"true\" : \"false\") << \"\\n\";\n");
                case "integer[]" -> sb.append("    cout << \"[\"; for (size_t i = 0; i < res.size(); ++i) cout << (i ? \",\" : \"\") << res[i]; cout << \"]\\n\";\n");
                case "string[]" -> sb.append("    cout << \"[\"; for (size_t i = 0; i < res.size(); ++i) cout << (i ? \",\" : \"\") << \"\\\"\" << res[i] << \"\\\"\"; cout << \"]\\n\";\n");
                case "integer[][]" -> sb.append("    cout << \"[\"; for (size_t i = 0; i < res.size(); ++i) { cout << (i ? \",[\" : \"[\"); for (size_t j = 0; j < res[i].size(); ++j) cout << (j ? \",\" : \"\") << res[i][j]; cout << \"]\"; } cout << \"]\\n\";\n");
                default -> sb.append("    cout << res << \"\\n\";\n");
            }
        }
        sb.append("    return 0;\n}\n");
        return sb.toString();
    }

    private String buildJavaDriver(String userCode, FunctionMeta meta) {
        StringBuilder sb = new StringBuilder();
        sb.append("import java.util.*;\n\n");
        sb.append(userCode).append("\n\n");
        sb.append("""
            public class Main {
                static int[] _parseIntArr(String s) {
                    s = s.replaceAll("[\\\\[\\\\]\\\\s]", "");
                    if (s.isEmpty()) return new int[0];
                    String[] p = s.split(",");
                    int[] a = new int[p.length];
                    for (int i = 0; i < p.length; i++) a[i] = Integer.parseInt(p[i]);
                    return a;
                }
                static String _stripQuotes(String s) {
                    if (s.length() >= 2 && s.startsWith("\\"") && s.endsWith("\\"")) return s.substring(1, s.length() - 1);
                    return s;
                }
                public static void main(String[] args) {
                    Scanner sc = new Scanner(System.in);
                    List<String> lines = new ArrayList<>();
                    while (sc.hasNextLine()) {
                        String l = sc.nextLine().trim();
                        if (!l.isEmpty()) lines.add(l);
                    }
                    Solution sol = new Solution();
            """);

        List<String> argNames = new ArrayList<>();
        for (int i = 0; i < meta.params().size(); i++) {
            ParamSpec p = meta.params().get(i);
            String var = "arg" + i;
            argNames.add(var);
            String lineExpr = "(lines.size() > " + i + " ? lines.get(" + i + ") : \"\")";
            switch (p.type()) {
                case "integer" -> sb.append("        int ").append(var).append(" = lines.size() > ").append(i).append(" ? Integer.parseInt(lines.get(").append(i).append(")) : 0;\n");
                case "long" -> sb.append("        long ").append(var).append(" = lines.size() > ").append(i).append(" ? Long.parseLong(lines.get(").append(i).append(")) : 0L;\n");
                case "double" -> sb.append("        double ").append(var).append(" = lines.size() > ").append(i).append(" ? Double.parseDouble(lines.get(").append(i).append(")) : 0.0;\n");
                case "boolean" -> sb.append("        boolean ").append(var).append(" = lines.size() > ").append(i).append(" && lines.get(").append(i).append(").equals(\"true\");\n");
                case "string" -> sb.append("        String ").append(var).append(" = _stripQuotes(").append(lineExpr).append(");\n");
                case "integer[]" -> sb.append("        int[] ").append(var).append(" = _parseIntArr(").append(lineExpr).append(");\n");
                default -> sb.append("        String ").append(var).append(" = ").append(lineExpr).append(";\n");
            }
        }

        String callArgs = String.join(", ", argNames);
        if (meta.returnType().equals("void")) {
            sb.append("        sol.").append(meta.name()).append("(").append(callArgs).append(");\n");
            if (!meta.params().isEmpty() && meta.params().get(0).type().equals("integer[]")) {
                sb.append("        System.out.println(Arrays.toString(arg0).replace(\" \", \"\"));\n");
            }
        } else if (meta.returnType().equals("integer[]")) {
            sb.append("        System.out.println(Arrays.toString(sol.").append(meta.name()).append("(").append(callArgs).append(")).replace(\" \", \"\"));\n");
        } else {
            sb.append("        System.out.println(sol.").append(meta.name()).append("(").append(callArgs).append("));\n");
        }
        sb.append("    }\n}\n");
        return sb.toString();
    }
}

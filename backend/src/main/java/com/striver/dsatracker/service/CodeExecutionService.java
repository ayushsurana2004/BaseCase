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

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class CodeExecutionService {

    private final SheetQuestionRepository sheetQuestionRepository;
    private final AttemptService attemptService;
    private final ErrorHintService errorHintService;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;
    private final String pistonUrl;

    public CodeExecutionService(
        SheetQuestionRepository sheetQuestionRepository,
        AttemptService attemptService,
        ErrorHintService errorHintService,
        ObjectMapper objectMapper,
        @Value("${app.runner.piston-url:https://emkc.org/api/v2/piston/execute}") String pistonUrl
    ) {
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.attemptService = attemptService;
        this.errorHintService = errorHintService;
        this.objectMapper = objectMapper;
        this.restTemplate = new RestTemplate();
        this.pistonUrl = pistonUrl;
    }

    public ExecuteCodeResponse execute(Long userId, Long sheetQuestionId, ExecuteCodeRequest req) {
        SheetQuestion sq = sheetQuestionRepository.findByIdWithDetails(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));

        LangSpec spec = mapLanguage(req.language());
        String wrappedCode = wrapWithDriverIfNeeded(req.language(), req.code(), sq.getQuestion().getFunctionMeta());
        Map<String, Object> payload = Map.of(
            "language", spec.pistonLang(),
            "version", spec.version(),
            "files", List.of(Map.of("name", spec.fileName(), "content", wrappedCode)),
            "stdin", req.stdin() != null ? req.stdin() : "",
            "run_timeout", 5000,
            "compile_timeout", 10000
        );

        String stdout = "";
        String stderr = "";
        String compileOutput = "";
        Integer exitCode = null;
        AttemptResult result;

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(payload, headers);
            ResponseEntity<String> resp = restTemplate.postForEntity(pistonUrl, entity, String.class);

            JsonNode root = objectMapper.readTree(resp.getBody());
            JsonNode compileNode = root.path("compile");
            if (!compileNode.isMissingNode() && compileNode.path("code").asInt(0) != 0) {
                compileOutput = compileNode.path("stderr").asText("") + compileNode.path("stdout").asText("");
                exitCode = compileNode.path("code").asInt(1);
                result = AttemptResult.COMPILATION_ERROR;
            } else {
                JsonNode runNode = root.path("run");
                stdout = runNode.path("stdout").asText("");
                stderr = runNode.path("stderr").asText("");
                exitCode = runNode.path("code").asInt(0);
                String signal = runNode.path("signal").asText("");

                if ("SIGKILL".equalsIgnoreCase(signal) || stderr.toLowerCase().contains("timed out")) {
                    result = AttemptResult.TIME_LIMIT_EXCEEDED;
                } else if (exitCode != 0) {
                    result = AttemptResult.RUNTIME_ERROR;
                } else if (req.expectedOutput() != null && !req.expectedOutput().isBlank()) {
                    String actualNorm = normalize(stdout);
                    String expectedNorm = normalize(req.expectedOutput());
                    result = actualNorm.equals(expectedNorm) ? AttemptResult.ACCEPTED : AttemptResult.WRONG_ANSWER;
                } else {
                    result = AttemptResult.ACCEPTED;
                }
            }
        } catch (Exception ex) {
            stderr = "Compiler service unreachable (" + ex.getMessage() + "). Ensure outbound network is enabled or record attempt manually.";
            result = AttemptResult.OTHER;
        }

        String hint = errorHintService.generateHint(result, req.language(), stderr, compileOutput, sq);

        boolean recorded = false;
        Integer attemptNumber = null;
        if (req.submit() && result != AttemptResult.OTHER) {
            String note = hint != null ? "In-app run • " + hint : "In-app run passed";
            AttemptItemDto saved = attemptService.recordAttempt(
                userId,
                sheetQuestionId,
                new CreateAttemptRequest(req.language(), result, null, note, req.code())
            );
            recorded = true;
            attemptNumber = saved.attemptNumber();
        }

        return new ExecuteCodeResponse(result, stdout, stderr, compileOutput, exitCode, hint, recorded, attemptNumber);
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
                yield "#include <bits/stdc++.h>\nusing namespace std;\n\n" + userCode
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
        sb.append("#include <bits/stdc++.h>\nusing namespace std;\n\n");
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

    private record LangSpec(String pistonLang, String version, String fileName) {}

    private LangSpec mapLanguage(String lang) {
        return switch (lang.trim().toLowerCase()) {
            case "c++", "cpp" -> new LangSpec("c++", "10.2.0", "main.cpp");
            case "java" -> new LangSpec("java", "15.0.2", "Main.java");
            case "python", "python3" -> new LangSpec("python", "3.10.0", "main.py");
            case "javascript", "js", "node" -> new LangSpec("javascript", "18.15.0", "main.js");
            default -> new LangSpec("c++", "10.2.0", "main.cpp");
        };
    }
}

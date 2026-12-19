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
        String wrappedCode = wrapWithDriverIfNeeded(req.language(), req.code());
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

    /**
     * Wraps user-written Solution class/method with a standard main() driver
     * when the user only edits inside the predefined Solution function.
     */
    String wrapWithDriverIfNeeded(String language, String userCode) {
        String lang = language.trim().toLowerCase();
        return switch (lang) {
            case "c++", "cpp" -> {
                if (userCode.contains("int main(") || userCode.contains("int main (")) {
                    yield userCode;
                }
                yield """
                    #include <bits/stdc++.h>
                    using namespace std;

                    """ + userCode + """

                    int main() {
                        ios::sync_with_stdio(false);
                        cin.tie(nullptr);
                        Solution sol;
                        sol.solve();
                        return 0;
                    }
                    """;
            }
            case "java" -> {
                if (userCode.contains("class Main")) {
                    yield userCode;
                }
                yield """
                    import java.util.*;

                    """ + userCode + """

                    public class Main {
                        public static void main(String[] args) {
                            Scanner sc = new Scanner(System.in);
                            new Solution().solve(sc);
                        }
                    }
                    """;
            }
            case "python", "python3" -> {
                if (userCode.contains("__main__")) {
                    yield userCode;
                }
                yield """
                    import sys

                    """ + userCode + """

                    if __name__ == "__main__":
                        Solution().solve()
                    """;
            }
            case "javascript", "js", "node" -> {
                if (userCode.contains("readFileSync")) {
                    yield userCode;
                }
                yield userCode + """

                    const fs = require('fs');
                    const input = fs.readFileSync(0, 'utf8').trim();
                    new Solution().solve(input);
                    """;
            }
            default -> userCode;
        };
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

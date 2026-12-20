package com.striver.dsatracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.striver.dsatracker.entity.AttemptResult;
import com.striver.dsatracker.entity.Question;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
public class GeminiCodeReviewService {

    private static final Logger log = LoggerFactory.getLogger(GeminiCodeReviewService.class);

    public record AiReviewResult(
        AttemptResult verdict,
        String timeComplexity,
        String spaceComplexity,
        Boolean isOptimal,
        String summary,
        String failingTestCase,
        String suggestion
    ) {}

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;
    private final String apiKey;
    private volatile String activeModel;

    public GeminiCodeReviewService(
        ObjectMapper objectMapper,
        @Value("${app.gemini.api-key:}") String apiKey,
        @Value("${app.gemini.model:gemini-3.5-flash-lite}") String model
    ) {
        this.objectMapper = objectMapper;
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.activeModel = model != null && !model.isBlank() ? model.trim() : "gemini-3.5-flash-lite";

        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(5000);
        rf.setReadTimeout(20000);
        this.restTemplate = new RestTemplate(rf);
    }

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public AiReviewResult reviewSubmission(
        Question question,
        String language,
        String code,
        AttemptResult compilerResult,
        String compilerError
    ) {
        if (!isConfigured()) {
            return new AiReviewResult(
                null, null, null, null,
                "AI review skipped: GEMINI_API_KEY is not configured on the backend.",
                null, null
            );
        }

        String desc = question.getDescription() != null ? question.getDescription() : "";
        if (desc.length() > 3000) {
            desc = desc.substring(0, 3000) + "...";
        }

        String prompt = """
            You are a strict LeetCode online judge and algorithm reviewer.
            Evaluate the user's %s solution for the problem below against ALL edge cases and constraints.

            Problem: %s (Difficulty: %s)
            Description & Constraints:
            %s

            Local compiler/sample-run outcome: %s
            Compiler/runtime error (if any): %s

            User Code:
            ```%s
            %s
            ```

            Respond ONLY with valid JSON (no markdown fences) matching this exact schema:
            {
              "verdict": "ACCEPTED | WRONG_ANSWER | TIME_LIMIT_EXCEEDED | RUNTIME_ERROR | COMPILATION_ERROR",
              "timeComplexity": "e.g. O(n)",
              "spaceComplexity": "e.g. O(1)",
              "isOptimal": true,
              "summary": "1 concise sentence explaining if it passes all test cases and LeetCode constraints",
              "failingTestCase": "Concrete failing input + expected vs actual output if verdict is not ACCEPTED, else empty string",
              "suggestion": "Actionable fix or optimization suggestion (or brief praise + edge-case note if optimal)"
            }

            Rules:
            - If the local compiler already failed with COMPILATION_ERROR, RUNTIME_ERROR, TIME_LIMIT_EXCEEDED, or WRONG_ANSWER, do NOT return ACCEPTED.
            - If the code is a hardcoded return or incomplete stub, return WRONG_ANSWER with a concrete failingTestCase.
            - If time complexity is too slow for the constraints (e.g. O(n^2) for n <= 10^5), return TIME_LIMIT_EXCEEDED and explain the optimal approach in suggestion.
            - If logic fails any edge case (empty/single element, duplicates, negatives, overflow, disconnected graph, etc.), return WRONG_ANSWER and provide the exact failingTestCase.
            """.formatted(
            language,
            question.getTitle(),
            question.getDifficulty(),
            desc,
            compilerResult.name(),
            compilerError != null ? compilerError : "",
            language,
            code
        );

        try {
            return callGemini(activeModel, prompt, question.getSlug());
        } catch (HttpStatusCodeException ex) {
            if (ex.getStatusCode().value() == 404 || ex.getStatusCode().value() == 400) {
                String discovered = discoverFlashModel();
                if (discovered != null && !discovered.equals(activeModel)) {
                    try {
                        AiReviewResult res = callGemini(discovered, prompt, question.getSlug());
                        activeModel = discovered;
                        return res;
                    } catch (Exception fallbackEx) {
                        log.warn("Gemini discovered model {} failed for {}: {}", discovered, question.getSlug(), fallbackEx.getMessage());
                    }
                }
            }
            log.warn("Gemini HTTP error {} for {}: {}", ex.getStatusCode().value(), question.getSlug(), ex.getResponseBodyAsString());
            return new AiReviewResult(
                null, null, null, null,
                "AI review unavailable (HTTP " + ex.getStatusCode().value() + "). Only local compiler check ran.",
                null, null
            );
        } catch (Exception e) {
            log.warn("Gemini code review failed for {}: {}", question.getSlug(), e.getMessage());
            return new AiReviewResult(
                null, null, null, null,
                "AI review unavailable (" + e.getClass().getSimpleName() + "). Only local compiler check ran.",
                null, null
            );
        }
    }

    private String discoverFlashModel() {
        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models?key=" + apiKey;
            ResponseEntity<String> resp = restTemplate.getForEntity(url, String.class);
            JsonNode models = objectMapper.readTree(resp.getBody()).path("models");
            String fallback = null;
            if (models.isArray()) {
                for (JsonNode m : models) {
                    String name = m.path("name").asText("").replaceFirst("^models/", "");
                    JsonNode methods = m.path("supportedGenerationMethods");
                    boolean supportsGenerate = false;
                    if (methods.isArray()) {
                        for (JsonNode meth : methods) {
                            if ("generateContent".equals(meth.asText())) {
                                supportsGenerate = true;
                                break;
                            }
                        }
                    }
                    if (!supportsGenerate || !name.contains("gemini")) continue;
                    if (name.contains("tts") || name.contains("image") || name.contains("nano-banana")
                        || name.contains("transcribe") || name.contains("robotics") || name.contains("computer-use")) {
                        continue;
                    }
                    if (name.equals("gemini-3.5-flash-lite") || name.equals("gemini-flash-latest")) return name;
                    if (name.contains("flash") && fallback == null) fallback = name;
                    if (fallback == null) fallback = name;
                }
            }
            return fallback;
        } catch (Exception e) {
            log.warn("Failed to list Gemini models: {}", e.getMessage());
            return null;
        }
    }

    private AiReviewResult callGemini(String targetModel, String prompt, String slug) throws Exception {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
            + targetModel + ":generateContent?key=" + apiKey;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        Map<String, Object> body = Map.of(
            "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
            "generationConfig", Map.of(
                "responseMimeType", "application/json",
                "temperature", 0.1
            )
        );

        ResponseEntity<String> resp = restTemplate.postForEntity(url, new HttpEntity<>(body, headers), String.class);
        JsonNode root = objectMapper.readTree(resp.getBody());
        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
        String text = "";
        if (parts.isArray()) {
            for (JsonNode part : parts) {
                if (!part.path("thought").asBoolean(false)) {
                    String t = part.path("text").asText("");
                    if (!t.isBlank()) text = t;
                }
            }
        }
        if (text.isBlank()) {
            log.warn("Gemini ({}) returned empty response for {}", targetModel, slug);
            return new AiReviewResult(
                null, null, null, null,
                "AI review returned an empty response. Only local compiler check ran.",
                null, null
            );
        }

        String cleaned = text.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "").trim();
        }

        JsonNode parsed = objectMapper.readTree(cleaned);
        AttemptResult verdict = parseVerdict(parsed.path("verdict").asText(""));
        String tc = parsed.path("timeComplexity").asText(null);
        String sc = parsed.path("spaceComplexity").asText(null);
        Boolean opt = parsed.has("isOptimal") ? parsed.path("isOptimal").asBoolean() : null;
        String summary = parsed.path("summary").asText(null);
        String failing = parsed.path("failingTestCase").asText("");
        String suggestion = parsed.path("suggestion").asText(null);

        return new AiReviewResult(verdict, tc, sc, opt, summary, failing.isBlank() ? null : failing, suggestion);
    }

    private AttemptResult parseVerdict(String raw) {
        if (raw == null) return AttemptResult.OTHER;
        return switch (raw.trim().toUpperCase()) {
            case "ACCEPTED" -> AttemptResult.ACCEPTED;
            case "WRONG_ANSWER" -> AttemptResult.WRONG_ANSWER;
            case "TIME_LIMIT_EXCEEDED" -> AttemptResult.TIME_LIMIT_EXCEEDED;
            case "RUNTIME_ERROR" -> AttemptResult.RUNTIME_ERROR;
            case "COMPILATION_ERROR" -> AttemptResult.COMPILATION_ERROR;
            default -> AttemptResult.OTHER;
        };
    }
}

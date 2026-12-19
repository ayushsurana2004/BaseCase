package com.striver.dsatracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.striver.dsatracker.entity.Question;
import com.striver.dsatracker.repository.QuestionRepository;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class LeetCodeSyncService {

    private final QuestionRepository questionRepository;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate = new RestTemplate();

    public LeetCodeSyncService(QuestionRepository questionRepository, ObjectMapper objectMapper) {
        this.questionRepository = questionRepository;
        this.objectMapper = objectMapper;
    }

    /**
     * Lazy-loads and caches full LeetCode description, sample testcases, functionMeta,
     * and starterCode on first open for any Problem Bank question.
     */
    @Transactional
    public Question ensureDetailsLoaded(Question q) {
        if (q.getDescription() != null && !q.getDescription().isBlank() && q.getStarterCode() != null) {
            return q;
        }
        String slug = q.getSlug();
        if (slug == null || slug.isBlank()) return q;

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("User-Agent", "Mozilla/5.0");

            Map<String, Object> body = Map.of(
                "query", "query q($s: String!) { question(titleSlug: $s) { content exampleTestcaseList metaData codeSnippets { langSlug code } } }",
                "variables", Map.of("s", slug)
            );
            ResponseEntity<String> resp = restTemplate.postForEntity(
                "https://leetcode.com/graphql",
                new HttpEntity<>(body, headers),
                String.class
            );

            JsonNode qNode = objectMapper.readTree(resp.getBody()).path("data").path("question");
            if (qNode.isMissingNode() || qNode.isNull()) return q;

            String html = qNode.path("content").asText("");
            if (!html.isBlank()) {
                String text = htmlToText(html);
                q.setDescription(text);

                JsonNode exList = qNode.path("exampleTestcaseList");
                if (exList.isArray() && exList.size() > 0) {
                    q.setSampleInput(exList.get(0).asText(""));
                }
                Matcher outMatch = Pattern.compile("Output:\\s*([^\\n]+)", Pattern.CASE_INSENSITIVE).matcher(text);
                if (outMatch.find()) {
                    q.setSampleOutput(outMatch.group(1).trim());
                }
            }

            String meta = qNode.path("metaData").asText("");
            if (!meta.isBlank()) {
                q.setFunctionMeta(meta);
            }

            Map<String, String> snippets = new LinkedHashMap<>();
            for (JsonNode s : qNode.path("codeSnippets")) {
                String lang = s.path("langSlug").asText("");
                String code = s.path("code").asText("");
                if (lang.equals("cpp")) snippets.put("C++", injectComment("C++", code));
                else if (lang.equals("java")) snippets.put("Java", injectComment("Java", code));
                else if (lang.equals("python3")) snippets.put("Python", injectComment("Python", code));
                else if (lang.equals("javascript")) snippets.put("JavaScript", injectComment("JavaScript", code));
            }
            if (!snippets.isEmpty()) {
                q.setStarterCode(objectMapper.writeValueAsString(snippets));
            }

            return questionRepository.save(q);
        } catch (Exception ignored) {
            return q;
        }
    }

    private String injectComment(String lang, String code) {
        if (code == null) return "";
        if ("Python".equals(lang)) {
            if (code.contains("# Write your solution here")) return code;
            return code.replaceFirst(":\\s*$", ":\n        # Write your solution here\n        pass\n");
        }
        if (code.contains("// Write your solution here")) return code;
        return code.replaceFirst("\\{\\s*\\n\\s*\\}", "{\n        // Write your solution here\n        \n    }");
    }

    private String htmlToText(String html) {
        return html
            .replaceAll("(?i)<sup>(.*?)</sup>", "^$1")
            .replaceAll("(?i)<sub>(.*?)</sub>", "_$1")
            .replaceAll("(?i)<li>", "• ")
            .replaceAll("(?i)</li>", "\n")
            .replaceAll("(?i)</p>", "\n\n")
            .replaceAll("(?i)</pre>", "\n\n")
            .replaceAll("(?i)<br\\s*/?>", "\n")
            .replaceAll("<[^>]+>", "")
            .replace("&nbsp;", " ")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&amp;", "&")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace("&lfloor;", "⌊")
            .replace("&rfloor;", "⌋")
            .replace("&le;", "<=")
            .replace("&ge;", ">=")
            .replace("&times;", "×")
            .replaceAll("\\n{3,}", "\n\n")
            .trim();
    }
}

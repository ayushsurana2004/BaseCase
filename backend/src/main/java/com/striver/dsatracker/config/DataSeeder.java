package com.striver.dsatracker.config;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.*;

@Component
public class DataSeeder implements CommandLineRunner {

    private final SheetRepository sheetRepository;
    private final TopicRepository topicRepository;
    private final QuestionRepository questionRepository;
    private final SheetQuestionRepository sheetQuestionRepository;
    private final UserRepository userRepository;
    private final UserQuestionProgressRepository progressRepository;
    private final QuestionAttemptRepository attemptRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final com.striver.dsatracker.service.CatalogueCacheService catalogueCacheService;

    public DataSeeder(
        SheetRepository sheetRepository,
        TopicRepository topicRepository,
        QuestionRepository questionRepository,
        SheetQuestionRepository sheetQuestionRepository,
        UserRepository userRepository,
        UserQuestionProgressRepository progressRepository,
        QuestionAttemptRepository attemptRepository,
        PasswordEncoder passwordEncoder,
        ObjectMapper objectMapper,
        com.striver.dsatracker.service.CatalogueCacheService catalogueCacheService
    ) {
        this.sheetRepository = sheetRepository;
        this.topicRepository = topicRepository;
        this.questionRepository = questionRepository;
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.userRepository = userRepository;
        this.progressRepository = progressRepository;
        this.attemptRepository = attemptRepository;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
        this.catalogueCacheService = catalogueCacheService;
    }

    private record SeedQuestionItem(
        int questionNumber,
        int displayOrder,
        String chapter,
        String section,
        String topic,
        String pattern,
        String difficulty,
        String title,
        String slug,
        String leetcodeUrl,
        String gfgUrl,
        String tufUrl,
        String description,
        String sampleInput,
        String sampleOutput,
        String functionMeta,
        String starterCode
    ) {}

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (sheetRepository.count() == 0) {
            seedSheetsAndQuestions();
        } else {
            syncQuestionMetadata();
            ensureLeetCodeBankSeeded();
        }
        if (userRepository.count() == 0) {
            seedDemoUserAndSampleActivity();
        }
        catalogueCacheService.evict();
    }

    private void ensureLeetCodeBankSeeded() throws Exception {
        if (sheetRepository.findBySlug("leetcode-bank").isPresent()) {
            return;
        }
        Map<String, Topic> topicCache = new HashMap<>();
        for (Topic t : topicRepository.findAll()) topicCache.put(t.getSlug(), t);
        Map<String, Question> questionCache = new HashMap<>();
        for (Question q : questionRepository.findAll()) questionCache.put(q.getSlug(), q);

        List<SeedQuestionItem> bankItems = loadJson("data/leetcode_bank.json");
        Sheet bankSheet = new Sheet();
        bankSheet.setName("LeetCode Problem Bank");
        bankSheet.setSlug("leetcode-bank");
        bankSheet.setDescription("All unlocked LeetCode problems organized by topic and difficulty (Easy, Medium, Hard).");
        bankSheet.setSourceUrl("https://leetcode.com/problemset/");
        bankSheet.setTotalQuestions(bankItems.size());
        bankSheet = sheetRepository.save(bankSheet);

        seedSheetItems(bankSheet, bankItems, topicCache, questionCache);
    }

    private void syncQuestionMetadata() throws Exception {
        boolean alreadySynced = questionRepository.findBySlug("user-input-output")
            .map(q -> q.getGfgUrl() != null && !q.getGfgUrl().isBlank())
            .orElse(false);
        if (alreadySynced) {
            return;
        }
        Map<String, Question> questionCache = new HashMap<>();
        for (Question q : questionRepository.findAll()) {
            questionCache.put(q.getSlug(), q);
        }
        List<SeedQuestionItem> allItems = new ArrayList<>();
        allItems.addAll(loadJson("data/a2z_questions.json"));
        allItems.addAll(loadJson("data/striver_180_questions.json"));
        allItems.addAll(loadJson("data/leetcode_bank.json"));

        List<Question> toUpdate = new ArrayList<>();
        for (SeedQuestionItem item : allItems) {
            Question q = questionCache.get(item.slug());
            if (q != null && (!Objects.equals(q.getDescription(), item.description())
                || !Objects.equals(q.getStarterCode(), item.starterCode())
                || !Objects.equals(q.getLeetcodeUrl(), item.leetcodeUrl())
                || !Objects.equals(q.getGfgUrl(), item.gfgUrl()))) {
                q.setDescription(item.description());
                q.setSampleInput(item.sampleInput());
                q.setSampleOutput(item.sampleOutput());
                q.setFunctionMeta(item.functionMeta());
                q.setStarterCode(item.starterCode());
                q.setLeetcodeUrl(item.leetcodeUrl());
                q.setGfgUrl(item.gfgUrl());
                toUpdate.add(q);
            }
        }
        if (!toUpdate.isEmpty()) {
            questionRepository.saveAll(toUpdate);
        }
        sheetRepository.findBySlug("striver-a2z").ifPresent(s -> {
            if (!"A to Z".equals(s.getName())) { s.setName("A to Z"); sheetRepository.save(s); }
        });
        sheetRepository.findBySlug("striver-180").ifPresent(s -> {
            if (!"Master Plan".equals(s.getName())) { s.setName("Master Plan"); sheetRepository.save(s); }
        });
    }

    private void seedSheetsAndQuestions() throws Exception {
        Map<String, Topic> topicCache = new HashMap<>();
        for (Topic t : topicRepository.findAll()) {
            topicCache.put(t.getSlug(), t);
        }
        Map<String, Question> questionCache = new HashMap<>();
        for (Question q : questionRepository.findAll()) {
            questionCache.put(q.getSlug(), q);
        }

        List<SeedQuestionItem> a2zItems = loadJson("data/a2z_questions.json");
        List<SeedQuestionItem> s180Items = loadJson("data/striver_180_questions.json");
        List<SeedQuestionItem> bankItems = loadJson("data/leetcode_bank.json");

        Sheet a2zSheet = new Sheet();
        a2zSheet.setName("A to Z");
        a2zSheet.setSlug("striver-a2z");
        a2zSheet.setDescription("Complete step-by-step A to Z DSA curriculum from basics to advanced algorithms.");
        a2zSheet.setSourceUrl("https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/");
        a2zSheet.setTotalQuestions(a2zItems.size());
        a2zSheet = sheetRepository.save(a2zSheet);

        Sheet s180Sheet = new Sheet();
        s180Sheet.setName("Master Plan");
        s180Sheet.setSlug("striver-180");
        s180Sheet.setDescription("High-yield interview patterns and curated Master Plan DSA problems.");
        s180Sheet.setSourceUrl("https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns?open=2217%2C2218");
        s180Sheet.setTotalQuestions(s180Items.size());
        s180Sheet = sheetRepository.save(s180Sheet);

        Sheet bankSheet = new Sheet();
        bankSheet.setName("LeetCode Problem Bank");
        bankSheet.setSlug("leetcode-bank");
        bankSheet.setDescription("All unlocked LeetCode problems organized by topic and difficulty (Easy, Medium, Hard).");
        bankSheet.setSourceUrl("https://leetcode.com/problemset/");
        bankSheet.setTotalQuestions(bankItems.size());
        bankSheet = sheetRepository.save(bankSheet);

        seedSheetItems(a2zSheet, a2zItems, topicCache, questionCache);
        seedSheetItems(s180Sheet, s180Items, topicCache, questionCache);
        seedSheetItems(bankSheet, bankItems, topicCache, questionCache);
    }

    private List<SeedQuestionItem> loadJson(String path) throws Exception {
        ClassPathResource resource = new ClassPathResource(path);
        try (InputStream is = resource.getInputStream()) {
            return objectMapper.readValue(is, new TypeReference<>() {});
        }
    }

    private void seedSheetItems(
        Sheet sheet,
        List<SeedQuestionItem> items,
        Map<String, Topic> topicCache,
        Map<String, Question> questionCache
    ) {
        List<SheetQuestion> batch = new ArrayList<>();
        for (SeedQuestionItem item : items) {
            String topicSlug = item.topic().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
            Topic topic = topicCache.computeIfAbsent(topicSlug, s -> {
                Topic t = new Topic();
                t.setName(item.topic());
                t.setSlug(s);
                t.setDisplayOrder(topicCache.size() + 1);
                return topicRepository.save(t);
            });

            Question question = questionCache.computeIfAbsent(item.slug(), s -> {
                Question q = new Question();
                q.setTitle(item.title());
                q.setSlug(s);
                q.setDifficulty(Difficulty.valueOf(item.difficulty()));
                q.setDescription(item.description());
                q.setLeetcodeUrl(item.leetcodeUrl());
                q.setGfgUrl(item.gfgUrl());
                q.setTufUrl(item.tufUrl());
                q.setSampleInput(item.sampleInput());
                q.setSampleOutput(item.sampleOutput());
                q.setFunctionMeta(item.functionMeta());
                q.setStarterCode(item.starterCode());
                return questionRepository.save(q);
            });

            SheetQuestion sq = new SheetQuestion();
            sq.setSheet(sheet);
            sq.setQuestion(question);
            sq.setQuestionNumber(item.questionNumber());
            sq.setTopic(topic);
            sq.setChapter(item.chapter());
            sq.setSection(item.section());
            sq.setPattern(item.pattern());
            sq.setDisplayOrder(item.displayOrder());
            batch.add(sq);
        }
        sheetQuestionRepository.saveAll(batch);
    }

    private void seedDemoUserAndSampleActivity() {
        User ayush = new User();
        ayush.setName("Ayush");
        ayush.setEmail("ayush@strivertracker.dev");
        ayush.setPasswordHash(passwordEncoder.encode("demo1234"));
        ayush = userRepository.save(ayush);

        List<SheetQuestion> allSq = sheetQuestionRepository.findAllWithDetails();
        LocalDateTime now = LocalDateTime.now();

        // Seed realistic progress on a subset of both sheets so the demo dashboard is rich immediately
        int count = 0;
        for (SheetQuestion sq : allSq) {
            String topic = sq.getTopic().getName();
            boolean shouldSeed = count % 5 == 0 || topic.equals("Arrays") && count % 2 == 0 || topic.equals("Dynamic Programming") && count % 3 == 0;
            if (!shouldSeed) {
                count++;
                continue;
            }
            count++;

            UserQuestionProgress prog = new UserQuestionProgress();
            prog.setUser(ayush);
            prog.setSheetQuestion(sq);
            prog.setFavourite(count % 15 == 0);
            prog.setNeedsRevision(count % 10 == 0);

            boolean isSolved = (count % 4 != 0);
            // Make DP slightly lower accuracy so "Topics to Improve" shows realistic insights
            boolean isDp = topic.equals("Dynamic Programming") || topic.equals("Graphs");

            int totalAttempts = isDp ? 3 : (count % 3 == 0 ? 2 : 1);
            LocalDateTime baseTime = now.minusDays((count % 25) + 1).minusHours(count % 12);
            prog.setFirstAttemptedAt(baseTime);

            List<QuestionAttempt> attempts = new ArrayList<>();
            for (int a = 1; a <= totalAttempts; a++) {
                QuestionAttempt qa = new QuestionAttempt();
                qa.setUser(ayush);
                qa.setSheetQuestion(sq);
                qa.setAttemptNumber(a);
                qa.setLanguage(count % 3 == 0 ? "Java" : "C++");
                qa.setAttemptedAt(baseTime.plusMinutes(a * 12L));

                if (isSolved && a == totalAttempts) {
                    qa.setResult(AttemptResult.ACCEPTED);
                    qa.setNotes("Clean optimal approach.");
                } else {
                    qa.setResult(a % 2 == 1 ? AttemptResult.WRONG_ANSWER : AttemptResult.TIME_LIMIT_EXCEEDED);
                    qa.setNotes("Edge case / complexity optimization needed.");
                }
                attempts.add(qa);
            }
            attemptRepository.saveAll(attempts);

            LocalDateTime lastTime = baseTime.plusMinutes(totalAttempts * 12L);
            prog.setLastAttemptedAt(lastTime);
            prog.setUpdatedAt(lastTime);
            if (isSolved) {
                prog.setStatus(SolvingStatus.SOLVED);
                prog.setSolvedAt(lastTime);
                prog.setPersonalNotes("Key pattern: " + sq.getPattern() + ". Time complexity optimal.");
            } else {
                prog.setStatus(SolvingStatus.ATTEMPTED);
                prog.setPersonalNotes("Need to revisit " + sq.getPattern() + " approach.");
            }
            progressRepository.save(prog);
        }
    }
}

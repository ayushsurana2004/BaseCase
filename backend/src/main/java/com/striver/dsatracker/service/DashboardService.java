package com.striver.dsatracker.service;

import com.striver.dsatracker.dto.DashboardDto.*;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.repository.*;
import com.striver.dsatracker.repository.SheetQuestionRepository.SheetQuestionLight;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final SheetRepository sheetRepository;
    private final CatalogueCacheService catalogueCacheService;
    private final UserQuestionProgressRepository progressRepository;
    private final QuestionAttemptRepository attemptRepository;

    public DashboardService(
        SheetRepository sheetRepository,
        CatalogueCacheService catalogueCacheService,
        UserQuestionProgressRepository progressRepository,
        QuestionAttemptRepository attemptRepository
    ) {
        this.sheetRepository = sheetRepository;
        this.catalogueCacheService = catalogueCacheService;
        this.progressRepository = progressRepository;
        this.attemptRepository = attemptRepository;
    }

    public LocalDateTime resolveSince(String range) {
        if (range == null || range.equalsIgnoreCase("all")) return null;
        if (range.equalsIgnoreCase("7d")) return LocalDateTime.now().minusDays(7);
        if (range.equalsIgnoreCase("30d")) return LocalDateTime.now().minusDays(30);
        return null;
    }

    public OverviewResponse getOverview(Long userId, String range) {
        List<SheetQuestionLight> allSq = catalogueCacheService.getAll();
        long totalSheetEntries = allSq.size();
        long totalUniqueQuestions = allSq.stream().map(SheetQuestionLight::questionId).distinct().count();

        List<UserQuestionProgress> progressList = progressRepository.findAllByUserIdWithDetails(userId);

        long solvedEntries = 0;
        long attemptedEntries = 0;
        long favCount = 0;
        long revCount = 0;
        Set<Long> solvedUniqueIds = new HashSet<>();

        for (UserQuestionProgress p : progressList) {
            if (p.isFavourite()) favCount++;
            if (p.isNeedsRevision()) revCount++;
            if (p.getStatus() == SolvingStatus.SOLVED) {
                solvedEntries++;
                solvedUniqueIds.add(p.getSheetQuestion().getQuestion().getId());
            } else if (p.getStatus() == SolvingStatus.ATTEMPTED) {
                attemptedEntries++;
            }
        }
        long unsolvedEntries = totalSheetEntries - solvedEntries;

        LocalDateTime since = resolveSince(range);
        List<QuestionAttempt> attempts = (since == null)
            ? attemptRepository.findAllByUserIdWithDetails(userId)
            : attemptRepository.findAllByUserIdSinceWithDetails(userId, since);

        long totalSub = attempts.size();
        long acceptedSub = attempts.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
        long failedSub = totalSub - acceptedSub;
        Double accuracy = totalSub == 0 ? null : round1((acceptedSub * 100.0) / totalSub);

        // Avg attempts to solve (lifetime across solved questions with attempts)
        List<QuestionAttempt> allAttempts = (since == null) ? attempts : attemptRepository.findAllByUserIdWithDetails(userId);
        Double avgAttemptsToSolve = computeAvgAttemptsToSolve(allAttempts);

        long attemptedOrSolvedQuestions = allAttempts.stream()
            .map(a -> a.getSheetQuestion().getId())
            .distinct()
            .count();
        Double avgAttemptsPerQ = attemptedOrSolvedQuestions == 0
            ? null
            : round1((double) allAttempts.size() / attemptedOrSolvedQuestions);

        return new OverviewResponse(
            totalSheetEntries,
            totalUniqueQuestions,
            solvedEntries,
            solvedUniqueIds.size(),
            attemptedEntries,
            unsolvedEntries,
            favCount,
            revCount,
            totalSub,
            acceptedSub,
            failedSub,
            accuracy,
            avgAttemptsToSolve,
            avgAttemptsPerQ,
            range == null ? "all" : range
        );
    }

    public List<SheetProgressCard> getSheetProgressCards(Long userId, String range) {
        List<Sheet> sheets = sheetRepository.findAll().stream()
            .sorted(Comparator.comparing(Sheet::getId))
            .toList();
        List<SheetQuestionLight> allSq = catalogueCacheService.getAll();
        List<UserQuestionProgress> progressList = progressRepository.findAllByUserIdWithDetails(userId);
        LocalDateTime since = resolveSince(range);
        List<QuestionAttempt> attempts = (since == null)
            ? attemptRepository.findAllByUserIdWithDetails(userId)
            : attemptRepository.findAllByUserIdSinceWithDetails(userId, since);

        Map<Long, UserQuestionProgress> progressMap = progressList.stream()
            .collect(Collectors.toMap(p -> p.getSheetQuestion().getId(), p -> p, (a, b) -> a));

        List<SheetProgressCard> cards = new ArrayList<>();
        for (Sheet sheet : sheets) {
            List<SheetQuestionLight> sheetSqs = allSq.stream()
                .filter(sq -> sq.sheetId().equals(sheet.getId()))
                .toList();
            long total = sheetSqs.size();
            long solved = 0;
            long attempted = 0;
            for (SheetQuestionLight sq : sheetSqs) {
                UserQuestionProgress p = progressMap.get(sq.id());
                if (p != null) {
                    if (p.getStatus() == SolvingStatus.SOLVED) solved++;
                    else if (p.getStatus() == SolvingStatus.ATTEMPTED) attempted++;
                }
            }
            long notStarted = total - solved - attempted;
            double compPct = total == 0 ? 0.0 : round1((solved * 100.0) / total);

            List<QuestionAttempt> sheetAttempts = attempts.stream()
                .filter(a -> a.getSheetQuestion().getSheet().getId().equals(sheet.getId()))
                .toList();
            long totalSub = sheetAttempts.size();
            long accSub = sheetAttempts.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
            Double accPct = totalSub == 0 ? null : round1((accSub * 100.0) / totalSub);

            cards.add(new SheetProgressCard(
                sheet.getId(),
                sheet.getName(),
                sheet.getSlug(),
                total,
                solved,
                attempted,
                notStarted,
                compPct,
                totalSub,
                accSub,
                accPct
            ));
        }
        return cards;
    }

    public DifficultyBreakdownResponse getDifficultyBreakdown(Long userId, String range) {
        List<SheetQuestionLight> allSq = catalogueCacheService.getAll();
        List<UserQuestionProgress> progressList = progressRepository.findAllByUserIdWithDetails(userId);
        LocalDateTime since = resolveSince(range);
        List<QuestionAttempt> attempts = (since == null)
            ? attemptRepository.findAllByUserIdWithDetails(userId)
            : attemptRepository.findAllByUserIdSinceWithDetails(userId, since);

        Map<Long, UserQuestionProgress> progressMap = progressList.stream()
            .collect(Collectors.toMap(p -> p.getSheetQuestion().getId(), p -> p, (a, b) -> a));

        List<DifficultyStatsItem> combined = computeDifficultyStats(allSq, progressMap, attempts);
        List<DifficultyStatsItem> a2z = computeDifficultyStats(
            allSq.stream().filter(sq -> sq.sheetSlug().equals("striver-a2z")).toList(),
            progressMap,
            attempts.stream().filter(a -> a.getSheetQuestion().getSheet().getSlug().equals("striver-a2z")).toList()
        );
        List<DifficultyStatsItem> s180 = computeDifficultyStats(
            allSq.stream().filter(sq -> sq.sheetSlug().equals("striver-180")).toList(),
            progressMap,
            attempts.stream().filter(a -> a.getSheetQuestion().getSheet().getSlug().equals("striver-180")).toList()
        );

        return new DifficultyBreakdownResponse(combined, a2z, s180);
    }

    private List<DifficultyStatsItem> computeDifficultyStats(
        List<SheetQuestionLight> sqs,
        Map<Long, UserQuestionProgress> progressMap,
        List<QuestionAttempt> attempts
    ) {
        List<DifficultyStatsItem> items = new ArrayList<>();
        for (Difficulty diff : Difficulty.values()) {
            List<SheetQuestionLight> matching = sqs.stream()
                .filter(sq -> sq.difficulty() == diff)
                .toList();
            long total = matching.size();
            long solved = 0;
            long attempted = 0;
            for (SheetQuestionLight sq : matching) {
                UserQuestionProgress p = progressMap.get(sq.id());
                if (p != null) {
                    if (p.getStatus() == SolvingStatus.SOLVED) solved++;
                    else if (p.getStatus() == SolvingStatus.ATTEMPTED) attempted++;
                }
            }
            long notStarted = total - solved - attempted;
            double compPct = total == 0 ? 0.0 : round1((solved * 100.0) / total);

            List<QuestionAttempt> diffAttempts = attempts.stream()
                .filter(a -> a.getSheetQuestion().getQuestion().getDifficulty() == diff)
                .toList();
            long totalSub = diffAttempts.size();
            long accSub = diffAttempts.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
            Double accPct = totalSub == 0 ? null : round1((accSub * 100.0) / totalSub);

            items.add(new DifficultyStatsItem(diff, total, solved, attempted, notStarted, compPct, totalSub, accSub, accPct));
        }
        return items;
    }

    public List<TopicAnalysisItem> getTopicAnalysis(Long userId, String range) {
        List<SheetQuestionLight> allSq = catalogueCacheService.getAll();
        List<UserQuestionProgress> progressList = progressRepository.findAllByUserIdWithDetails(userId);
        LocalDateTime since = resolveSince(range);
        List<QuestionAttempt> attempts = (since == null)
            ? attemptRepository.findAllByUserIdWithDetails(userId)
            : attemptRepository.findAllByUserIdSinceWithDetails(userId, since);

        Map<Long, UserQuestionProgress> progressMap = progressList.stream()
            .collect(Collectors.toMap(p -> p.getSheetQuestion().getId(), p -> p, (a, b) -> a));

        Map<Long, List<SheetQuestionLight>> byTopic = allSq.stream()
            .collect(Collectors.groupingBy(SheetQuestionLight::topicId, LinkedHashMap::new, Collectors.toList()));

        Map<Long, List<QuestionAttempt>> attemptsByTopic = attempts.stream()
            .collect(Collectors.groupingBy(a -> a.getSheetQuestion().getTopic().getId()));

        List<TopicAnalysisItem> result = new ArrayList<>();
        for (Map.Entry<Long, List<SheetQuestionLight>> entry : byTopic.entrySet()) {
            List<SheetQuestionLight> sqs = entry.getValue();
            SheetQuestionLight first = sqs.get(0);
            long total = sqs.size();
            long solved = 0;
            long attempted = 0;
            for (SheetQuestionLight sq : sqs) {
                UserQuestionProgress p = progressMap.get(sq.id());
                if (p != null) {
                    if (p.getStatus() == SolvingStatus.SOLVED) solved++;
                    else if (p.getStatus() == SolvingStatus.ATTEMPTED) attempted++;
                }
            }
            long notStarted = total - solved - attempted;
            double compPct = total == 0 ? 0.0 : round1((solved * 100.0) / total);

            List<QuestionAttempt> topicAttempts = attemptsByTopic.getOrDefault(first.topicId(), List.of());
            long totalSub = topicAttempts.size();
            long accSub = topicAttempts.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
            Double accPct = totalSub == 0 ? null : round1((accSub * 100.0) / totalSub);
            Double avgAttempts = computeAvgAttemptsToSolve(topicAttempts);

            result.add(new TopicAnalysisItem(
                first.topicId(),
                first.topicName(),
                first.topicSlug(),
                total,
                solved,
                attempted,
                notStarted,
                compPct,
                totalSub,
                accSub,
                accPct,
                avgAttempts
            ));
        }

        result.sort(Comparator.comparingLong(TopicAnalysisItem::solved).reversed());
        return result;
    }

    public List<WeakAreaItem> getWeakAreas(Long userId, String range) {
        List<TopicAnalysisItem> topics = getTopicAnalysis(userId, range);
        List<WeakAreaItem> weak = new ArrayList<>();

        for (TopicAnalysisItem t : topics) {
            // Only evaluate topics where the user has some activity or significant pending work with low accuracy/completion
            boolean hasAttempts = t.totalSubmissions() > 0;
            boolean lowAccuracy = t.accuracyPercent() != null && t.accuracyPercent() < 65.0;
            boolean highRetries = t.avgAttemptsToSolve() != null && t.avgAttemptsToSolve() >= 2.2;
            boolean lowCompletionWithActivity = (t.attempted() > 0 || hasAttempts) && t.completionPercent() < 50.0;

            if (!hasAttempts && t.attempted() == 0) {
                continue; // Do not label a topic weak solely because it hasn't been started yet
            }

            double accPenalty = t.accuracyPercent() == null ? 0.0 : Math.max(0.0, 100.0 - t.accuracyPercent());
            double compPenalty = Math.max(0.0, 100.0 - t.completionPercent()) * 0.4;
            double retryPenalty = t.avgAttemptsToSolve() == null ? 0.0 : Math.max(0.0, (t.avgAttemptsToSolve() - 1.0) * 18.0);
            double score = round1(accPenalty + compPenalty + retryPenalty);

            String insight;
            if (lowAccuracy && t.attempted() > 0) {
                insight = t.topicName() + ": You have attempted several problems, but your acceptance accuracy is " + t.accuracyPercent() + "%. Review core patterns before retrying.";
            } else if (highRetries) {
                insight = t.topicName() + ": Averaging " + t.avgAttemptsToSolve() + " attempts per solved problem. Focus on edge cases and dry-running.";
            } else if (lowCompletionWithActivity) {
                insight = t.topicName() + ": " + t.completionPercent() + "% completion with " + t.attempted() + " in-progress problems remaining.";
            } else {
                continue;
            }

            weak.add(new WeakAreaItem(
                t.topicId(),
                t.topicName(),
                t.topicSlug(),
                t.completionPercent(),
                t.accuracyPercent(),
                t.avgAttemptsToSolve(),
                t.totalQuestions() - t.solved(),
                score,
                insight
            ));
        }

        weak.sort(Comparator.comparingDouble(WeakAreaItem::weaknessScore).reversed());
        return weak.stream().limit(5).toList();
    }

    public List<RecentActivityItem> getRecentActivity(Long userId, int limit) {
        List<QuestionAttempt> attempts = attemptRepository.findAllByUserIdWithDetails(userId);
        List<UserQuestionProgress> progressList = progressRepository.findAllByUserIdWithDetails(userId);

        List<RecentActivityItem> items = new ArrayList<>();
        for (QuestionAttempt qa : attempts) {
            SheetQuestion sq = qa.getSheetQuestion();
            String type = qa.getResult() == AttemptResult.ACCEPTED ? "SOLVED" : "ATTEMPT";
            items.add(new RecentActivityItem(
                type,
                sq.getId(),
                sq.getQuestion().getTitle(),
                sq.getSheet().getName(),
                sq.getSheet().getSlug(),
                sq.getQuestion().getDifficulty(),
                qa.getResult() == AttemptResult.ACCEPTED ? SolvingStatus.SOLVED : SolvingStatus.ATTEMPTED,
                qa.getResult(),
                qa.getLanguage(),
                qa.getAttemptedAt()
            ));
        }

        // Also include manual status updates that have no recent attempt at the exact same timestamp
        Set<Long> attemptSqIds = attempts.stream().map(a -> a.getSheetQuestion().getId()).collect(Collectors.toSet());
        for (UserQuestionProgress p : progressList) {
            if (!attemptSqIds.contains(p.getSheetQuestion().getId()) && p.getStatus() != SolvingStatus.NOT_STARTED) {
                SheetQuestion sq = p.getSheetQuestion();
                items.add(new RecentActivityItem(
                    p.getStatus() == SolvingStatus.SOLVED ? "SOLVED" : "STATUS_UPDATED",
                    sq.getId(),
                    sq.getQuestion().getTitle(),
                    sq.getSheet().getName(),
                    sq.getSheet().getSlug(),
                    sq.getQuestion().getDifficulty(),
                    p.getStatus(),
                    null,
                    null,
                    p.getUpdatedAt()
                ));
            }
        }

        items.sort(Comparator.comparing(RecentActivityItem::timestamp).reversed());
        return items.stream().limit(limit).toList();
    }

    private Double computeAvgAttemptsToSolve(List<QuestionAttempt> attempts) {
        Map<Long, List<QuestionAttempt>> bySq = new HashMap<>();
        for (QuestionAttempt qa : attempts) {
            bySq.computeIfAbsent(qa.getSheetQuestion().getId(), k -> new ArrayList<>()).add(qa);
        }
        long sum = 0;
        long count = 0;
        for (List<QuestionAttempt> sqAttempts : bySq.values()) {
            OptionalInt firstAcc = sqAttempts.stream()
                .filter(a -> a.getResult() == AttemptResult.ACCEPTED)
                .mapToInt(QuestionAttempt::getAttemptNumber)
                .min();
            if (firstAcc.isPresent()) {
                sum += firstAcc.getAsInt();
                count++;
            }
        }
        return count == 0 ? null : round1((double) sum / count);
    }

    private double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }
}

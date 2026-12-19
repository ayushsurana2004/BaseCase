package com.striver.dsatracker.dto;

import com.striver.dsatracker.entity.AttemptResult;
import com.striver.dsatracker.entity.Difficulty;
import com.striver.dsatracker.entity.SolvingStatus;
import java.time.LocalDateTime;
import java.util.List;

public class DashboardDto {
    public record OverviewResponse(
        long totalSheetEntries,
        long totalUniqueQuestions,
        long solvedSheetEntries,
        long solvedUniqueQuestions,
        long attemptedSheetEntries,
        long unsolvedSheetEntries,
        long favouriteQuestions,
        long revisionQuestions,
        long totalSubmissions,
        long acceptedSubmissions,
        long failedSubmissions,
        Double overallAccuracyPercent,
        Double averageAttemptsToSolve,
        Double avgAttemptsPerQuestion,
        String range
    ) {}

    public record SheetProgressCard(
        Long sheetId,
        String sheetName,
        String sheetSlug,
        long totalQuestions,
        long solved,
        long attempted,
        long notStarted,
        double completionPercent,
        long totalSubmissions,
        long acceptedSubmissions,
        Double accuracyPercent
    ) {}

    public record DifficultyStatsItem(
        Difficulty difficulty,
        long total,
        long solved,
        long attempted,
        long notStarted,
        double completionPercent,
        long totalSubmissions,
        long acceptedSubmissions,
        Double accuracyPercent
    ) {}

    public record DifficultyBreakdownResponse(
        List<DifficultyStatsItem> combined,
        List<DifficultyStatsItem> a2z,
        List<DifficultyStatsItem> striver180
    ) {}

    public record TopicAnalysisItem(
        Long topicId,
        String topicName,
        String topicSlug,
        long totalQuestions,
        long solved,
        long attempted,
        long notStarted,
        double completionPercent,
        long totalSubmissions,
        long acceptedSubmissions,
        Double accuracyPercent,
        Double avgAttemptsToSolve
    ) {}

    public record WeakAreaItem(
        Long topicId,
        String topicName,
        String topicSlug,
        double completionPercent,
        Double accuracyPercent,
        Double avgAttemptsToSolve,
        long pendingQuestions,
        double weaknessScore,
        String insight
    ) {}

    public record RecentActivityItem(
        String type, // ATTEMPT, SOLVED, STATUS_UPDATED
        Long sheetQuestionId,
        String questionTitle,
        String sheetName,
        String sheetSlug,
        Difficulty difficulty,
        SolvingStatus status,
        AttemptResult attemptResult,
        String language,
        LocalDateTime timestamp
    ) {}
}

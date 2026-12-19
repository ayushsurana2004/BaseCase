package com.striver.dsatracker.dto;

import com.striver.dsatracker.entity.AttemptResult;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class AttemptDto {
    public record CreateAttemptRequest(
        @NotBlank String language,
        @NotNull AttemptResult result,
        LocalDateTime attemptedAt,
        String notes,
        String submittedCode
    ) {}

    public record AttemptItemDto(
        Long id,
        int attemptNumber,
        String language,
        AttemptResult result,
        LocalDateTime attemptedAt,
        String notes,
        String submittedCode
    ) {}

    public record SubmissionHistoryResponse(
        Long sheetQuestionId,
        int totalAttempts,
        int acceptedAttempts,
        int failedAttempts,
        Integer attemptsBeforeFirstAcceptance,
        Integer firstAcceptedAttemptNumber,
        LocalDateTime lastAttemptDate,
        List<AttemptItemDto> attempts
    ) {}

    public record AccuracyMetric(
        long accepted,
        long failed,
        long total,
        Double accuracyPercent // null when total == 0 -> UI displays N/A
    ) {}

    public record AttemptStatsDto(
        AccuracyMetric overall,
        Map<String, AccuracyMetric> bySheet,
        Map<String, AccuracyMetric> byDifficulty,
        Map<String, AccuracyMetric> byLanguage,
        Double averageAttemptsToSolve,
        long solvedWithAttemptsCount
    ) {}
}

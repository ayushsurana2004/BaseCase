package com.striver.dsatracker.dto;

import com.striver.dsatracker.entity.Difficulty;
import com.striver.dsatracker.entity.SolvingStatus;
import java.time.LocalDateTime;

public class SheetDto {
    public record SheetSummaryDto(
        Long id,
        String name,
        String slug,
        String description,
        String sourceUrl,
        int totalQuestions
    ) {}

    public record SheetQuestionDto(
        Long id,
        Long sheetId,
        String sheetName,
        String sheetSlug,
        Long questionId,
        String title,
        String slug,
        Difficulty difficulty,
        int questionNumber,
        int displayOrder,
        Long topicId,
        String topicName,
        String topicSlug,
        String chapter,
        String section,
        String pattern,
        String leetcodeUrl,
        String gfgUrl,
        String tufUrl,
        SolvingStatus status,
        boolean isFavourite,
        boolean needsRevision,
        int attemptCount,
        LocalDateTime lastAttemptedAt,
        LocalDateTime solvedAt
    ) {}

    public record SheetQuestionDetailDto(
        Long id,
        Long sheetId,
        String sheetName,
        String sheetSlug,
        Long questionId,
        String title,
        String slug,
        Difficulty difficulty,
        String description,
        int questionNumber,
        String topicName,
        String chapter,
        String section,
        String pattern,
        String leetcodeUrl,
        String gfgUrl,
        String tufUrl,
        String sampleInput,
        String sampleOutput,
        String starterCode,
        SolvingStatus status,
        boolean isFavourite,
        boolean needsRevision,
        String personalNotes,
        LocalDateTime firstAttemptedAt,
        LocalDateTime lastAttemptedAt,
        LocalDateTime solvedAt
    ) {}
}

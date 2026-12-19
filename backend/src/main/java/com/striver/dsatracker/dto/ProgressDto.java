package com.striver.dsatracker.dto;

import com.striver.dsatracker.entity.SolvingStatus;
import java.time.LocalDateTime;

public class ProgressDto {
    public record UpdateProgressRequest(
        SolvingStatus status,
        Boolean isFavourite,
        Boolean needsRevision,
        String personalNotes
    ) {}

    public record ProgressResponse(
        Long sheetQuestionId,
        SolvingStatus status,
        boolean isFavourite,
        boolean needsRevision,
        String personalNotes,
        LocalDateTime firstAttemptedAt,
        LocalDateTime lastAttemptedAt,
        LocalDateTime solvedAt
    ) {}
}

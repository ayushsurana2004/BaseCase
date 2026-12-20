package com.striver.dsatracker.dto;

import com.striver.dsatracker.entity.AttemptResult;
import jakarta.validation.constraints.NotBlank;

public class CodeExecutionDto {
    public record ExecuteCodeRequest(
        @NotBlank String language,
        @NotBlank String code,
        String stdin,
        String expectedOutput,
        boolean submit
    ) {}

    public record ExecuteCodeResponse(
        AttemptResult result,
        String stdout,
        String stderr,
        String compileOutput,
        Integer exitCode,
        String hint,
        boolean attemptRecorded,
        Integer attemptNumber,
        String aiSummary,
        String aiTimeComplexity,
        String aiSpaceComplexity,
        Boolean aiOptimal,
        String aiFailingTestCase,
        String aiSuggestion
    ) {}
}

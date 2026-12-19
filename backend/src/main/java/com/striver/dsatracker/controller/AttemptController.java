package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.AttemptDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.AttemptService;
import com.striver.dsatracker.service.DashboardService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AttemptController {

    private final AttemptService attemptService;
    private final DashboardService dashboardService;

    public AttemptController(AttemptService attemptService, DashboardService dashboardService) {
        this.attemptService = attemptService;
        this.dashboardService = dashboardService;
    }

    @PostMapping("/sheet-questions/{id}/attempts")
    public AttemptItemDto recordAttempt(
        @AuthenticationPrincipal User user,
        @PathVariable Long id,
        @Valid @RequestBody CreateAttemptRequest req
    ) {
        return attemptService.recordAttempt(user.getId(), id, req);
    }

    @GetMapping("/sheet-questions/{id}/attempts")
    public SubmissionHistoryResponse getAttempts(
        @AuthenticationPrincipal User user,
        @PathVariable Long id
    ) {
        return attemptService.getSubmissionHistory(user.getId(), id);
    }

    @GetMapping("/attempts/statistics")
    public AttemptStatsDto getAttemptStatistics(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return attemptService.getAttemptStatistics(user.getId(), dashboardService.resolveSince(range));
    }
}

package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.DashboardDto.OverviewResponse;
import com.striver.dsatracker.dto.ProgressDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.DashboardService;
import com.striver.dsatracker.service.ProgressService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ProgressController {

    private final ProgressService progressService;
    private final DashboardService dashboardService;

    public ProgressController(ProgressService progressService, DashboardService dashboardService) {
        this.progressService = progressService;
        this.dashboardService = dashboardService;
    }

    @PutMapping("/sheet-questions/{id}/progress")
    public ProgressResponse updateProgress(
        @AuthenticationPrincipal User user,
        @PathVariable Long id,
        @RequestBody UpdateProgressRequest req
    ) {
        return progressService.updateProgress(user.getId(), id, req);
    }

    @GetMapping("/progress/statistics")
    public OverviewResponse getProgressStatistics(@AuthenticationPrincipal User user) {
        return dashboardService.getOverview(user.getId(), "all");
    }
}

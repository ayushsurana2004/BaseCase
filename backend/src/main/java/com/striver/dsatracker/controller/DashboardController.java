package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.DashboardDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.DashboardService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/overview")
    public OverviewResponse getOverview(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return dashboardService.getOverview(user.getId(), range);
    }

    @GetMapping("/sheets")
    public List<SheetProgressCard> getSheets(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return dashboardService.getSheetProgressCards(user.getId(), range);
    }

    @GetMapping("/difficulty")
    public DifficultyBreakdownResponse getDifficulty(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return dashboardService.getDifficultyBreakdown(user.getId(), range);
    }

    @GetMapping("/topics")
    public List<TopicAnalysisItem> getTopics(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return dashboardService.getTopicAnalysis(user.getId(), range);
    }

    @GetMapping("/weak-areas")
    public List<WeakAreaItem> getWeakAreas(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "all") String range
    ) {
        return dashboardService.getWeakAreas(user.getId(), range);
    }

    @GetMapping("/recent-activity")
    public List<RecentActivityItem> getRecentActivity(
        @AuthenticationPrincipal User user,
        @RequestParam(defaultValue = "10") int limit
    ) {
        return dashboardService.getRecentActivity(user.getId(), limit);
    }
}

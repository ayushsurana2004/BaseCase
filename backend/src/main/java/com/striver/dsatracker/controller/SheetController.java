package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.DashboardDto.SheetProgressCard;
import com.striver.dsatracker.dto.SheetDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.DashboardService;
import com.striver.dsatracker.service.EditorialService;
import com.striver.dsatracker.service.SheetService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class SheetController {

    private final SheetService sheetService;
    private final DashboardService dashboardService;
    private final EditorialService editorialService;

    public SheetController(SheetService sheetService, DashboardService dashboardService, EditorialService editorialService) {
        this.sheetService = sheetService;
        this.dashboardService = dashboardService;
        this.editorialService = editorialService;
    }

    @GetMapping("/sheets")
    public List<SheetSummaryDto> getSheets() {
        return sheetService.getAllSheets();
    }

    @GetMapping("/sheets/{id}")
    public SheetSummaryDto getSheet(@PathVariable Long id) {
        return sheetService.getSheetById(id);
    }

    @GetMapping("/sheets/{id}/questions")
    public List<SheetQuestionDto> getSheetQuestions(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return sheetService.getQuestions(user.getId(), id);
    }

    @GetMapping("/sheets/{id}/progress")
    public SheetProgressCard getSheetProgress(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return dashboardService.getSheetProgressCards(user.getId(), "all").stream()
            .filter(c -> c.sheetId().equals(id))
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Sheet not found: " + id));
    }

    @GetMapping("/sheet-questions")
    public List<SheetQuestionDto> getAllSheetQuestions(
        @AuthenticationPrincipal User user,
        @RequestParam(required = false) Long sheetId
    ) {
        return sheetService.getQuestions(user.getId(), sheetId);
    }

    @GetMapping("/sheet-questions/{id}")
    public SheetQuestionDetailDto getSheetQuestionDetail(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return sheetService.getQuestionDetail(user.getId(), id);
    }

    @GetMapping("/sheet-questions/{id}/editorial")
    public EditorialService.EditorialDto getEditorial(@PathVariable Long id) {
        return editorialService.getEditorial(id);
    }
}

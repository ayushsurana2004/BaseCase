package com.striver.dsatracker;

import com.striver.dsatracker.dto.AttemptDto.*;
import com.striver.dsatracker.dto.AuthDto.*;
import com.striver.dsatracker.dto.DashboardDto.*;
import com.striver.dsatracker.dto.ProgressDto.*;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.repository.*;
import com.striver.dsatracker.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class DsaTrackerIntegrationTest {

    @Autowired private AuthService authService;
    @Autowired private SheetService sheetService;
    @Autowired private AttemptService attemptService;
    @Autowired private ProgressService progressService;
    @Autowired private DashboardService dashboardService;
    @Autowired private ErrorHintService errorHintService;
    @Autowired private SheetQuestionRepository sheetQuestionRepository;

    @Test
    void sheetsSeededWithAccurateUniqueQuestionCount() {
        var sheets = sheetService.getAllSheets();
        assertEquals(3, sheets.size());

        long uniqueCount = sheetQuestionRepository.countDistinctQuestions();
        int totalEntries = sheets.stream().mapToInt(s -> s.totalQuestions()).sum();
        assertTrue(uniqueCount < totalEntries, "Unique questions must be less than total sheet entries due to overlap");
        assertTrue(uniqueCount > 3000L, "Includes A2Z, 180, and full unlocked LeetCode Problem Bank");
    }

    @Test
    void independentSheetProgressAndAttemptTrackingAndUserIsolation() {
        // Register two separate users
        AuthResponse userA = authService.register(new RegisterRequest("Alice", "alice@test.dev", "secret123"));
        AuthResponse userB = authService.register(new RegisterRequest("Bob", "bob@test.dev", "secret123"));

        Long aliceId = userA.user().id();
        Long bobId = userB.user().id();

        // New user has 0 submissions -> accuracy must be null (N/A)
        OverviewResponse initialAlice = dashboardService.getOverview(aliceId, "all");
        assertNull(initialAlice.overallAccuracyPercent());
        assertEquals(0, initialAlice.totalSubmissions());
        assertEquals(0, initialAlice.solvedSheetEntries());

        // Find "Two Sum" in both A2Z and 180
        List<SheetQuestion> allSq = sheetQuestionRepository.findAllWithDetails();
        SheetQuestion twoSumA2Z = allSq.stream()
            .filter(sq -> sq.getQuestion().getSlug().equals("two-sum") && sq.getSheet().getSlug().equals("striver-a2z"))
            .findFirst().orElseThrow();
        SheetQuestion twoSum180 = allSq.stream()
            .filter(sq -> sq.getQuestion().getSlug().equals("two-sum") && sq.getSheet().getSlug().equals("striver-180"))
            .findFirst().orElseThrow();

        // Record 2 attempts for Alice on A2Z Two Sum (1 WA, 1 ACCEPTED)
        AttemptItemDto a1 = attemptService.recordAttempt(aliceId, twoSumA2Z.getId(),
            new CreateAttemptRequest("C++", AttemptResult.WRONG_ANSWER, null, "Missed hash map", null));
        assertEquals(1, a1.attemptNumber());

        var afterWa = sheetService.getQuestionDetail(aliceId, twoSumA2Z.getId());
        assertEquals(SolvingStatus.ATTEMPTED, afterWa.status());

        AttemptItemDto a2 = attemptService.recordAttempt(aliceId, twoSumA2Z.getId(),
            new CreateAttemptRequest("C++", AttemptResult.ACCEPTED, null, "O(n) optimal", null));
        assertEquals(2, a2.attemptNumber());

        // First ACCEPTED must auto-mark A2Z Two Sum as SOLVED
        var afterAc = sheetService.getQuestionDetail(aliceId, twoSumA2Z.getId());
        assertEquals(SolvingStatus.SOLVED, afterAc.status());

        // Striver's 180 Two Sum must STILL be NOT_STARTED for Alice!
        var s180Detail = sheetService.getQuestionDetail(aliceId, twoSum180.getId());
        assertEquals(SolvingStatus.NOT_STARTED, s180Detail.status());
        assertEquals(0, attemptService.getSubmissionHistory(aliceId, twoSum180.getId()).totalAttempts());

        // Manual status update on 180 Two Sum must NOT create fake attempts
        progressService.updateProgress(aliceId, twoSum180.getId(),
            new UpdateProgressRequest(SolvingStatus.SOLVED, true, false, "Solved manually"));
        assertEquals(0, attemptService.getSubmissionHistory(aliceId, twoSum180.getId()).totalAttempts());

        // Check Alice's overview: 2 solved sheet entries, but only 1 solved unique question!
        OverviewResponse aliceOv = dashboardService.getOverview(aliceId, "all");
        assertEquals(2, aliceOv.solvedSheetEntries());
        assertEquals(1, aliceOv.solvedUniqueQuestions());
        assertEquals(2, aliceOv.totalSubmissions());
        assertEquals(1, aliceOv.acceptedSubmissions());
        assertEquals(50.0, aliceOv.overallAccuracyPercent());
        assertEquals(2.0, aliceOv.averageAttemptsToSolve());

        // User isolation: Bob must still have 0 attempts and 0 solved
        OverviewResponse bobOv = dashboardService.getOverview(bobId, "all");
        assertEquals(0, bobOv.solvedSheetEntries());
        assertEquals(0, bobOv.totalSubmissions());
        assertNull(bobOv.overallAccuracyPercent());
    }

    @Test
    void errorHintServiceProvidesTargetedHintsOnFailures() {
        SheetQuestion sq = sheetQuestionRepository.findAllWithDetails().get(0);
        assertNull(errorHintService.generateHint(AttemptResult.ACCEPTED, "C++", "", "", sq));

        String ceHint = errorHintService.generateHint(
            AttemptResult.COMPILATION_ERROR, "C++", "", "error: expected ';' before 'return'", sq);
        assertNotNull(ceHint);
        assertTrue(ceHint.contains("semicolon"));

        String reHint = errorHintService.generateHint(
            AttemptResult.RUNTIME_ERROR, "Java", "java.lang.ArrayIndexOutOfBoundsException: Index 5", "", sq);
        assertNotNull(reHint);
        assertTrue(reHint.contains("Bounds Hint"));

        String tleHint = errorHintService.generateHint(
            AttemptResult.TIME_LIMIT_EXCEEDED, "C++", "", "", sq);
        assertNotNull(tleHint);
        assertTrue(tleHint.contains("TLE Hint"));
    }
}

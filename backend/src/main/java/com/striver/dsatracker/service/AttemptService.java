package com.striver.dsatracker.service;

import com.striver.dsatracker.dto.AttemptDto.*;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.exception.ResourceNotFoundException;
import com.striver.dsatracker.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class AttemptService {

    private final QuestionAttemptRepository attemptRepository;
    private final UserQuestionProgressRepository progressRepository;
    private final SheetQuestionRepository sheetQuestionRepository;
    private final UserRepository userRepository;

    public AttemptService(
        QuestionAttemptRepository attemptRepository,
        UserQuestionProgressRepository progressRepository,
        SheetQuestionRepository sheetQuestionRepository,
        UserRepository userRepository
    ) {
        this.attemptRepository = attemptRepository;
        this.progressRepository = progressRepository;
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.userRepository = userRepository;
    }

    /**
     * Records a new submission attempt in an audit-friendly append-only manner,
     * and atomically updates UserQuestionProgress (auto-solving on first Accepted attempt).
     */
    @Transactional
    public AttemptItemDto recordAttempt(Long userId, Long sheetQuestionId, CreateAttemptRequest req) {
        SheetQuestion sq = sheetQuestionRepository.findById(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));

        int nextAttemptNum = attemptRepository.findMaxAttemptNumber(userId, sheetQuestionId) + 1;
        LocalDateTime attemptTime = req.attemptedAt() != null ? req.attemptedAt() : LocalDateTime.now();

        QuestionAttempt attempt = new QuestionAttempt();
        attempt.setUser(user);
        attempt.setSheetQuestion(sq);
        attempt.setAttemptNumber(nextAttemptNum);
        attempt.setLanguage(req.language().trim());
        attempt.setResult(req.result());
        attempt.setAttemptedAt(attemptTime);
        attempt.setNotes(req.notes());
        attempt.setSubmittedCode(req.submittedCode());
        attempt = attemptRepository.save(attempt);

        // Update progress atomically
        UserQuestionProgress progress = progressRepository
            .findByUserIdAndSheetQuestionId(userId, sheetQuestionId)
            .orElseGet(() -> {
                UserQuestionProgress p = new UserQuestionProgress();
                p.setUser(user);
                p.setSheetQuestion(sq);
                return p;
            });

        if (progress.getFirstAttemptedAt() == null) {
            progress.setFirstAttemptedAt(attemptTime);
        }
        progress.setLastAttemptedAt(attemptTime);
        progress.setUpdatedAt(LocalDateTime.now());

        if (req.result() == AttemptResult.ACCEPTED) {
            progress.setStatus(SolvingStatus.SOLVED);
            if (progress.getSolvedAt() == null) {
                progress.setSolvedAt(attemptTime);
            }
        } else if (progress.getStatus() == SolvingStatus.NOT_STARTED) {
            progress.setStatus(SolvingStatus.ATTEMPTED);
        }
        progressRepository.save(progress);

        return new AttemptItemDto(
            attempt.getId(),
            attempt.getAttemptNumber(),
            attempt.getLanguage(),
            attempt.getResult(),
            attempt.getAttemptedAt(),
            attempt.getNotes(),
            attempt.getSubmittedCode()
        );
    }

    @Transactional(readOnly = true)
    public SubmissionHistoryResponse getSubmissionHistory(Long userId, Long sheetQuestionId) {
        if (!sheetQuestionRepository.existsById(sheetQuestionId)) {
            throw new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId);
        }

        List<QuestionAttempt> list = attemptRepository
            .findByUserIdAndSheetQuestionIdOrderByAttemptNumberAsc(userId, sheetQuestionId);

        int total = list.size();
        int accepted = (int) list.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
        int failed = total - accepted;

        Integer firstAcceptedNum = list.stream()
            .filter(a -> a.getResult() == AttemptResult.ACCEPTED)
            .map(QuestionAttempt::getAttemptNumber)
            .findFirst()
            .orElse(null);

        Integer attemptsBeforeFirstAcceptance = firstAcceptedNum != null ? firstAcceptedNum - 1 : null;
        LocalDateTime lastDate = list.isEmpty() ? null : list.get(list.size() - 1).getAttemptedAt();

        List<AttemptItemDto> items = list.stream()
            .map(a -> new AttemptItemDto(
                a.getId(),
                a.getAttemptNumber(),
                a.getLanguage(),
                a.getResult(),
                a.getAttemptedAt(),
                a.getNotes(),
                a.getSubmittedCode()
            ))
            .toList();

        return new SubmissionHistoryResponse(
            sheetQuestionId,
            total,
            accepted,
            failed,
            attemptsBeforeFirstAcceptance,
            firstAcceptedNum,
            lastDate,
            items
        );
    }

    @Transactional(readOnly = true)
    public AttemptStatsDto getAttemptStatistics(Long userId, LocalDateTime since) {
        List<QuestionAttempt> attempts = (since == null)
            ? attemptRepository.findAllByUserIdWithDetails(userId)
            : attemptRepository.findAllByUserIdSinceWithDetails(userId, since);

        AccuracyMetric overall = computeAccuracy(attempts);

        Map<String, List<QuestionAttempt>> bySheetMap = new LinkedHashMap<>();
        Map<String, List<QuestionAttempt>> byDiffMap = new LinkedHashMap<>();
        Map<String, List<QuestionAttempt>> byLangMap = new LinkedHashMap<>();

        for (QuestionAttempt qa : attempts) {
            bySheetMap.computeIfAbsent(qa.getSheetQuestion().getSheet().getSlug(), k -> new ArrayList<>()).add(qa);
            byDiffMap.computeIfAbsent(qa.getSheetQuestion().getQuestion().getDifficulty().name(), k -> new ArrayList<>()).add(qa);
            byLangMap.computeIfAbsent(qa.getLanguage(), k -> new ArrayList<>()).add(qa);
        }

        Map<String, AccuracyMetric> bySheet = new LinkedHashMap<>();
        bySheetMap.forEach((k, v) -> bySheet.put(k, computeAccuracy(v)));

        Map<String, AccuracyMetric> byDifficulty = new LinkedHashMap<>();
        for (Difficulty d : Difficulty.values()) {
            byDifficulty.put(d.name(), computeAccuracy(byDiffMap.getOrDefault(d.name(), List.of())));
        }

        Map<String, AccuracyMetric> byLanguage = new LinkedHashMap<>();
        byLangMap.forEach((k, v) -> byLanguage.put(k, computeAccuracy(v)));

        // Average attempts to solve = attempts up to first acceptance, averaged across solved questions
        Map<Long, List<QuestionAttempt>> bySq = new HashMap<>();
        for (QuestionAttempt qa : attemptRepository.findAllByUserIdWithDetails(userId)) {
            bySq.computeIfAbsent(qa.getSheetQuestion().getId(), k -> new ArrayList<>()).add(qa);
        }

        long sumAttemptsToSolve = 0;
        long solvedWithAttempts = 0;
        for (List<QuestionAttempt> sqAttempts : bySq.values()) {
            OptionalInt firstAcc = sqAttempts.stream()
                .filter(a -> a.getResult() == AttemptResult.ACCEPTED)
                .mapToInt(QuestionAttempt::getAttemptNumber)
                .min();
            if (firstAcc.isPresent()) {
                sumAttemptsToSolve += firstAcc.getAsInt();
                solvedWithAttempts++;
            }
        }

        Double avgAttemptsToSolve = solvedWithAttempts == 0
            ? null
            : Math.round((sumAttemptsToSolve * 100.0) / solvedWithAttempts) / 100.0;

        return new AttemptStatsDto(overall, bySheet, byDifficulty, byLanguage, avgAttemptsToSolve, solvedWithAttempts);
    }

    public static AccuracyMetric computeAccuracy(List<QuestionAttempt> list) {
        long total = list.size();
        long accepted = list.stream().filter(a -> a.getResult() == AttemptResult.ACCEPTED).count();
        long failed = total - accepted;
        Double pct = total == 0 ? null : Math.round((accepted * 1000.0) / total) / 10.0;
        return new AccuracyMetric(accepted, failed, total, pct);
    }
}

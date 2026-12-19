package com.striver.dsatracker.service;

import com.striver.dsatracker.dto.SheetDto.*;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.exception.ResourceNotFoundException;
import com.striver.dsatracker.repository.*;
import com.striver.dsatracker.repository.SheetQuestionRepository.SheetQuestionLight;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class SheetService {

    private final SheetRepository sheetRepository;
    private final SheetQuestionRepository sheetQuestionRepository;
    private final UserQuestionProgressRepository progressRepository;
    private final QuestionAttemptRepository attemptRepository;
    private final LeetCodeSyncService leetCodeSyncService;
    private final CatalogueCacheService catalogueCacheService;

    public SheetService(
        SheetRepository sheetRepository,
        SheetQuestionRepository sheetQuestionRepository,
        UserQuestionProgressRepository progressRepository,
        QuestionAttemptRepository attemptRepository,
        LeetCodeSyncService leetCodeSyncService,
        CatalogueCacheService catalogueCacheService
    ) {
        this.sheetRepository = sheetRepository;
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.progressRepository = progressRepository;
        this.attemptRepository = attemptRepository;
        this.leetCodeSyncService = leetCodeSyncService;
        this.catalogueCacheService = catalogueCacheService;
    }

    public List<SheetSummaryDto> getAllSheets() {
        return sheetRepository.findAll().stream()
            .sorted(Comparator.comparing(Sheet::getId))
            .map(s -> new SheetSummaryDto(s.getId(), s.getName(), s.getSlug(), s.getDescription(), s.getSourceUrl(), s.getTotalQuestions()))
            .toList();
    }

    public SheetSummaryDto getSheetById(Long id) {
        Sheet s = sheetRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet not found: " + id));
        return new SheetSummaryDto(s.getId(), s.getName(), s.getSlug(), s.getDescription(), s.getSourceUrl(), s.getTotalQuestions());
    }

    public List<SheetQuestionDto> getQuestions(Long userId, Long sheetId) {
        List<SheetQuestionLight> questions = catalogueCacheService.getBySheetId(sheetId);

        List<UserQuestionProgress> progressList = (sheetId == null)
            ? progressRepository.findAllByUserIdWithDetails(userId)
            : progressRepository.findByUserIdAndSheetIdWithDetails(userId, sheetId);

        Map<Long, UserQuestionProgress> progressMap = progressList.stream()
            .collect(Collectors.toMap(p -> p.getSheetQuestion().getId(), p -> p, (a, b) -> a));

        Map<Long, Integer> attemptCounts = new HashMap<>();
        for (QuestionAttempt qa : attemptRepository.findAllByUserIdWithDetails(userId)) {
            attemptCounts.merge(qa.getSheetQuestion().getId(), 1, Integer::sum);
        }

        return questions.stream().map(sq -> {
            UserQuestionProgress p = progressMap.get(sq.id());
            return new SheetQuestionDto(
                sq.id(),
                sq.sheetId(),
                sq.sheetName(),
                sq.sheetSlug(),
                sq.questionId(),
                sq.title(),
                sq.slug(),
                sq.difficulty(),
                sq.questionNumber(),
                sq.displayOrder(),
                sq.topicId(),
                sq.topicName(),
                sq.topicSlug(),
                sq.chapter(),
                sq.section(),
                sq.pattern(),
                sq.leetcodeUrl(),
                sq.gfgUrl(),
                sq.tufUrl(),
                p != null ? p.getStatus() : SolvingStatus.NOT_STARTED,
                p != null && p.isFavourite(),
                p != null && p.isNeedsRevision(),
                attemptCounts.getOrDefault(sq.id(), 0),
                p != null ? p.getLastAttemptedAt() : null,
                p != null ? p.getSolvedAt() : null
            );
        }).toList();
    }

    @Transactional
    public SheetQuestionDetailDto getQuestionDetail(Long userId, Long sheetQuestionId) {
        SheetQuestion sq = sheetQuestionRepository.findByIdWithDetails(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));
        Question q = leetCodeSyncService.ensureDetailsLoaded(sq.getQuestion());
        UserQuestionProgress p = progressRepository.findByUserIdAndSheetQuestionId(userId, sheetQuestionId).orElse(null);

        return new SheetQuestionDetailDto(
            sq.getId(),
            sq.getSheet().getId(),
            sq.getSheet().getName(),
            sq.getSheet().getSlug(),
            q.getId(),
            q.getTitle(),
            q.getSlug(),
            q.getDifficulty(),
            q.getDescription(),
            sq.getQuestionNumber(),
            sq.getTopic().getName(),
            sq.getChapter(),
            sq.getSection(),
            sq.getPattern(),
            q.getLeetcodeUrl(),
            q.getGfgUrl(),
            q.getTufUrl(),
            q.getSampleInput(),
            q.getSampleOutput(),
            q.getStarterCode(),
            p != null ? p.getStatus() : SolvingStatus.NOT_STARTED,
            p != null && p.isFavourite(),
            p != null && p.isNeedsRevision(),
            p != null ? p.getPersonalNotes() : "",
            p != null ? p.getFirstAttemptedAt() : null,
            p != null ? p.getLastAttemptedAt() : null,
            p != null ? p.getSolvedAt() : null
        );
    }
}

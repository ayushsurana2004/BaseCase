package com.striver.dsatracker.service;

import com.striver.dsatracker.dto.ProgressDto.*;
import com.striver.dsatracker.entity.*;
import com.striver.dsatracker.exception.ResourceNotFoundException;
import com.striver.dsatracker.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class ProgressService {

    private final UserQuestionProgressRepository progressRepository;
    private final SheetQuestionRepository sheetQuestionRepository;
    private final UserRepository userRepository;

    public ProgressService(
        UserQuestionProgressRepository progressRepository,
        SheetQuestionRepository sheetQuestionRepository,
        UserRepository userRepository
    ) {
        this.progressRepository = progressRepository;
        this.sheetQuestionRepository = sheetQuestionRepository;
        this.userRepository = userRepository;
    }

    /**
     * Updates user progress (status, favourite, needsRevision, personalNotes) for a specific sheet-question.
     * Never creates fake attempts when marking a question solved manually.
     */
    @Transactional
    public ProgressResponse updateProgress(Long userId, Long sheetQuestionId, UpdateProgressRequest req) {
        SheetQuestion sq = sheetQuestionRepository.findById(sheetQuestionId)
            .orElseThrow(() -> new ResourceNotFoundException("Sheet question not found: " + sheetQuestionId));
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));

        UserQuestionProgress progress = progressRepository
            .findByUserIdAndSheetQuestionId(userId, sheetQuestionId)
            .orElseGet(() -> {
                UserQuestionProgress p = new UserQuestionProgress();
                p.setUser(user);
                p.setSheetQuestion(sq);
                return p;
            });

        LocalDateTime now = LocalDateTime.now();
        if (req.status() != null) {
            progress.setStatus(req.status());
            if (req.status() == SolvingStatus.SOLVED && progress.getSolvedAt() == null) {
                progress.setSolvedAt(now);
            } else if (req.status() != SolvingStatus.SOLVED) {
                progress.setSolvedAt(null);
            }
        }
        if (req.isFavourite() != null) {
            progress.setFavourite(req.isFavourite());
        }
        if (req.needsRevision() != null) {
            progress.setNeedsRevision(req.needsRevision());
        }
        if (req.personalNotes() != null) {
            progress.setPersonalNotes(req.personalNotes());
        }
        progress.setUpdatedAt(now);
        progress = progressRepository.save(progress);

        return new ProgressResponse(
            sheetQuestionId,
            progress.getStatus(),
            progress.isFavourite(),
            progress.isNeedsRevision(),
            progress.getPersonalNotes(),
            progress.getFirstAttemptedAt(),
            progress.getLastAttemptedAt(),
            progress.getSolvedAt()
        );
    }
}

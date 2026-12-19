package com.striver.dsatracker.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_question_progress", uniqueConstraints = {
    @UniqueConstraint(name = "uk_user_sheet_question", columnNames = {"user_id", "sheet_question_id"})
})
public class UserQuestionProgress {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sheet_question_id", nullable = false)
    private SheetQuestion sheetQuestion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private SolvingStatus status = SolvingStatus.NOT_STARTED;

    @Column(name = "is_favourite", nullable = false)
    private boolean isFavourite = false;

    @Column(name = "needs_revision", nullable = false)
    private boolean needsRevision = false;

    @Column(name = "personal_notes", columnDefinition = "TEXT")
    private String personalNotes;

    @Column(name = "first_attempted_at")
    private LocalDateTime firstAttemptedAt;

    @Column(name = "last_attempted_at")
    private LocalDateTime lastAttemptedAt;

    @Column(name = "solved_at")
    private LocalDateTime solvedAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public SheetQuestion getSheetQuestion() { return sheetQuestion; }
    public void setSheetQuestion(SheetQuestion sheetQuestion) { this.sheetQuestion = sheetQuestion; }
    public SolvingStatus getStatus() { return status; }
    public void setStatus(SolvingStatus status) { this.status = status; }
    public boolean isFavourite() { return isFavourite; }
    public void setFavourite(boolean favourite) { isFavourite = favourite; }
    public boolean isNeedsRevision() { return needsRevision; }
    public void setNeedsRevision(boolean needsRevision) { this.needsRevision = needsRevision; }
    public String getPersonalNotes() { return personalNotes; }
    public void setPersonalNotes(String personalNotes) { this.personalNotes = personalNotes; }
    public LocalDateTime getFirstAttemptedAt() { return firstAttemptedAt; }
    public void setFirstAttemptedAt(LocalDateTime firstAttemptedAt) { this.firstAttemptedAt = firstAttemptedAt; }
    public LocalDateTime getLastAttemptedAt() { return lastAttemptedAt; }
    public void setLastAttemptedAt(LocalDateTime lastAttemptedAt) { this.lastAttemptedAt = lastAttemptedAt; }
    public LocalDateTime getSolvedAt() { return solvedAt; }
    public void setSolvedAt(LocalDateTime solvedAt) { this.solvedAt = solvedAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

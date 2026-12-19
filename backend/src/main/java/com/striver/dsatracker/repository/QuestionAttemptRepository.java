package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.QuestionAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;

public interface QuestionAttemptRepository extends JpaRepository<QuestionAttempt, Long> {

    List<QuestionAttempt> findByUserIdAndSheetQuestionIdOrderByAttemptNumberAsc(Long userId, Long sheetQuestionId);

    @Query("SELECT COALESCE(MAX(qa.attemptNumber), 0) FROM QuestionAttempt qa WHERE qa.user.id = :userId AND qa.sheetQuestion.id = :sheetQuestionId")
    int findMaxAttemptNumber(@Param("userId") Long userId, @Param("sheetQuestionId") Long sheetQuestionId);

    @Query("""
        SELECT qa FROM QuestionAttempt qa
        JOIN FETCH qa.sheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE qa.user.id = :userId
        ORDER BY qa.attemptedAt DESC, qa.id DESC
    """)
    List<QuestionAttempt> findAllByUserIdWithDetails(@Param("userId") Long userId);

    @Query("""
        SELECT qa FROM QuestionAttempt qa
        JOIN FETCH qa.sheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE qa.user.id = :userId AND qa.attemptedAt >= :since
        ORDER BY qa.attemptedAt DESC, qa.id DESC
    """)
    List<QuestionAttempt> findAllByUserIdSinceWithDetails(@Param("userId") Long userId, @Param("since") LocalDateTime since);
}

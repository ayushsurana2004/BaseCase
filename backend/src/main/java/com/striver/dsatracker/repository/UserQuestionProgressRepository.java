package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.UserQuestionProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface UserQuestionProgressRepository extends JpaRepository<UserQuestionProgress, Long> {

    Optional<UserQuestionProgress> findByUserIdAndSheetQuestionId(Long userId, Long sheetQuestionId);

    @Query("""
        SELECT uqp FROM UserQuestionProgress uqp
        JOIN FETCH uqp.sheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE uqp.user.id = :userId
    """)
    List<UserQuestionProgress> findAllByUserIdWithDetails(@Param("userId") Long userId);

    @Query("""
        SELECT uqp FROM UserQuestionProgress uqp
        JOIN FETCH uqp.sheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE uqp.user.id = :userId AND s.id = :sheetId
    """)
    List<UserQuestionProgress> findByUserIdAndSheetIdWithDetails(@Param("userId") Long userId, @Param("sheetId") Long sheetId);
}

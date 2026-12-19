package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.SheetQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface SheetQuestionRepository extends JpaRepository<SheetQuestion, Long> {

    @Query("""
        SELECT sq FROM SheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        ORDER BY s.id ASC, sq.displayOrder ASC
    """)
    List<SheetQuestion> findAllWithDetails();

    @Query("""
        SELECT sq FROM SheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE s.id = :sheetId
        ORDER BY sq.displayOrder ASC
    """)
    List<SheetQuestion> findBySheetIdWithDetails(@Param("sheetId") Long sheetId);

    @Query("""
        SELECT sq FROM SheetQuestion sq
        JOIN FETCH sq.sheet s
        JOIN FETCH sq.question q
        JOIN FETCH sq.topic t
        WHERE sq.id = :id
    """)
    Optional<SheetQuestion> findByIdWithDetails(@Param("id") Long id);

    @Query("SELECT COUNT(DISTINCT sq.question.id) FROM SheetQuestion sq")
    long countDistinctQuestions();
}

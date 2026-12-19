package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.Difficulty;
import com.striver.dsatracker.entity.SheetQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface SheetQuestionRepository extends JpaRepository<SheetQuestion, Long> {

    public record SheetQuestionLight(
        Long id,
        Long sheetId,
        String sheetName,
        String sheetSlug,
        Long questionId,
        String title,
        String slug,
        Difficulty difficulty,
        String leetcodeUrl,
        String gfgUrl,
        String tufUrl,
        int questionNumber,
        int displayOrder,
        Long topicId,
        String topicName,
        String topicSlug,
        String chapter,
        String section,
        String pattern
    ) {}

    @Query("""
        SELECT new com.striver.dsatracker.repository.SheetQuestionRepository$SheetQuestionLight(
            sq.id,
            s.id, s.name, s.slug,
            q.id, q.title, q.slug, q.difficulty, q.leetcodeUrl, q.gfgUrl, q.tufUrl,
            sq.questionNumber, sq.displayOrder,
            t.id, t.name, t.slug,
            sq.chapter, sq.section, sq.pattern
        )
        FROM SheetQuestion sq
        JOIN sq.sheet s
        JOIN sq.question q
        JOIN sq.topic t
        ORDER BY s.id ASC, sq.displayOrder ASC
    """)
    List<SheetQuestionLight> findAllLight();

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

package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.Sheet;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface SheetRepository extends JpaRepository<Sheet, Long> {
    Optional<Sheet> findBySlug(String slug);
}

package com.striver.dsatracker.repository;

import com.striver.dsatracker.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);

    @Modifying
    @Query("DELETE FROM User u WHERE u.email LIKE :suffix AND u.createdAt < :cutoff")
    int deleteExpiredGuests(@Param("suffix") String suffix, @Param("cutoff") LocalDateTime cutoff);
}

package com.striver.dsatracker.service;

import com.striver.dsatracker.repository.UserRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class GuestCleanupService {

    private final UserRepository userRepository;

    public GuestCleanupService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Scheduled(fixedRate = 3_600_000L, initialDelay = 300_000L)
    @Transactional
    public int purgeExpiredGuests() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(3);
        return userRepository.deleteExpiredGuests("%@guest.basecase.local", cutoff);
    }
}

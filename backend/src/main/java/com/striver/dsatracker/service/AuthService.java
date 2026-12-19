package com.striver.dsatracker.service;

import com.striver.dsatracker.config.JwtService;
import com.striver.dsatracker.dto.AuthDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        User user = new User();
        user.setName(req.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user = userRepository.save(user);

        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return new AuthResponse(token, new UserDto(user.getId(), user.getName(), user.getEmail()));
    }

    public AuthResponse login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return new AuthResponse(token, new UserDto(user.getId(), user.getName(), user.getEmail()));
    }

    public AuthResponse demoLogin() {
        User demo = userRepository.findByEmail("ayush@strivertracker.dev")
            .orElseThrow(() -> new IllegalArgumentException("Demo user not available."));
        String token = jwtService.generateToken(demo.getId(), demo.getEmail());
        return new AuthResponse(token, new UserDto(demo.getId(), demo.getName(), demo.getEmail()));
    }

    public AuthResponse guestLogin() {
        String id = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        User guest = new User();
        guest.setName("Guest");
        guest.setEmail("guest_" + id + "@guest.basecase.local");
        guest.setPasswordHash(passwordEncoder.encode(java.util.UUID.randomUUID().toString()));
        guest = userRepository.save(guest);
        String token = jwtService.generateToken(guest.getId(), guest.getEmail());
        return new AuthResponse(token, new UserDto(guest.getId(), guest.getName(), guest.getEmail()));
    }
}

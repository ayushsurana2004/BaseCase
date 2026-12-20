package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.AuthDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        return authService.register(req);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @PostMapping("/demo")
    public AuthResponse demoLogin() {
        return authService.demoLogin();
    }

    @PostMapping("/guest")
    public AuthResponse guestLogin() {
        return authService.guestLogin();
    }

    @GetMapping("/me")
    public UserDto me(@AuthenticationPrincipal User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again.");
        }
        return new UserDto(user.getId(), user.getName(), user.getEmail());
    }
}

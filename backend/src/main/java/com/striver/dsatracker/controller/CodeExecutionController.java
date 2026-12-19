package com.striver.dsatracker.controller;

import com.striver.dsatracker.dto.CodeExecutionDto.*;
import com.striver.dsatracker.entity.User;
import com.striver.dsatracker.service.CodeExecutionService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CodeExecutionController {

    private final CodeExecutionService codeExecutionService;

    public CodeExecutionController(CodeExecutionService codeExecutionService) {
        this.codeExecutionService = codeExecutionService;
    }

    @PostMapping("/sheet-questions/{id}/execute")
    public ExecuteCodeResponse executeCode(
        @AuthenticationPrincipal User user,
        @PathVariable Long id,
        @Valid @RequestBody ExecuteCodeRequest req
    ) {
        return codeExecutionService.execute(user.getId(), id, req);
    }
}

package com.striver.dsatracker.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class SpaController {
    @GetMapping(value = {"/", "/questions", "/questions/**", "/analytics", "/notes", "/settings", "/login", "/register"})
    public String forward() {
        return "forward:/index.html";
    }
}

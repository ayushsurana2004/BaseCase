package com.striver.dsatracker.service;

import com.striver.dsatracker.entity.AttemptResult;
import com.striver.dsatracker.entity.SheetQuestion;
import org.springframework.stereotype.Service;

@Service
public class ErrorHintService {

    /**
     * Generates an actionable debugging or algorithmic hint whenever code execution fails.
     */
    public String generateHint(
        AttemptResult result,
        String language,
        String stderr,
        String compileOutput,
        SheetQuestion sq
    ) {
        if (result == AttemptResult.ACCEPTED) {
            return null;
        }

        String err = ((compileOutput != null ? compileOutput : "") + "\n" + (stderr != null ? stderr : "")).toLowerCase();
        String topic = sq != null ? sq.getTopic().getName() : "DSA";
        String pattern = sq != null && sq.getPattern() != null ? sq.getPattern() : topic;

        if (result == AttemptResult.COMPILATION_ERROR) {
            if (err.contains("expected ';'") || err.contains("expected `;`") || err.contains("';' expected")) {
                return "Syntax Hint: You are missing a semicolon `;` near the reported line. Check the line just above the error too.";
            }
            if (err.contains("was not declared") || err.contains("cannot find symbol") || err.contains("undeclared")) {
                return "Identifier Hint: A variable, function, or header/import is missing or misspelled. In C++, verify `#include <bits/stdc++.h>` and `using namespace std;`. In Java, check imports like `import java.util.*;`.";
            }
            if (language.equalsIgnoreCase("Java") && err.contains("should be declared in a file named")) {
                return "Java Class Hint: Name your public class `Main` (e.g., `public class Main { public static void main(String[] args) ... }`).";
            }
            if (err.contains("syntaxerror") || err.contains("indentationerror")) {
                return "Python Syntax Hint: Check for missing colons `:`, unclosed parentheses `()`, or inconsistent indentation.";
            }
            return "Compilation Hint: Check brackets `{}`, types, and missing imports/headers around the line number in the compiler output.";
        }

        if (result == AttemptResult.RUNTIME_ERROR) {
            if (err.contains("segmentation fault") || err.contains("sigsegv") || err.contains("arrayindexoutofbounds") || err.contains("indexerror")) {
                return "Bounds Hint: Your code accessed an invalid array/vector index (or null pointer). Check `0 <= i < n` and empty input edge cases.";
            }
            if (err.contains("stackoverflow") || err.contains("recursionerror")) {
                return "Recursion Hint: Stack overflow detected! Verify your base case in `" + pattern + "` so recursion always terminates.";
            }
            if (err.contains("zerodivision") || err.contains("arithmeticexception") || err.contains("floating point exception")) {
                return "Math Hint: Division or modulo by zero occurred. Guard denominators before `/` or `%`.";
            }
            if (err.contains("nullpointerexception")) {
                return "Null Pointer Hint: Check for `null` nodes (especially in Linked Lists or Trees) before accessing `.next`, `.left`, or `.right`.";
            }
            return "Runtime Hint: Check array bounds, null references, and input parsing (e.g., empty stdin).";
        }

        if (result == AttemptResult.TIME_LIMIT_EXCEEDED) {
            return "TLE Hint: Your solution exceeded the time limit. For `" + topic + "` (" + pattern + "), try optimizing nested loops to O(N) or O(N log N) using the " + pattern + " pattern, and avoid slow I/O.";
        }

        if (result == AttemptResult.WRONG_ANSWER) {
            return "Wrong Answer Hint: Compare your output with Expected Output. Common culprits in `" + pattern + "`: integer overflow (use `long long` / `long`), 0-based vs 1-based indexing, duplicate elements, or single-element/empty edge cases.";
        }

        return "Debugging Hint: Review your logic for `" + pattern + "` and test with a small custom input.";
    }
}

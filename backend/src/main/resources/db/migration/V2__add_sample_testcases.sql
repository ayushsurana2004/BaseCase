-- V2: Add sample input/output testcases for in-app compiler

ALTER TABLE questions ADD COLUMN sample_input TEXT;
ALTER TABLE questions ADD COLUMN sample_output TEXT;

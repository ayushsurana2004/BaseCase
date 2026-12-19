-- V3: Add function signature metadata and language starter code

ALTER TABLE questions ADD COLUMN function_meta TEXT;
ALTER TABLE questions ADD COLUMN starter_code TEXT;

-- Scores are valid through 100.00; numeric(4,2) only has room through 99.99.
ALTER TABLE task_submissions
    ALTER COLUMN score TYPE NUMERIC(5, 2);

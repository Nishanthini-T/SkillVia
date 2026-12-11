CREATE INDEX IF NOT EXISTS idx_practice_tasks_creator_status_created
    ON practice_tasks (creator_id, status, created_at DESC, task_id DESC);
CREATE INDEX IF NOT EXISTS idx_practice_tasks_assignee_status_created
    ON practice_tasks (assigned_to_id, status, created_at DESC, task_id DESC);
CREATE INDEX IF NOT EXISTS idx_exchange_sessions_organizer_schedule
    ON exchange_sessions (organizer_id, scheduled_date, start_time, session_id);
CREATE INDEX IF NOT EXISTS idx_exchange_sessions_participant_schedule
    ON exchange_sessions (participant_id, scheduled_date, start_time, session_id);
CREATE INDEX IF NOT EXISTS idx_connections_receiver_status_requested
    ON connections (receiver_id, status, requested_at DESC, connection_id DESC);
CREATE INDEX IF NOT EXISTS idx_connections_sender_status_requested
    ON connections (sender_id, status, requested_at DESC, connection_id DESC);
CREATE INDEX IF NOT EXISTS idx_connections_sender_status_connected
    ON connections (sender_id, status, connected_at DESC, connection_id DESC);
CREATE INDEX IF NOT EXISTS idx_connections_receiver_status_connected
    ON connections (receiver_id, status, connected_at DESC, connection_id DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_reviewer_created
    ON feedback (reviewer_id, created_at DESC, feedback_id DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_reviewee_created
    ON feedback (reviewee_id, created_at DESC, feedback_id DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_sent
    ON messages (conversation_id, sent_at DESC, message_id DESC);

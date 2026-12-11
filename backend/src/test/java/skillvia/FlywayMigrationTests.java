package skillvia;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
	"spring.sql.init.mode=never",
	"spring.flyway.enabled=false"
})
class FlywayMigrationTests {

	@Autowired
	private DataSource dataSource;

	@Test
	void migrationsCreateSchemaAndSeedCatalogueInTemporarySchema() throws SQLException {
		String schema = "flyway_test_" + UUID.randomUUID().toString().replace("-", "");

		try (Connection connection = dataSource.getConnection();
			 Statement statement = connection.createStatement()) {
			statement.execute("CREATE SCHEMA \"" + schema + "\"");
			try {
				Flyway flyway = Flyway.configure()
					.dataSource(dataSource)
					.schemas(schema)
					.defaultSchema(schema)
					.createSchemas(false)
					.locations("classpath:db/migration")
					.load();

				assertEquals(5, flyway.migrate().migrationsExecuted);
				assertEquals(19, count(connection, """
					SELECT COUNT(*) FROM information_schema.tables
					WHERE table_schema = ? AND table_type = 'BASE TABLE'
					  AND table_name IN (
					    'activity_events', 'connections', 'conversation_participants',
					    'conversations', 'exchange_sessions', 'feedback', 'messages',
					    'practice_tasks', 'profile_links', 'profiles', 'session_topics',
					    'skill_categories', 'skills', 'task_resources', 'task_submissions',
					    'user_availability', 'user_preferences', 'user_skills', 'users'
					  )
					""", schema));
				assertEquals(30, count(connection, """
					SELECT COUNT(*) FROM pg_constraint c
					JOIN pg_namespace n ON n.oid = c.connamespace
					WHERE n.nspname = ? AND c.contype = 'f'
					""", schema));
				assertEquals(19, count(connection, """
					SELECT COUNT(*) FROM pg_constraint c
					JOIN pg_namespace n ON n.oid = c.connamespace
					JOIN pg_class r ON r.oid = c.conrelid
					WHERE n.nspname = ? AND c.contype = 'p'
					  AND r.relname <> 'flyway_schema_history'
					""", schema));
				assertEquals(12, count(connection, """
					SELECT COUNT(*) FROM pg_constraint c
					JOIN pg_namespace n ON n.oid = c.connamespace
					WHERE n.nspname = ? AND c.contype = 'u'
					""", schema));
				assertEquals(29, count(connection, """
					SELECT COUNT(*) FROM pg_constraint c
					JOIN pg_namespace n ON n.oid = c.connamespace
					WHERE n.nspname = ? AND c.contype = 'c'
					""", schema));
				assertEquals(19, count(connection, """
					SELECT COUNT(*) FROM information_schema.columns
					WHERE table_schema = ? AND is_identity = 'YES'
					  AND table_name IN (
					    'activity_events', 'connections', 'conversation_participants',
					    'conversations', 'exchange_sessions', 'feedback', 'messages',
					    'practice_tasks', 'profile_links', 'profiles', 'session_topics',
					    'skill_categories', 'skills', 'task_resources', 'task_submissions',
					    'user_availability', 'user_preferences', 'user_skills', 'users'
					  )
					""", schema));
				assertEquals(1, count(connection, """
					SELECT COUNT(*) FROM pg_attribute a
					JOIN pg_class c ON c.oid = a.attrelid
					JOIN pg_namespace n ON n.oid = c.relnamespace
					WHERE n.nspname = ? AND c.relname = 'feedback'
					  AND a.attname = 'overall_rating' AND a.attgenerated = 's'
					""", schema));
				assertEquals(3, count(connection, """
					SELECT COUNT(*) FROM pg_indexes
					WHERE schemaname = ?
					  AND indexname IN (
					    'idx_activity_user_created',
					    'idx_messages_conversation_time',
					    'unique_connection_pair'
					  )
					""", schema));
				assertEquals(11, count(connection, """
					SELECT COUNT(*) FROM pg_index i
					JOIN pg_class idx ON idx.oid = i.indexrelid
					JOIN pg_namespace n ON n.oid = idx.relnamespace
					JOIN pg_am am ON am.oid = idx.relam
					WHERE n.nspname = ? AND i.indisvalid AND i.indisready AND am.amname = 'btree'
					  AND idx.relname IN (
					    'idx_practice_tasks_creator_status_created',
					    'idx_practice_tasks_assignee_status_created',
					    'idx_exchange_sessions_organizer_schedule',
					    'idx_exchange_sessions_participant_schedule',
					    'idx_connections_receiver_status_requested',
					    'idx_connections_sender_status_requested',
					    'idx_connections_sender_status_connected',
					    'idx_connections_receiver_status_connected',
					    'idx_feedback_reviewer_created',
					    'idx_feedback_reviewee_created',
					    'idx_messages_conversation_sent'
				  )
					""", schema));
				assertEquals(11, count(connection, """
					SELECT COUNT(*) FROM pg_indexes
					WHERE schemaname = ? AND (
					  (indexname = 'idx_practice_tasks_creator_status_created' AND indexdef LIKE '%(creator_id, status, created_at DESC, task_id DESC)%') OR
					  (indexname = 'idx_practice_tasks_assignee_status_created' AND indexdef LIKE '%(assigned_to_id, status, created_at DESC, task_id DESC)%') OR
					  (indexname = 'idx_exchange_sessions_organizer_schedule' AND indexdef LIKE '%(organizer_id, scheduled_date, start_time, session_id)%') OR
					  (indexname = 'idx_exchange_sessions_participant_schedule' AND indexdef LIKE '%(participant_id, scheduled_date, start_time, session_id)%') OR
					  (indexname = 'idx_connections_receiver_status_requested' AND indexdef LIKE '%(receiver_id, status, requested_at DESC, connection_id DESC)%') OR
					  (indexname = 'idx_connections_sender_status_requested' AND indexdef LIKE '%(sender_id, status, requested_at DESC, connection_id DESC)%') OR
					  (indexname = 'idx_connections_sender_status_connected' AND indexdef LIKE '%(sender_id, status, connected_at DESC, connection_id DESC)%') OR
					  (indexname = 'idx_connections_receiver_status_connected' AND indexdef LIKE '%(receiver_id, status, connected_at DESC, connection_id DESC)%') OR
					  (indexname = 'idx_feedback_reviewer_created' AND indexdef LIKE '%(reviewer_id, created_at DESC, feedback_id DESC)%') OR
					  (indexname = 'idx_feedback_reviewee_created' AND indexdef LIKE '%(reviewee_id, created_at DESC, feedback_id DESC)%') OR
					  (indexname = 'idx_messages_conversation_sent' AND indexdef LIKE '%(conversation_id, sent_at DESC, message_id DESC)%')
				)
				""", schema));
				assertEquals(6, count(connection, "SELECT COUNT(*) FROM \"" + schema + "\".skill_categories"));
				assertEquals(49, count(connection, "SELECT COUNT(*) FROM \"" + schema + "\".skills"));
			} finally {
				statement.execute("DROP SCHEMA \"" + schema + "\" CASCADE");
			}
		}
	}

	private static int count(Connection connection, String sql, String schema) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement(sql)) {
			statement.setString(1, schema);
			try (ResultSet result = statement.executeQuery()) {
				result.next();
				return result.getInt(1);
			}
		}
	}

	private static int count(Connection connection, String sql) throws SQLException {
		try (Statement statement = connection.createStatement();
			 ResultSet result = statement.executeQuery(sql)) {
			result.next();
			return result.getInt(1);
		}
	}
}

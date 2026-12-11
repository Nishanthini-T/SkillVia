package skillvia;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.PracticeTask;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.PracticeTaskRepository;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.TaskSubmissionRepository;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class PracticeTaskIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ConnectionRepository connectionRepository;
    @Autowired private PracticeTaskRepository taskRepository;
    @Autowired private TaskSubmissionRepository submissionRepository;
    @Autowired private SkillRepository skillRepository;
    @Autowired private SkillCategoryRepository categoryRepository;
    @Autowired private JwtService jwtService;

    @Test
    void taskSubmissionReviewAndResourceLifecycleEnforcesOwnership() throws Exception {
        User creator = user("practice-creator");
        User assignee = user("practice-assignee");
        User outsider = user("practice-outsider");
        User unconnected = user("practice-unconnected");
        User inactive = user("practice-inactive");
        inactive.setIsActive(false);
        inactive = userRepository.saveAndFlush(inactive);
        SkillCategory category = category("Practice tests");
        Skill skill = skill(category);
        Connection connection = accepted(creator, assignee);
        String creatorToken = token(creator);
        String assigneeToken = token(assignee);
        String outsiderToken = token(outsider);
        Long taskId = null;
        try {
            mockMvc.perform(get("/api/practice-tasks/me").param("role", "created"))
                .andExpect(status().isUnauthorized());

            String createJson = createJson(assignee.getUserId(), skill.getSkillId(),
                "[{\"resourceTitle\":\"Guide\",\"resourceUrl\":\"https://example.test/guide\",\"resourceType\":\"LINK\"}] ");
            MvcResult created = mockMvc.perform(post("/api/practice-tasks")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON).content(createJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.creator.userId").value(creator.getUserId()))
                .andExpect(jsonPath("$.assignee.userId").value(assignee.getUserId()))
                .andExpect(jsonPath("$.resources[0].resourceTitle").value("Guide"))
                .andExpect(jsonPath("$.creator.passwordHash").doesNotExist())
                .andReturn();
            taskId = id(created, "$.taskId");

            mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("status", "ASSIGNED")
                    .header("Authorization", bearer(creatorToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].taskId").value(taskId));
            mockMvc.perform(get("/api/practice-tasks/me").param("role", "assigned")
                    .header("Authorization", bearer(assigneeToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].taskId").value(taskId));

            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(unconnected.getUserId(), skill.getSkillId(), "[]")))
                .andExpect(status().isConflict());
            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(inactive.getUserId(), skill.getSkillId(), "[]")))
                .andExpect(status().isNotFound());
            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(creator.getUserId(), skill.getSkillId(), "[]")))
                .andExpect(status().isBadRequest());
            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(assignee.getUserId(), 999999L, "[]")))
                .andExpect(status().isNotFound());
            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(assignee.getUserId(), skill.getSkillId(), "[]")
                        .replace("MEDIUM", "INVALID")))
                .andExpect(status().isBadRequest());
            mockMvc.perform(post("/api/practice-tasks").header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(createJson(assignee.getUserId(), skill.getSkillId(),
                        OffsetDateTime.now().minusDays(1), "[]")))
                .andExpect(status().isBadRequest());
            mockMvc.perform(get("/api/practice-tasks/" + taskId).header("Authorization", bearer(outsiderToken)))
                .andExpect(status().isNotFound());
            mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("status", "INVALID")
                    .header("Authorization", bearer(creatorToken)))
                .andExpect(status().isBadRequest());

            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId).header("Authorization", bearer(assigneeToken))
                    .contentType(MediaType.APPLICATION_JSON).content(updateJson()))
                .andExpect(status().isNotFound());
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId).header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(updateJson()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Updated title"));
            MvcResult resourceResult = mockMvc.perform(post("/api/practice-tasks/" + taskId + "/resources")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"resourceTitle\":\"Reference\",\"resourceUrl\":\"https://example.test/ref\"}"))
                .andExpect(status().isCreated()).andReturn();
            Long resourceId = id(resourceResult, "$.resourceId");
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/resources/" + resourceId)
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"resourceTitle\":\"Updated\",\"resourceUrl\":\"https://example.test/new\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resourceTitle").value("Updated"));
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete(
                    "/api/practice-tasks/" + taskId + "/resources/" + resourceId)
                    .header("Authorization", bearer(assigneeToken)))
                .andExpect(status().isNotFound());
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete(
                    "/api/practice-tasks/" + taskId + "/resources/" + resourceId)
                    .header("Authorization", bearer(creatorToken)))
                .andExpect(status().isNoContent());

            mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"wrong user\"}"))
                .andExpect(status().isNotFound());
            mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
            mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"notes only\",\"additionalComments\":\"details\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                    "Add at least one Work URL, GitHub URL, or Demo URL before submitting."));
            MvcResult firstSubmission = mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"first attempt\",\"workUrl\":\"https://example.test/work\",\"githubUrl\":\"   \",\"demoUrl\":\"\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.attemptNumber").value(1))
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.githubUrl").doesNotExist())
                .andExpect(jsonPath("$.demoUrl").doesNotExist()).andReturn();
            Long firstSubmissionId = id(firstSubmission, "$.submissionId");
            mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"duplicate attempt\",\"workUrl\":\"https://example.test/duplicate\"}"))
                .andExpect(status().isConflict());
            mockMvc.perform(get("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(outsiderToken))).andExpect(status().isNotFound());

            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + firstSubmissionId + "/review")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"REVISION_REQUESTED\"}"))
                .andExpect(status().isNotFound());
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + firstSubmissionId + "/review")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"REVISION_REQUESTED\",\"reviewComments\":\"Please add tests\",\"score\":100.01}"))
                .andExpect(status().isBadRequest());
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + firstSubmissionId + "/review")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"REVISION_REQUESTED\",\"reviewComments\":\"Please add tests\",\"score\":70.50}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reviewer.userId").value(creator.getUserId()))
                .andExpect(jsonPath("$.status").value("REVISION_REQUESTED"));

            MvcResult secondSubmission = mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"revised attempt\",\"demoUrl\":\"https://example.test/demo\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.attemptNumber").value(2)).andReturn();
            Long secondSubmissionId = id(secondSubmission, "$.submissionId");
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + secondSubmissionId + "/review")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"APPROVED\",\"score\":100}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.score").value(100));
            org.junit.jupiter.api.Assertions.assertEquals("APPROVED",
                submissionRepository.findById(secondSubmissionId).orElseThrow().getStatus().name());
            org.junit.jupiter.api.Assertions.assertEquals("COMPLETED",
                taskRepository.findById(taskId).orElseThrow().getStatus().name());
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + secondSubmissionId + "/review")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isConflict());
            mockMvc.perform(get("/api/practice-tasks/" + taskId).header("Authorization", bearer(assigneeToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId).header("Authorization", bearer(creatorToken))
                    .contentType(MediaType.APPLICATION_JSON).content(updateJson()))
                .andExpect(status().isConflict());
        } finally {
            cleanup(taskId, connection, creator, assignee, outsider, unconnected, inactive, skill, category);
        }
    }

    @Test
    void concurrentSubmissionAttemptsAreSerializedAndCancelledTaskCannotBeSubmitted() throws Exception {
        User creator = user("task-race-creator");
        User assignee = user("task-race-assignee");
        SkillCategory category = category("Task race tests");
        Skill skill = skill(category);
        Connection connection = accepted(creator, assignee);
        String creatorToken = token(creator);
        String assigneeToken = token(assignee);
        Long taskId = null;
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            MvcResult created = mockMvc.perform(post("/api/practice-tasks")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content(createJson(assignee.getUserId(), skill.getSkillId(), "[]")))
                .andExpect(status().isCreated()).andReturn();
            taskId = id(created, "$.taskId");
            MvcResult first = mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"first\",\"workUrl\":\"https://example.test/first\"}"))
                .andExpect(status().isCreated()).andReturn();
            Long firstId = id(first, "$.submissionId");
            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/submissions/" + firstId + "/review")
                    .header("Authorization", bearer(creatorToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"decision\":\"REVISION_REQUESTED\"}"))
                .andExpect(status().isOk());

            Long concurrentTaskId = taskId;
            Future<Integer> one = executor.submit(() -> concurrentSubmit(concurrentTaskId, assigneeToken, ready, start));
            Future<Integer> two = executor.submit(() -> concurrentSubmit(concurrentTaskId, assigneeToken, ready, start));
            org.junit.jupiter.api.Assertions.assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
            start.countDown();
            int statusOne = one.get(20, java.util.concurrent.TimeUnit.SECONDS);
            int statusTwo = two.get(20, java.util.concurrent.TimeUnit.SECONDS);
            org.junit.jupiter.api.Assertions.assertEquals(1,
                java.util.stream.Stream.of(statusOne, statusTwo).filter(code -> code == 201).count());
            org.junit.jupiter.api.Assertions.assertEquals(1,
                java.util.stream.Stream.of(statusOne, statusTwo).filter(code -> code == 409).count());
            org.junit.jupiter.api.Assertions.assertEquals(2,
                submissionRepository.findAllByTask_TaskIdOrderByAttemptNumberAsc(taskId).size());

            mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(
                    "/api/practice-tasks/" + taskId + "/cancel").header("Authorization", bearer(creatorToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
            mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                    .header("Authorization", bearer(assigneeToken)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"submissionText\":\"after cancellation\",\"workUrl\":\"https://example.test/cancelled\"}"))
                .andExpect(status().isConflict());
        } finally {
            start.countDown();
            executor.shutdownNow();
            executor.awaitTermination(10, java.util.concurrent.TimeUnit.SECONDS);
            cleanup(taskId, connection, creator, assignee, null, null, skill, category);
        }
    }

    private int concurrentSubmit(Long taskId, String jwt, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new IllegalStateException("Test did not start");
        return mockMvc.perform(post("/api/practice-tasks/" + taskId + "/submissions")
                .header("Authorization", bearer(jwt)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"submissionText\":\"second attempt\",\"workUrl\":\"https://example.test/second\"}"))
            .andReturn().getResponse().getStatus();
    }

    private void cleanup(Long taskId, Connection connection, User... users) {
        if (taskId != null) taskRepository.deleteById(taskId);
        if (connection != null) connectionRepository.deleteById(connection.getConnectionId());
        for (User user : users) if (user != null) userRepository.deleteById(user.getUserId());
    }

    private void cleanup(Long taskId, Connection connection, User creator, User assignee, User outsider,
                         User unconnected, Skill skill, SkillCategory category) {
        cleanup(taskId, connection, creator, assignee, outsider, unconnected);
        skillRepository.deleteById(skill.getSkillId());
        categoryRepository.deleteById(category.getCategoryId());
    }

    private void cleanup(Long taskId, Connection connection, User creator, User assignee, User outsider,
                         User unconnected, User inactive, Skill skill, SkillCategory category) {
        cleanup(taskId, connection, creator, assignee, outsider, unconnected, inactive);
        skillRepository.deleteById(skill.getSkillId());
        categoryRepository.deleteById(category.getCategoryId());
    }

    private User user(String prefix) {
        User user = new User();
        String suffix = UUID.randomUUID().toString();
        user.setFullName("Practice test " + prefix);
        user.setEmail(prefix + "." + suffix + "@example.com");
        user.setPasswordHash("test-hash");
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        user.setCreatedAt(OffsetDateTime.now());
        user.setUpdatedAt(OffsetDateTime.now());
        return userRepository.saveAndFlush(user);
    }

    private SkillCategory category(String prefix) {
        SkillCategory category = new SkillCategory();
        category.setCategoryName(prefix + " " + UUID.randomUUID());
        return categoryRepository.saveAndFlush(category);
    }

    private Skill skill(SkillCategory category) {
        Skill skill = new Skill();
        skill.setCategory(category);
        skill.setSkillName("Task skill " + UUID.randomUUID());
        skill.setDescription("Task integration skill");
        return skillRepository.saveAndFlush(skill);
    }

    private Connection accepted(User creator, User assignee) {
        Connection connection = new Connection();
        connection.setSender(creator);
        connection.setReceiver(assignee);
        connection.setStatus(ConnectionStatus.ACCEPTED);
        connection.setRequestedAt(OffsetDateTime.now());
        return connectionRepository.saveAndFlush(connection);
    }

    private String token(User user) {
        return jwtService.generateToken(user.getUserId(), user.getEmail());
    }

    private String bearer(String token) { return "Bearer " + token; }

    private String createJson(Long assigneeId, Long skillId, String resources) {
        return createJson(assigneeId, skillId, OffsetDateTime.now().plusDays(2), resources);
    }

    private String createJson(Long assigneeId, Long skillId, OffsetDateTime dueAt, String resources) {
        return "{\"assigneeId\":" + assigneeId + ",\"skillId\":" + skillId
            + ",\"title\":\"Task title\",\"description\":\"Description\",\"learningObjectives\":\"Objectives\"," 
            + "\"difficulty\":\"MEDIUM\",\"dueAt\":\"" + dueAt
            + "\",\"creatorId\":999999,\"status\":\"COMPLETED\",\"resources\":" + resources + "}";
    }

    private String updateJson() {
        return "{\"title\":\"Updated title\",\"description\":\"Updated description\",\"difficulty\":\"HARD\"}";
    }

    private Long id(MvcResult result, String path) throws Exception {
        return ((Number) com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), path)).longValue();
    }
}

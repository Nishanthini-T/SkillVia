package skillvia;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.ExchangeType;
import skillvia.entity.Feedback;
import skillvia.entity.PracticeTask;
import skillvia.entity.PracticeTaskStatus;
import skillvia.entity.Profile;
import skillvia.entity.UserSkill;
import skillvia.entity.SkillType;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.UserAvailability;
import skillvia.entity.AvailabilityStatus;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.entity.TaskDifficulty;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.FeedbackRepository;
import skillvia.repository.PracticeTaskRepository;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserRepository;
import skillvia.repository.ProfileRepository;
import skillvia.repository.UserSkillRepository;
import skillvia.repository.UserAvailabilityRepository;
import skillvia.security.JwtService;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class PaginatedListIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ProfileRepository profileRepository;
    @Autowired private UserSkillRepository userSkillRepository;
    @Autowired private UserAvailabilityRepository userAvailabilityRepository;
    @Autowired private SkillCategoryRepository categoryRepository;
    @Autowired private SkillRepository skillRepository;
    @Autowired private PracticeTaskRepository taskRepository;
    @Autowired private ExchangeSessionRepository sessionRepository;
    @Autowired private ConnectionRepository connectionRepository;
    @Autowired private FeedbackRepository feedbackRepository;
    @Autowired private JwtService jwtService;

    @Test
    @Transactional
    void connectionNamesSortAcrossPagesWithStableIdsAndOwnerScopedFiltering() throws Exception {
        User owner = user("Owner");
        User outsider = user("Outsider");
        Connection last = connectionRepository.saveAndFlush(connection(owner, user("Zulu"), ConnectionStatus.ACCEPTED));
        Connection first = connectionRepository.saveAndFlush(connection(user("alpha"), owner, ConnectionStatus.ACCEPTED));
        Connection second = connectionRepository.saveAndFlush(connection(owner, user("ALPHA"), ConnectionStatus.ACCEPTED));
        connectionRepository.saveAndFlush(connection(outsider, user("Aardvark"), ConnectionStatus.ACCEPTED));
        connectionRepository.saveAndFlush(connection(owner, user("Alpha Pending"), ConnectionStatus.PENDING));
        String auth = "Bearer " + token(owner);

        Long[] expectedIds = {first.getConnectionId(), second.getConnectionId(), last.getConnectionId()};
        for (int page = 0; page < expectedIds.length; page++) {
            mockMvc.perform(get("/api/connections").header("Authorization", auth)
                    .param("sort", "peerName").param("direction", "asc").param("size", "1")
                    .param("page", Integer.toString(page)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].connectionId").value(expectedIds[page]))
                .andExpect(jsonPath("$.page").value(page)).andExpect(jsonPath("$.size").value(1))
                .andExpect(jsonPath("$.totalElements").value(3)).andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.first").value(page == 0)).andExpect(jsonPath("$.hasPrevious").value(page > 0))
                .andExpect(jsonPath("$.last").value(page == 2)).andExpect(jsonPath("$.hasNext").value(page < 2));
        }

        mockMvc.perform(get("/api/connections").header("Authorization", auth).param("search", " aLpHa ")
                .param("sort", "peerName").param("direction", "desc").param("size", "1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
            .andExpect(jsonPath("$.content[0].connectionId").value(second.getConnectionId()));
        mockMvc.perform(get("/api/connections").header("Authorization", auth).param("search", "Aardvark"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/connections").param("sort", "peerName").param("direction", "asc"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    @Transactional
    void paginatedListsFilterSortAndRemainScopedToAuthenticatedUser() throws Exception {
        User owner = user("page-owner");
        User peer = user("page-peer");
        User requester = user("page-requester");
        User outsider = user("page-outsider");
        SkillCategory category = new SkillCategory();
        category.setCategoryName("Page category " + UUID.randomUUID());
        category = categoryRepository.saveAndFlush(category);
        Skill skill = new Skill();
        skill.setCategory(category);
        skill.setSkillName("Paging skill");
        skill.setDescription("For pagination integration coverage");
        skill = skillRepository.saveAndFlush(skill);

        Connection accepted = connection(owner, peer, ConnectionStatus.ACCEPTED);
        connectionRepository.saveAndFlush(accepted);
        Connection request = connection(requester, owner, ConnectionStatus.PENDING);
        request.setRequestMessage("Could we collaborate?");
        connectionRepository.saveAndFlush(request);

        Profile peerProfile = new Profile();
        peerProfile.setUser(peer);
        peerProfile.setCollege("North College");
        peerProfile.setDepartment("Design");
        profileRepository.saveAndFlush(peerProfile);
        UserSkill peerSkill = new UserSkill();
        peerSkill.setUser(peer);
        peerSkill.setSkill(skill);
        peerSkill.setSkillType(SkillType.TEACH);
        peerSkill.setProficiencyLevel(ProficiencyLevel.ADVANCED);
        userSkillRepository.saveAndFlush(peerSkill);
        UserAvailability peerAvailability = new UserAvailability();
        peerAvailability.setUser(peer);
        peerAvailability.setAvailableDay(java.time.DayOfWeek.MONDAY);
        peerAvailability.setStartTime(LocalTime.of(9, 0));
        peerAvailability.setEndTime(LocalTime.of(17, 0));
        peerAvailability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        userAvailabilityRepository.saveAndFlush(peerAvailability);

        task(owner, peer, skill, "Task Beta", TaskDifficulty.HARD);
        task(owner, peer, skill, "Task Alpha", TaskDifficulty.EASY);
        task(outsider, peer, skill, "Private Task", TaskDifficulty.EASY);

        ExchangeSession exchange = session(owner, peer, skill, "Exchange Alpha");
        sessionRepository.saveAndFlush(exchange);
        ExchangeSession privateExchange = session(outsider, peer, skill, "Private Exchange");
        sessionRepository.saveAndFlush(privateExchange);

        Feedback feedback = new Feedback();
        feedback.setSession(exchange);
        feedback.setReviewer(owner);
        feedback.setReviewee(peer);
        feedback.setKnowledgeRating(4);
        feedback.setCommunicationRating(4);
        feedback.setExperienceRating(4);
        feedback.setPunctualityRating(4);
        feedback.setCooperationRating(4);
        feedback.setComments("Helpful review");
        feedback.setCreatedAt(OffsetDateTime.now());
        feedbackRepository.saveAndFlush(feedback);

        String ownerToken = token(owner);
        String outsiderToken = token(outsider);
        String ownerAuth = "Bearer " + ownerToken;

        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(20));
        mockMvc.perform(get("/api/exchange-sessions/me").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(20));
        mockMvc.perform(get("/api/connections").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(20));
        mockMvc.perform(get("/api/feedback/given").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(20));

        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("page", "0").param("size", "1")
                .param("sort", "title").param("direction", "asc").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(1))
            .andExpect(jsonPath("$.totalElements").value(2)).andExpect(jsonPath("$.totalPages").value(2))
            .andExpect(jsonPath("$.content[0].title").value("Task Alpha"));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("difficulty", "EASY")
                .param("search", "alpha").param("page", "0").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "assigned").param("status", "ASSIGNED")
                .header("Authorization", "Bearer " + token(peer)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(3));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "assigned").param("status", "COMPLETED")
                .header("Authorization", "Bearer " + token(peer)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("page", "4")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(0));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("size", "101")
                .header("Authorization", ownerAuth)).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("sort", "passwordHash")
                .header("Authorization", ownerAuth)).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("page", "0")
                .header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content[0].title").value("Private Task"));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("search", "Task Alpha")
                .param("page", "0").header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("page", "-1")
                .header("Authorization", ownerAuth)).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/practice-tasks/me").param("role", "created").param("page", "0"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0").param("size", "1")
                .param("search", "alpha").param("sort", "title").param("direction", "asc")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content[0].title").value("Exchange Alpha"));
        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0")
                .header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].title").value("Private Exchange"));
        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0").param("search", "Alpha")
                .header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0").param("exchangeType", "LEARNING")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0").param("exchangeType", "TEACHING")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/exchange-sessions/me").param("period", "upcoming").param("status", "COMPLETED")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/exchange-sessions/me").param("period", "past").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/exchange-sessions/me").param("page", "0"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/connections").param("page", "0").param("size", "1")
                .param("search", "peer").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content[0].status").value("ACCEPTED"));
        for (var filter : Map.of("college", "Missing College", "department", "Missing Department",
                "category", "Missing Category", "skill", "Missing Skill", "availability", "UNAVAILABLE",
                "minimumRating", "5").entrySet()) {
            mockMvc.perform(get("/api/connections").param(filter.getKey(), filter.getValue())
                    .header("Authorization", ownerAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        }
        mockMvc.perform(get("/api/connections").param("page", "0").param("minimumRating", "3")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/connections").param("page", "0").param("size", "1")
                .param("college", "North College").param("department", "Design")
                .param("category", category.getCategoryName()).param("skill", skill.getSkillName())
                .param("availability", "AVAILABLE").param("minimumRating", "4")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content.length()").value(1));
        mockMvc.perform(get("/api/connections/filter-options").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.minimumRatings[0]").value("3"));
        mockMvc.perform(get("/api/connections/requests/received").param("search", "collaborate")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].connectionId").value(request.getConnectionId()));
        mockMvc.perform(get("/api/connections/requests/received").param("status", "ACCEPTED")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/connections/requests/sent").param("search", owner.getUserCode())
                .header("Authorization", "Bearer " + token(requester)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].connectionId").value(request.getConnectionId()));
        mockMvc.perform(get("/api/connections/requests/sent").param("search", "collaborate")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/connections").param("page", "0").header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/connections").param("page", "0"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/feedback/given").param("page", "0").param("rating", "4")
                .param("search", "peer").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/feedback/given").param("page", "0").param("skill", "Paging skill")
                .param("days", "30").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/feedback/given").param("page", "0").param("size", "1")
                .param("skill", "Paging skill").param("days", "30")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1))
            .andExpect(jsonPath("$.totalElements").value(1));
        mockMvc.perform(get("/api/feedback/given").param("page", "0").param("days", "366")
                .header("Authorization", ownerAuth)).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/feedback/received").param("page", "0").param("rating", "1")
                .header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(0));
        mockMvc.perform(get("/api/feedback/given").param("page", "0")
                .header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/feedback/given").param("rating", "6").param("page", "0")
                .header("Authorization", ownerAuth)).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/feedback/given").param("page", "0"))
            .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/feedback/statistics").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.givenCount").value(1))
            .andExpect(jsonPath("$.receivedCount").value(0)).andExpect(jsonPath("$.reviewedSessionIds[0]").value(exchange.getSessionId()));
        mockMvc.perform(get("/api/feedback/statistics").header("Authorization", "Bearer " + token(peer)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.givenCount").value(0))
            .andExpect(jsonPath("$.receivedCount").value(1)).andExpect(jsonPath("$.averageRating").value(4))
            .andExpect(jsonPath("$.ratingCounts[0].rating").value(4)).andExpect(jsonPath("$.ratingCounts[0].count").value(1))
            .andExpect(jsonPath("$.receivedSkills[0]").value(skill.getSkillName()));
        mockMvc.perform(get("/api/profiles/me/statistics").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalConnections").value(1))
            .andExpect(jsonPath("$.completedExchanges").value(1));
        mockMvc.perform(get("/api/dashboard/statistics").header("Authorization", ownerAuth))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalConnections").value(1))
            .andExpect(jsonPath("$.upcomingSessions").value(0));
    }

    private User user(String prefix) {
        String suffix = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName(prefix);
        user.setEmail(prefix + "." + suffix + "@example.test");
        user.setPasswordHash("test-hash");
        user.setParticipationType("BOTH");
        user.setUserCode("U" + suffix.substring(0, 10));
        user.setIsActive(true);
        user.setCreatedAt(OffsetDateTime.now());
        user.setUpdatedAt(OffsetDateTime.now());
        return userRepository.saveAndFlush(user);
    }

    private Connection connection(User sender, User receiver, ConnectionStatus status) {
        Connection connection = new Connection();
        connection.setSender(sender);
        connection.setReceiver(receiver);
        connection.setStatus(status);
        connection.setRequestedAt(OffsetDateTime.now());
        if (status == ConnectionStatus.ACCEPTED) connection.setConnectedAt(OffsetDateTime.now());
        return connection;
    }

    private void task(User creator, User assignee, Skill skill, String title, TaskDifficulty difficulty) {
        PracticeTask task = new PracticeTask();
        task.setCreator(creator);
        task.setAssignee(assignee);
        task.setSkill(skill);
        task.setTitle(title);
        task.setDifficulty(difficulty);
        task.setStatus(PracticeTaskStatus.ASSIGNED);
        task.setAssignedAt(OffsetDateTime.now());
        task.setCreatedAt(OffsetDateTime.now());
        task.setUpdatedAt(OffsetDateTime.now());
        taskRepository.saveAndFlush(task);
    }

    private ExchangeSession session(User organizer, User participant, Skill skill, String title) {
        ExchangeSession session = new ExchangeSession();
        session.setOrganizer(organizer);
        session.setParticipant(participant);
        session.setSkill(skill);
        session.setExchangeType(ExchangeType.LEARNING);
        session.setTitle(title);
        session.setScheduledDate(LocalDate.now().plusDays(2));
        session.setStartTime(LocalTime.NOON);
        session.setDurationMinutes(30);
        session.setStatus(ExchangeSessionStatus.COMPLETED);
        session.setCreatedAt(OffsetDateTime.now());
        session.setUpdatedAt(OffsetDateTime.now());
        return session;
    }

    private String token(User user) { return jwtService.generateToken(user.getUserId(), user.getEmail()); }
}

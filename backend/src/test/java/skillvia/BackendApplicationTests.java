package skillvia;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import skillvia.entity.User;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.repository.SkillRepository;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.UserRepository;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.ConversationRepository;
import skillvia.repository.ConversationParticipantRepository;
import skillvia.repository.MessageRepository;
import skillvia.security.JwtService;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class BackendApplicationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private ConnectionRepository connectionRepository;

	@Autowired
	private ExchangeSessionRepository exchangeSessionRepository;

	@Autowired
	private ConversationRepository conversationRepository;

	@Autowired
	private ConversationParticipantRepository conversationParticipantRepository;

	@Autowired
	private MessageRepository messageRepository;

	@Autowired
	private JwtService jwtService;

	@Autowired
	private SkillRepository skillRepository;

	@Autowired
	private SkillCategoryRepository skillCategoryRepository;

	@Test
	void contextLoads() {
	}

	@Test
	void protectedEndpointRejectsMissingToken() throws Exception {
		mockMvc.perform(get("/api/users/me"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void exchangeSessionEndpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/exchange-sessions/me"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void chatEndpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/conversations")).andExpect(status().isUnauthorized());
	}

	@Test
	void chatLifecycleCoversUnreadDeletedMessagesReadPinAndParticipantAccess() throws Exception {
		User first = createUser("chat-first", "BOTH");
		User second = createUser("chat-second", "BOTH");
		User outsider = createUser("chat-outsider", "BOTH");
		var accepted = new skillvia.entity.Connection();
		accepted.setSender(first);
		accepted.setReceiver(second);
		accepted.setStatus(skillvia.entity.ConnectionStatus.ACCEPTED);
		accepted.setRequestedAt(OffsetDateTime.now());
		connectionRepository.saveAndFlush(accepted);
		String firstToken = tokenFor(first);
		String secondToken = tokenFor(second);
		String outsiderToken = tokenFor(outsider);
		Long conversationId = null;
		try {
			var opened = mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"otherUserId\":" + second.getUserId() + "}"))
				.andExpect(status().isCreated())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.otherParticipant.userId").value(second.getUserId()))
				.andReturn();
			conversationId = ((Number) com.jayway.jsonpath.JsonPath.read(
				opened.getResponse().getContentAsString(), "$.conversationId")).longValue();
			mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + secondToken)
					.contentType("application/json").content("{\"otherUserId\":" + first.getUserId() + "}"))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.conversationId").value(conversationId));
			mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"otherUserId\":" + first.getUserId() + "}"))
				.andExpect(status().isBadRequest());

			String conversationPath = "/api/conversations/" + conversationId;
			mockMvc.perform(post(conversationPath + "/messages").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"messageText\":\"  from first  \",\"senderId\":" + outsider.getUserId() + "}"))
				.andExpect(status().isCreated())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.sender.userId").value(first.getUserId()))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.messageText").value("from first"));
			mockMvc.perform(post(conversationPath + "/messages").header("Authorization", "Bearer " + secondToken)
					.contentType("application/json").content("{\"messageText\":\"from second\"}"))
				.andExpect(status().isCreated());
			mockMvc.perform(post(conversationPath + "/messages").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"messageText\":\"   \"}"))
				.andExpect(status().isBadRequest());
			String oversizedMessage = "x".repeat(5001);
			mockMvc.perform(post(conversationPath + "/messages").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"messageText\":\"" + oversizedMessage + "\"}"))
				.andExpect(status().isBadRequest());

			var firstParticipant = conversationParticipantRepository
				.findByConversation_ConversationIdAndUser_UserId(conversationId, first.getUserId()).orElseThrow();
			firstParticipant.setLastReadAt(null);
			conversationParticipantRepository.save(firstParticipant);
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].unreadCount").value(1))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].lastMessagePreview").value("from second"))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].otherParticipant.passwordHash").doesNotExist());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(conversationPath + "/read")
					.header("Authorization", "Bearer " + firstToken)).andExpect(status().isNoContent());
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].unreadCount").value(0));
			mockMvc.perform(get(conversationPath + "/messages").param("page", "0").param("size", "1")
					.header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.totalElements").value(2))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.content[0].messageText").value("from first"));
			var incomingPage = messageRepository.findAllByConversation_ConversationId(conversationId,
				org.springframework.data.domain.PageRequest.of(1, 1,
					org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Order.asc("sentAt"),
						org.springframework.data.domain.Sort.Order.asc("messageId"))));
			var incoming = incomingPage.getContent().get(0);
			incoming.setIsDeleted(true);
			messageRepository.save(incoming);
			mockMvc.perform(get(conversationPath + "/messages").param("page", "1").param("size", "1")
					.header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.content[0].isDeleted").value(true))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.content[0].messageText").value("[deleted message]"));
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].unreadCount").value(0))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].lastMessagePreview").value("[deleted message]"));

			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(conversationPath + "/pin")
					.header("Authorization", "Bearer " + firstToken)).andExpect(status().isNoContent());
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].isPinned").value(true));
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + secondToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].isPinned").value(false));
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(conversationPath + "/read")
					.header("Authorization", "Bearer " + firstToken)).andExpect(status().isNoContent());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(conversationPath + "/unpin")
					.header("Authorization", "Bearer " + firstToken)).andExpect(status().isNoContent());
			mockMvc.perform(get("/api/conversations").header("Authorization", "Bearer " + firstToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].isPinned").value(false));
			mockMvc.perform(get(conversationPath + "/messages").header("Authorization", "Bearer " + outsiderToken))
				.andExpect(status().isNotFound());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(conversationPath + "/read")
					.header("Authorization", "Bearer " + outsiderToken)).andExpect(status().isNotFound());

			accepted.setStatus(skillvia.entity.ConnectionStatus.CANCELLED);
			connectionRepository.saveAndFlush(accepted);
			mockMvc.perform(post(conversationPath + "/messages").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"messageText\":\"blocked after connection ended\"}"))
				.andExpect(status().isConflict());
			mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"otherUserId\":" + second.getUserId() + "}"))
				.andExpect(status().isConflict());
		} finally {
			if (conversationId != null) conversationRepository.deleteById(conversationId);
			userRepository.deleteById(first.getUserId());
			userRepository.deleteById(second.getUserId());
			userRepository.deleteById(outsider.getUserId());
		}
	}

	@Test
	void simultaneousChatOpeningReusesTheUniqueConversation() throws Exception {
		User first = createUser("chat-race-first", "BOTH");
		User second = createUser("chat-race-second", "BOTH");
		var accepted = new skillvia.entity.Connection();
		accepted.setSender(first);
		accepted.setReceiver(second);
		accepted.setStatus(skillvia.entity.ConnectionStatus.ACCEPTED);
		accepted.setRequestedAt(OffsetDateTime.now());
		connectionRepository.saveAndFlush(accepted);
		String firstToken = tokenFor(first);
		String secondToken = tokenFor(second);
		ExecutorService executor = Executors.newFixedThreadPool(2);
		CountDownLatch ready = new CountDownLatch(2);
		CountDownLatch start = new CountDownLatch(1);
		try {
			Future<org.springframework.test.web.servlet.MvcResult> one = executor.submit(() -> {
				ready.countDown(); start.await();
				return mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + firstToken)
					.contentType("application/json").content("{\"otherUserId\":" + second.getUserId() + "}"))
					.andReturn();
			});
			Future<org.springframework.test.web.servlet.MvcResult> two = executor.submit(() -> {
				ready.countDown(); start.await();
				return mockMvc.perform(post("/api/conversations").header("Authorization", "Bearer " + secondToken)
					.contentType("application/json").content("{\"otherUserId\":" + first.getUserId() + "}"))
					.andReturn();
			});
			org.junit.jupiter.api.Assertions.assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
			start.countDown();
			var resultOne = one.get(20, java.util.concurrent.TimeUnit.SECONDS);
			var resultTwo = two.get(20, java.util.concurrent.TimeUnit.SECONDS);
			org.junit.jupiter.api.Assertions.assertTrue(
				java.util.Set.of(200, 201).contains(resultOne.getResponse().getStatus()));
			org.junit.jupiter.api.Assertions.assertTrue(
				java.util.Set.of(200, 201).contains(resultTwo.getResponse().getStatus()));
			Object conversationIdOne = com.jayway.jsonpath.JsonPath.read(
				resultOne.getResponse().getContentAsString(), "$.conversationId");
			Object conversationIdTwo = com.jayway.jsonpath.JsonPath.read(
				resultTwo.getResponse().getContentAsString(), "$.conversationId");
			org.junit.jupiter.api.Assertions.assertEquals(conversationIdOne, conversationIdTwo);
		} finally {
			start.countDown();
			executor.shutdownNow();
			executor.awaitTermination(10, java.util.concurrent.TimeUnit.SECONDS);
			Long user1 = Math.min(first.getUserId(), second.getUserId());
			Long user2 = Math.max(first.getUserId(), second.getUserId());
			conversationRepository.findByUser1_UserIdAndUser2_UserId(user1, user2)
				.ifPresent(conversation -> conversationRepository.deleteById(conversation.getConversationId()));
			userRepository.deleteById(first.getUserId());
			userRepository.deleteById(second.getUserId());
		}
	}

	@Test
	void exchangeSessionLifecycleAndTopicOperationsWorkForParticipants() throws Exception {
		String suffix = UUID.randomUUID().toString();
		User organizer = createUser("session-organizer", "BOTH");
		User participant = createUser("session-participant", "BOTH");
		User outsider = createUser("session-outsider", "BOTH");
		SkillCategory category = new SkillCategory();
		category.setCategoryName("Session tests " + suffix);
		category = skillCategoryRepository.saveAndFlush(category);
		Skill skill = new Skill();
		skill.setCategory(category);
		skill.setSkillName("Session skill " + suffix);
		skill.setDescription("Integration test skill");
		skill = skillRepository.saveAndFlush(skill);
		var connection = new skillvia.entity.Connection();
		connection.setSender(organizer);
		connection.setReceiver(participant);
		connection.setStatus(skillvia.entity.ConnectionStatus.ACCEPTED);
		connection.setRequestedAt(OffsetDateTime.now());
		connectionRepository.saveAndFlush(connection);
		String organizerToken = tokenFor(organizer);
		String participantToken = tokenFor(participant);
		String outsiderToken = tokenFor(outsider);
		Long sessionId = null;
		try {
			mockMvc.perform(post("/api/exchange-sessions").header("Authorization", "Bearer " + organizerToken)
					.contentType("application/json").content("{\"exchangeType\":\"INVALID\"}"))
				.andExpect(status().isBadRequest());
			String createBody = "{\"participantId\":" + participant.getUserId() + ",\"skillId\":" + skill.getSkillId()
				+ ",\"exchangeType\":\"LEARNING\",\"title\":\"Session test\",\"description\":\"Practice together\","
				+ "\"scheduledDate\":\"" + java.time.LocalDate.now().plusDays(3) + "\",\"startTime\":\"12:00:00\","
				+ "\"durationMinutes\":60,\"organizerId\":" + outsider.getUserId()
				+ ",\"status\":\"COMPLETED\",\"completedAt\":\"2026-01-01T12:00:00Z\","
				+ "\"topics\":[{\"topicName\":\"Basics\",\"displayOrder\":2}]}";
			var created = mockMvc.perform(post("/api/exchange-sessions").header("Authorization", "Bearer " + organizerToken)
					.contentType("application/json").content(createBody))
				.andExpect(status().isCreated())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.status").value("SCHEDULED"))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.organizer.userId").value(organizer.getUserId()))
				.andReturn();
			sessionId = ((Number) com.jayway.jsonpath.JsonPath.read(
				created.getResponse().getContentAsString(), "$.sessionId")).longValue();
			mockMvc.perform(get("/api/exchange-sessions/me").param("period", "upcoming").param("status", "SCHEDULED")
					.header("Authorization", "Bearer " + organizerToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.content[0].sessionId").value(sessionId));
			mockMvc.perform(get("/api/exchange-sessions/" + sessionId).header("Authorization", "Bearer " + participantToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.skill.skillName").value(skill.getSkillName()));
			mockMvc.perform(get("/api/exchange-sessions/" + sessionId + "/topics")
					.header("Authorization", "Bearer " + participantToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].displayOrder").value(2));
			var addedTopic = mockMvc.perform(post("/api/exchange-sessions/" + sessionId + "/topics")
					.header("Authorization", "Bearer " + participantToken).contentType("application/json")
					.content("{\"topicName\":\"Practice\"}"))
				.andExpect(status().isCreated()).andReturn();
			Number topicId = com.jayway.jsonpath.JsonPath.read(addedTopic.getResponse().getContentAsString(), "$.topicId");
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.put("/api/exchange-sessions/" + sessionId + "/topics/" + topicId)
					.header("Authorization", "Bearer " + participantToken).contentType("application/json")
					.content("{\"topicName\":\"Advanced practice\"}"))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.topicName").value("Advanced practice"));
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.delete("/api/exchange-sessions/" + sessionId + "/topics/" + topicId)
					.header("Authorization", "Bearer " + participantToken))
				.andExpect(status().isNoContent());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.put("/api/exchange-sessions/" + sessionId).header("Authorization", "Bearer " + participantToken)
					.contentType("application/json").content("{\"title\":\"Not organizer\"}"))
				.andExpect(status().isForbidden());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.put("/api/exchange-sessions/" + sessionId).header("Authorization", "Bearer " + organizerToken)
					.contentType("application/json").content("{\"title\":\"Updated session\"}"))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.title").value("Updated session"));
			mockMvc.perform(get("/api/exchange-sessions/" + sessionId).header("Authorization", "Bearer " + outsiderToken))
				.andExpect(status().isNotFound());
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.put("/api/exchange-sessions/" + sessionId + "/cancel")
					.header("Authorization", "Bearer " + participantToken))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.status").value("CANCELLED"));
			mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
					.put("/api/exchange-sessions/" + sessionId).header("Authorization", "Bearer " + organizerToken)
					.contentType("application/json").content("{\"title\":\"Cannot edit cancelled\"}"))
				.andExpect(status().isConflict());
		} finally {
			if (sessionId != null) exchangeSessionRepository.deleteById(sessionId);
			userRepository.deleteById(organizer.getUserId());
			userRepository.deleteById(participant.getUserId());
			userRepository.deleteById(outsider.getUserId());
			skillRepository.delete(skill);
			skillCategoryRepository.delete(category);
		}
	}

	@Test
	void connectionEndpointsRejectMissingAndInvalidTokens() throws Exception {
		mockMvc.perform(get("/api/connections/requests/received"))
			.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/connections").header("Authorization", "Bearer invalid-token"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void concurrentRequestsForSamePairCannotCreateDuplicates() throws Exception {
		User first = createUser("connection-race-a", "BOTH");
		User second = createUser("connection-race-b", "BOTH");
		String firstToken = tokenFor(first);
		String secondToken = tokenFor(second);
		ExecutorService executor = Executors.newFixedThreadPool(2);
		CountDownLatch ready = new CountDownLatch(2);
		CountDownLatch start = new CountDownLatch(1);
		try {
			Future<Integer> forward = executor.submit(() -> sendConnectionRequest(firstToken, second.getUserId(), ready, start));
			Future<Integer> reverse = executor.submit(() -> sendConnectionRequest(secondToken, first.getUserId(), ready, start));
			org.junit.jupiter.api.Assertions.assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
			start.countDown();
			int firstStatus = forward.get(20, java.util.concurrent.TimeUnit.SECONDS);
			int secondStatus = reverse.get(20, java.util.concurrent.TimeUnit.SECONDS);
			org.junit.jupiter.api.Assertions.assertEquals(1,
				java.util.stream.IntStream.of(firstStatus, secondStatus).filter(statusCode -> statusCode == 201).count());
			org.junit.jupiter.api.Assertions.assertEquals(1,
				java.util.stream.IntStream.of(firstStatus, secondStatus).filter(statusCode -> statusCode == 409).count());
		} finally {
			start.countDown();
			executor.shutdownNow();
			executor.awaitTermination(10, java.util.concurrent.TimeUnit.SECONDS);
			connectionRepository.findAll().stream()
				.filter(connection -> (connection.getSender().getUserId().equals(first.getUserId())
					&& connection.getReceiver().getUserId().equals(second.getUserId()))
					|| (connection.getSender().getUserId().equals(second.getUserId())
					&& connection.getReceiver().getUserId().equals(first.getUserId())))
				.forEach(connection -> connectionRepository.deleteById(connection.getConnectionId()));
			userRepository.deleteById(first.getUserId());
			userRepository.deleteById(second.getUserId());
		}
	}

	@Test
	void profileEndpointRejectsMissingToken() throws Exception {
		mockMvc.perform(get("/api/profiles/me"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void userSkillEndpointRejectsMissingToken() throws Exception {
		mockMvc.perform(get("/api/user-skills/me"))
			.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/skills/categories"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	@Transactional
	void nonPositiveSkillIdentifiersAreRejected() throws Exception {
		String token = tokenFor(createUser("bad-skill-id", "BOTH"));
		mockMvc.perform(get("/api/skills/0").header("Authorization", "Bearer " + token))
			.andExpect(status().isBadRequest());
		mockMvc.perform(get("/api/skills").param("categoryId", "0")
				.header("Authorization", "Bearer " + token))
			.andExpect(status().isBadRequest());
	}

	@Test
	void protectedEndpointRejectsInvalidToken() throws Exception {
		mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer not-a-jwt"))
			.andExpect(status().isUnauthorized());
	}

	@Test
	void registrationAndLoginRoutesArePublic() throws Exception {
		mockMvc.perform(post("/api/users/register").contentType("application/json").content("{}"))
			.andExpect(status().isBadRequest());
		mockMvc.perform(post("/api/users/login").contentType("application/json").content("{}"))
			.andExpect(status().isBadRequest());
	}

	@Test
	@Transactional
	void profileAndLinkEndpointsPersistAndEnforceOwnership() throws Exception {
		User owner = createUser("owner");
		User otherUser = createUser("other");
		String ownerToken = jwtService.generateToken(owner.getUserId(), owner.getEmail());
		String otherToken = jwtService.generateToken(otherUser.getUserId(), otherUser.getEmail());

		mockMvc.perform(get("/api/profiles/me").header("Authorization", "Bearer " + ownerToken))
			.andExpect(status().isNotFound());

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/profiles/me").header("Authorization", "Bearer " + ownerToken)
				.contentType("application/json")
				.content("{\"bio\":\"First bio\",\"college\":\"SkillVia College\",\"department\":\"Computing\",\"year\":\"Year 2\",\"location\":\"Delhi\",\"interests\":\"Java\",\"learningGoals\":\"Build apps\",\"preferredLearningStyle\":\"Hands-on\",\"profileImageUrl\":\"https://example.com/profile.png\"}"))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.bio").value("First bio"))
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.userId").value(owner.getUserId()));

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/profiles/me").header("Authorization", "Bearer " + ownerToken)
				.contentType("application/json").content("{\"bio\":\"Updated bio\",\"college\":\"SkillVia College\"}"))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.bio").value("Updated bio"));

		var addLink = mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/profiles/me/links").header("Authorization", "Bearer " + ownerToken)
				.contentType("application/json").content("{\"linkType\":\"GITHUB\",\"url\":\"https://github.com/owner\"}"))
			.andExpect(status().isCreated()).andReturn();
		long linkId = ((Number) com.jayway.jsonpath.JsonPath.read(
			addLink.getResponse().getContentAsString(), "$.linkId")).longValue();

		mockMvc.perform(get("/api/profiles/me/links").header("Authorization", "Bearer " + ownerToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].linkType").value("GITHUB"));

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/profiles/me/links/" + linkId).header("Authorization", "Bearer " + otherToken)
				.contentType("application/json").content("{\"linkType\":\"PORTFOLIO\",\"url\":\"https://example.com\"}"))
			.andExpect(status().isNotFound());
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.delete("/api/profiles/me/links/" + linkId).header("Authorization", "Bearer " + otherToken))
			.andExpect(status().isNotFound());

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/profiles/me/links/" + linkId).header("Authorization", "Bearer " + ownerToken)
				.contentType("application/json").content("{\"linkType\":\"LINKEDIN\",\"url\":\"https://linkedin.com/in/owner\"}"))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.linkType").value("LINKEDIN"));

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.delete("/api/profiles/me/links/" + linkId).header("Authorization", "Bearer " + ownerToken))
			.andExpect(status().isNoContent());
		mockMvc.perform(get("/api/profiles/me/links").header("Authorization", "Bearer " + ownerToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$").isEmpty());
	}

	@Test
	@Transactional
	void skillCatalogueAndUserSkillEndpointsEnforceBusinessRules() throws Exception {
		String suffix = UUID.randomUUID().toString();
		SkillCategory category = new SkillCategory();
		category.setCategoryName("Test category " + suffix);
		category.setDescription("Created by rollback-only API test");
		category = skillCategoryRepository.saveAndFlush(category);
		Skill[] catalogue = new Skill[4];
		for (int i = 0; i < catalogue.length; i++) {
			Skill skill = new Skill();
			skill.setCategory(category);
			skill.setSkillName("Test skill " + i + " " + suffix);
			skill.setDescription("API test skill");
			catalogue[i] = skillRepository.saveAndFlush(skill);
		}

		mockMvc.perform(get("/api/skills/categories").header("Authorization", "Bearer " + tokenFor(createUser("catalog", "BOTH"))))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
				.jsonPath("$[?(@.categoryId == " + category.getCategoryId() + ")]").isNotEmpty());
		String authToken = tokenFor(createUser("skills", "BOTH"));
		mockMvc.perform(get("/api/skills").param("categoryId", category.getCategoryId().toString())
				.header("Authorization", "Bearer " + authToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.length()").value(4));
		mockMvc.perform(get("/api/skills").header("Authorization", "Bearer " + authToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
				.jsonPath("$[?(@.skillId == " + catalogue[0].getSkillId() + ")]").isNotEmpty());
		mockMvc.perform(get("/api/skills/" + catalogue[0].getSkillId()).header("Authorization", "Bearer " + authToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
				.jsonPath("$.skillId").value(catalogue[0].getSkillId()));

		String firstLearn = addUserSkill(authToken, catalogue[0].getSkillId(), "LEARN");
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content("{\"skillId\":" + catalogue[3].getSkillId()
					+ ",\"skillType\":\"LEARN\",\"proficiencyLevel\":\"BEGINNER\",\"progressPercentage\":101}"))
			.andExpect(status().isBadRequest());
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content(userSkillJson(catalogue[0].getSkillId(), "LEARN")))
			.andExpect(status().isConflict());
		addUserSkill(authToken, catalogue[1].getSkillId(), "LEARN");
		addUserSkill(authToken, catalogue[2].getSkillId(), "LEARN");
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content(userSkillJson(catalogue[3].getSkillId(), "LEARN")))
			.andExpect(status().isBadRequest());

		String teaching = addUserSkill(authToken, catalogue[0].getSkillId(), "TEACH");
		addUserSkill(authToken, catalogue[3].getSkillId(), "TEACH");
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content(userSkillJson(catalogue[0].getSkillId(), "TEACH")))
			.andExpect(status().isConflict());

		mockMvc.perform(get("/api/user-skills/me").header("Authorization", "Bearer " + authToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.length()").value(5));
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/user-skills/me/" + firstLearn).header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content("{\"progressPercentage\":101}"))
			.andExpect(status().isBadRequest());
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/user-skills/me/" + firstLearn).header("Authorization", "Bearer " + authToken)
				.contentType("application/json").content("{\"proficiencyLevel\":\"ADVANCED\",\"description\":\"Building projects\",\"progressPercentage\":75}"))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.progressPercentage").value(75))
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.proficiencyLevel").value("ADVANCED"));

		String otherToken = tokenFor(createUser("skill-other", "BOTH"));
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.put("/api/user-skills/me/" + teaching).header("Authorization", "Bearer " + otherToken)
				.contentType("application/json").content("{\"proficiencyLevel\":\"ADVANCED\"}"))
			.andExpect(status().isNotFound());
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.delete("/api/user-skills/me/" + teaching).header("Authorization", "Bearer " + otherToken))
			.andExpect(status().isNotFound());
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.delete("/api/user-skills/me/" + firstLearn).header("Authorization", "Bearer " + authToken))
			.andExpect(status().isNoContent());
		mockMvc.perform(get("/api/user-skills/me").header("Authorization", "Bearer " + authToken))
			.andExpect(status().isOk())
			.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.length()").value(4));

		String learnOnlyToken = tokenFor(createUser("learn-only", "LEARN"));
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + learnOnlyToken)
				.contentType("application/json").content(userSkillJson(catalogue[0].getSkillId(), "TEACH")))
			.andExpect(status().isForbidden());
		String teachOnlyToken = tokenFor(createUser("teach-only", "TEACH"));
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + teachOnlyToken)
				.contentType("application/json").content(userSkillJson(catalogue[0].getSkillId(), "LEARN")))
			.andExpect(status().isForbidden());
	}

	@Test
	void concurrentLearningSkillAddsCannotExceedThree() throws Exception {
		String suffix = UUID.randomUUID().toString();
		SkillCategory category = new SkillCategory();
		category.setCategoryName("Concurrent test " + suffix);
		category = skillCategoryRepository.saveAndFlush(category);
		List<Skill> skills = new ArrayList<>();
		for (int i = 0; i < 4; i++) {
			Skill skill = new Skill();
			skill.setCategory(category);
			skill.setSkillName("Concurrent skill " + i + " " + suffix);
			skills.add(skillRepository.saveAndFlush(skill));
		}
		User user = createUser("concurrent-learn", "BOTH");
		String token = tokenFor(user);
		ExecutorService executor = Executors.newFixedThreadPool(4);
		CountDownLatch ready = new CountDownLatch(4);
		CountDownLatch start = new CountDownLatch(1);
		try {
			List<Future<Integer>> results = new ArrayList<>();
			for (Skill skill : skills) {
				results.add(executor.submit(() -> {
					ready.countDown();
					if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) {
						throw new IllegalStateException("Concurrent test did not start");
					}
					return mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
							.post("/api/user-skills/me").header("Authorization", "Bearer " + token)
							.contentType("application/json").content(userSkillJson(skill.getSkillId(), "LEARN")))
						.andReturn().getResponse().getStatus();
				}));
			}
			org.junit.jupiter.api.Assertions.assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
			start.countDown();
			int created = 0;
			int rejected = 0;
			for (Future<Integer> result : results) {
				int status = result.get(20, java.util.concurrent.TimeUnit.SECONDS);
				if (status == 201) created++;
				if (status == 400) rejected++;
			}
			org.junit.jupiter.api.Assertions.assertEquals(3, created);
			org.junit.jupiter.api.Assertions.assertEquals(1, rejected);
		} finally {
			start.countDown();
			executor.shutdownNow();
			executor.awaitTermination(10, java.util.concurrent.TimeUnit.SECONDS);
			userRepository.deleteById(user.getUserId());
			skillRepository.deleteAll(skills);
			skillCategoryRepository.delete(category);
		}
	}

	private User createUser(String prefix) {
		return createUser(prefix, "BOTH");
	}

	private User createUser(String prefix, String participationType) {
		String suffix = UUID.randomUUID().toString();
		User user = new User();
		user.setFullName("Profile test " + prefix);
		user.setEmail(prefix + "." + suffix + "@example.com");
		user.setPasswordHash("test-hash");
		user.setParticipationType(participationType);
		user.setIsActive(true);
		user.setCreatedAt(OffsetDateTime.now());
		user.setUpdatedAt(OffsetDateTime.now());
		return userRepository.saveAndFlush(user);
	}

	private String tokenFor(User user) {
		return jwtService.generateToken(user.getUserId(), user.getEmail());
	}

	private int sendConnectionRequest(String token, Long receiverId, CountDownLatch ready, CountDownLatch start)
			throws Exception {
		ready.countDown();
		if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) {
			throw new IllegalStateException("Concurrent request test did not start");
		}
		return mockMvc.perform(post("/api/connections/requests").header("Authorization", "Bearer " + token)
				.contentType("application/json").content("{\"receiverUserId\":" + receiverId + "}"))
			.andReturn().getResponse().getStatus();
	}

	private String addUserSkill(String token, Long skillId, String skillType) throws Exception {
		var result = mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.post("/api/user-skills/me").header("Authorization", "Bearer " + token)
				.contentType("application/json").content(userSkillJson(skillId, skillType)))
			.andExpect(status().isCreated()).andReturn();
		Number userSkillId = com.jayway.jsonpath.JsonPath.read(
			result.getResponse().getContentAsString(), "$.userSkillId");
		return userSkillId.toString();
	}

	private String userSkillJson(Long skillId, String skillType) {
		return "{\"skillId\":" + skillId + ",\"skillType\":\"" + skillType
			+ "\",\"proficiencyLevel\":\"BEGINNER\",\"description\":\"API test\"}";
	}

}

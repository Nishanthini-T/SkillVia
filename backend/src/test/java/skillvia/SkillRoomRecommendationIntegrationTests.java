package skillvia;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.entity.SkillType;
import skillvia.entity.User;
import skillvia.entity.UserSkill;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ProfileRepository;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserRepository;
import skillvia.repository.UserSkillRepository;
import skillvia.security.JwtService;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class SkillRoomRecommendationIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSkillRepository userSkillRepository;
    @Autowired private SkillRepository skillRepository;
    @Autowired private SkillCategoryRepository categoryRepository;
    @Autowired private ConnectionRepository connectionRepository;
    @Autowired private ProfileRepository profileRepository;
    @Autowired private JwtService jwtService;

    @Test
    void recommendationsGroupBothDirectionsAndApplyActivityConnectionAndOptionalProfileRules() throws Exception {
        String suffix = UUID.randomUUID().toString();
        SkillCategory category = new SkillCategory();
        category.setCategoryName("Matching test " + suffix);
        category = categoryRepository.saveAndFlush(category);
        List<Skill> skills = new ArrayList<>();
        skills.add(skill(category, "Java " + suffix));
        skills.add(skill(category, "Python " + suffix));
        skills.add(skill(category, "Design " + suffix));

        User me = user("match-me", suffix, true);
        User bothDirections = user("match-bidirectional", suffix, true);
        User declined = user("match-declined", suffix, true);
        User cancelled = user("match-cancelled", suffix, true);
        User removed = user("match-removed", suffix, true);
        User noProfile = user("match-no-profile", suffix, true);
        User inactive = user("match-inactive", suffix, false);
        User pending = user("match-pending", suffix, true);
        User accepted = user("match-accepted", suffix, true);
        List<User> users = List.of(me, bothDirections, declined, cancelled, removed, noProfile,
            inactive, pending, accepted);
        List<Connection> connections = new ArrayList<>();
        try {
            me = userRepository.saveAndFlush(me);
            bothDirections = userRepository.saveAndFlush(bothDirections);
            declined = userRepository.saveAndFlush(declined);
            cancelled = userRepository.saveAndFlush(cancelled);
            removed = userRepository.saveAndFlush(removed);
            noProfile = userRepository.saveAndFlush(noProfile);
            inactive = userRepository.saveAndFlush(inactive);
            pending = userRepository.saveAndFlush(pending);
            accepted = userRepository.saveAndFlush(accepted);
            users = List.of(me, bothDirections, declined, cancelled, removed, noProfile,
                inactive, pending, accepted);

            addSkill(me, skills.get(0), SkillType.LEARN);
            addSkill(me, skills.get(1), SkillType.LEARN);
            addSkill(me, skills.get(2), SkillType.TEACH);
            addSkill(bothDirections, skills.get(0), SkillType.TEACH);
            addSkill(bothDirections, skills.get(1), SkillType.TEACH);
            addSkill(bothDirections, skills.get(2), SkillType.LEARN);
            addSkill(declined, skills.get(0), SkillType.TEACH);
            addSkill(cancelled, skills.get(0), SkillType.TEACH);
            addSkill(removed, skills.get(0), SkillType.TEACH);
            addSkill(noProfile, skills.get(0), SkillType.TEACH);
            addSkill(inactive, skills.get(0), SkillType.TEACH);
            addSkill(pending, skills.get(0), SkillType.TEACH);
            addSkill(accepted, skills.get(0), SkillType.TEACH);

            skillvia.entity.Profile profile = new skillvia.entity.Profile();
            profile.setUser(bothDirections);
            profile.setBio("A matching learner");
            profile.setCollege("SkillVia College");
            profile.setLocation("Remote");
            profileRepository.saveAndFlush(profile);

            connections.add(connection(pending, me, ConnectionStatus.PENDING));
            connections.add(connection(me, accepted, ConnectionStatus.ACCEPTED));
            connections.add(connection(me, declined, ConnectionStatus.DECLINED));
            connections.add(connection(cancelled, me, ConnectionStatus.CANCELLED));
            connections.add(connection(removed, me, ConnectionStatus.REMOVED));
            connectionRepository.saveAllAndFlush(connections);

            String token = jwtService.generateToken(me.getUserId(), me.getEmail());
            var result = mockMvc.perform(get("/api/skill-rooms/recommendations")
                    .header("Authorization", "Bearer " + token).accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk()).andReturn();

            String json = result.getResponse().getContentAsString();
            List<Map<String, Object>> recommendations = JsonPath.read(json, "$");
            assertEquals(5, recommendations.size());
            Map<String, Object> both = candidate(recommendations, bothDirections.getUserId());
            assertEquals(List.of("Java " + suffix, "Python " + suffix), both.get("skillsTheyCanTeach"));
            assertEquals(List.of("Design " + suffix), both.get("skillsTheyWantToLearn"));
            assertEquals("A matching learner", both.get("bio"));
            assertEquals("SkillVia College", both.get("college"));
            assertEquals(List.of("Java " + suffix), candidate(recommendations, declined.getUserId()).get("skillsTheyCanTeach"));
            assertEquals(List.of("Java " + suffix), candidate(recommendations, cancelled.getUserId()).get("skillsTheyCanTeach"));
            assertEquals(List.of("Java " + suffix), candidate(recommendations, removed.getUserId()).get("skillsTheyCanTeach"));
            Map<String, Object> profileless = candidate(recommendations, noProfile.getUserId());
            assertNull(profileless.get("bio"));
            assertNull(profileless.get("profileImageUrl"));
            assertNull(candidateOrNull(recommendations, me.getUserId()));
            assertNull(candidateOrNull(recommendations, inactive.getUserId()));
            assertNull(candidateOrNull(recommendations, pending.getUserId()));
            assertNull(candidateOrNull(recommendations, accepted.getUserId()));
        } finally {
            profileRepository.findByUser_UserId(bothDirections.getUserId())
                .ifPresent(profileRepository::delete);
            userRepository.deleteAll(users);
            skillRepository.deleteAll(skills);
            categoryRepository.delete(category);
        }
    }

    @Test
    void recommendationsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/skill-rooms/recommendations"))
            .andExpect(status().isUnauthorized());
    }

    private Skill skill(SkillCategory category, String name) {
        Skill skill = new Skill();
        skill.setCategory(category);
        skill.setSkillName(name);
        skill.setDescription("Matching test skill");
        return skillRepository.saveAndFlush(skill);
    }

    private User user(String prefix, String suffix, boolean active) {
        User user = new User();
        user.setFullName(prefix);
        user.setEmail(prefix + "." + suffix + "@example.com");
        user.setPasswordHash("test-hash");
        user.setParticipationType("BOTH");
        user.setIsActive(active);
        user.setCreatedAt(OffsetDateTime.now());
        user.setUpdatedAt(OffsetDateTime.now());
        return user;
    }

    private void addSkill(User user, Skill skill, SkillType role) {
        UserSkill userSkill = new UserSkill();
        userSkill.setUser(user);
        userSkill.setSkill(skill);
        userSkill.setSkillType(role);
        userSkill.setProficiencyLevel(ProficiencyLevel.BEGINNER);
        userSkillRepository.saveAndFlush(userSkill);
    }

    private Connection connection(User sender, User receiver, ConnectionStatus status) {
        Connection connection = new Connection();
        connection.setSender(sender);
        connection.setReceiver(receiver);
        connection.setStatus(status);
        connection.setRequestedAt(OffsetDateTime.now());
        if (status == ConnectionStatus.ACCEPTED) {
            connection.setRespondedAt(OffsetDateTime.now());
            connection.setConnectedAt(OffsetDateTime.now());
        }
        return connection;
    }

    private Map<String, Object> candidate(List<Map<String, Object>> candidates, Long userId) {
        return candidates.stream().filter(candidate -> ((Number) candidate.get("userId")).longValue() == userId)
            .findFirst().orElseThrow();
    }

    private Map<String, Object> candidateOrNull(List<Map<String, Object>> candidates, Long userId) {
        return candidates.stream().filter(candidate -> ((Number) candidate.get("userId")).longValue() == userId)
            .findFirst().orElse(null);
    }
}

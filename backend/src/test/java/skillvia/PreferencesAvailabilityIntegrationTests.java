package skillvia;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import skillvia.entity.User;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class PreferencesAvailabilityIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Test
    void preferencesAndAvailabilityRequireJwt() throws Exception {
        mockMvc.perform(get("/api/preferences/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/availability/me")).andExpect(status().isUnauthorized());
    }

    @Test
    @Transactional
    void preferenceUpsertAndAvailabilityCrudAreAuthenticatedAndUserScoped() throws Exception {
        User owner = createUser("preferences-owner");
        User other = createUser("preferences-other");
        String ownerToken = token(owner);
        String otherToken = token(other);

        mockMvc.perform(get("/api/preferences/me").header("Authorization", bearer(ownerToken)))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/availability/me").header("Authorization", bearer(ownerToken)))
            .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/preferences/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.learningMode").value("ONLINE"))
            .andExpect(jsonPath("$.sessionDuration").value(60))
            .andExpect(jsonPath("$.communicationPlatform").value(org.hamcrest.Matchers.nullValue()));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/preferences/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"learningMode\":\"OFFLINE\",\"sessionDuration\":45,\"communicationPlatform\":\"Zoom\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.learningMode").value("OFFLINE"))
            .andExpect(jsonPath("$.sessionDuration").value(45))
            .andExpect(jsonPath("$.communicationPlatform").value("Zoom"));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/preferences/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"sessionDuration\":31}"))
            .andExpect(status().isBadRequest());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/preferences/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"learningMode\":\"HYBRID\"}"))
            .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/preferences/me").header("Authorization", bearer(otherToken)))
            .andExpect(status().isNotFound());

        long firstSlot = createAvailability(ownerToken,
            "{\"availableDay\":\"MONDAY\",\"startTime\":\"09:00:00\",\"endTime\":\"10:00:00\"}");
        long secondSlot = createAvailability(ownerToken,
            "{\"availableDay\":\"MONDAY\",\"startTime\":\"10:00:00\",\"endTime\":\"11:00:00\",\"availabilityStatus\":\"UNAVAILABLE\"}");
        mockMvc.perform(get("/api/availability/me").header("Authorization", bearer(ownerToken)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].availabilityStatus").value("AVAILABLE"))
            .andExpect(jsonPath("$[1].availabilityStatus").value("UNAVAILABLE"));

        mockMvc.perform(post("/api/availability/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"availableDay\":\"MONDAY\",\"startTime\":\"22:00:00\",\"endTime\":\"02:00:00\"}"))
            .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/availability/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"availableDay\":\"FUNDAY\",\"startTime\":\"09:00:00\",\"endTime\":\"10:00:00\"}"))
            .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/availability/me").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"availableDay\":\"MONDAY\",\"startTime\":\"09:00:00\",\"endTime\":\"10:00:00\",\"availabilityStatus\":\"BUSY\"}"))
            .andExpect(status().isBadRequest());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/availability/me/" + firstSlot).header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"availabilityStatus\":\"UNAVAILABLE\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.availableDay").value("MONDAY"))
            .andExpect(jsonPath("$.startTime").value("09:00:00"))
            .andExpect(jsonPath("$.availabilityStatus").value("UNAVAILABLE"));
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/availability/me/" + firstSlot).header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"endTime\":\"08:00:00\"}"))
            .andExpect(status().isBadRequest());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/availability/me/" + firstSlot).header("Authorization", bearer(otherToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"availabilityStatus\":\"UNAVAILABLE\"}"))
            .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/availability/me/" + firstSlot).header("Authorization", bearer(otherToken)))
            .andExpect(status().isNotFound());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/availability/me/999999999").header("Authorization", bearer(ownerToken))
                .contentType(MediaType.APPLICATION_JSON).content("{\"availabilityStatus\":\"AVAILABLE\"}"))
            .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/availability/me/" + firstSlot).header("Authorization", bearer(ownerToken)))
            .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/availability/me").header("Authorization", bearer(ownerToken)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].availabilityId").value(secondSlot));
        mockMvc.perform(delete("/api/availability/me/" + secondSlot).header("Authorization", bearer(ownerToken)))
            .andExpect(status().isNoContent());
    }

    private long createAvailability(String token, String json) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/availability/me").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(json))
            .andExpect(status().isCreated()).andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.availabilityId");
        return id.longValue();
    }

    private User createUser(String prefix) {
        String suffix = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName("Preferences test " + prefix);
        user.setEmail(prefix + "." + suffix + "@example.com");
        user.setPasswordHash("test-hash");
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        user.setCreatedAt(OffsetDateTime.now());
        user.setUpdatedAt(OffsetDateTime.now());
        return userRepository.saveAndFlush(user);
    }

    private String token(User user) {
        return jwtService.generateToken(user.getUserId(), user.getEmail());
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}

package skillvia;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.springframework.transaction.annotation.Transactional;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.Profile;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ProfileRepository;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;

@SpringBootTest
@AutoConfigureMockMvc
class PeerProfileIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ConnectionRepository connectionRepository;
    @Autowired private ProfileRepository profileRepository;
    @Autowired private JwtService jwtService;

    @Test
    @Transactional
    void profileRequiresAuthenticationAndAcceptedConnectionAndExcludesAccountSecrets() throws Exception {
        String suffix = UUID.randomUUID().toString();
        User viewer = user("viewer", suffix);
        User peer = user("peer", suffix);
        viewer = userRepository.saveAndFlush(viewer);
        peer = userRepository.saveAndFlush(peer);

        Profile profile = new Profile();
        profile.setUser(peer);
        profile.setBio("Public profile bio");
        profileRepository.saveAndFlush(profile);

        Connection connection = new Connection();
        connection.setSender(viewer);
        connection.setReceiver(peer);
        connection.setStatus(ConnectionStatus.PENDING);
        connection.setRequestedAt(OffsetDateTime.now());
        connectionRepository.saveAndFlush(connection);

        long peerId = peer.getUserId();
        String token = jwtService.generateToken(viewer.getUserId(), viewer.getEmail());
        mockMvc.perform(get("/api/profiles/peers/{userId}", peerId))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/profiles/peers/{userId}", peerId)
                .header("Authorization", "Bearer " + token)
                .accept(MediaType.APPLICATION_JSON))
            .andExpect(status().isNotFound());

        connection.setStatus(ConnectionStatus.ACCEPTED);
        connection.setRespondedAt(OffsetDateTime.now());
        connection.setConnectedAt(OffsetDateTime.now());
        connectionRepository.saveAndFlush(connection);

        mockMvc.perform(get("/api/profiles/peers/{userId}", peerId)
                .header("Authorization", "Bearer " + token)
                .accept(MediaType.APPLICATION_JSON))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value(peer.getFullName()))
            .andExpect(jsonPath("$.bio").value("Public profile bio"))
            .andExpect(jsonPath("$.email").doesNotExist())
            .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    private User user(String role, String suffix) {
        User user = new User();
        user.setFullName("Peer profile " + role);
        user.setEmail(role + "." + suffix + "@example.com");
        user.setPasswordHash("never-return-this");
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        user.setCreatedAt(OffsetDateTime.now());
        user.setUpdatedAt(OffsetDateTime.now());
        return user;
    }
}

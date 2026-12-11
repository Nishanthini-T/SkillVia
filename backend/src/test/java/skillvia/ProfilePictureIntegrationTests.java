package skillvia;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.time.OffsetDateTime;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;

@SpringBootTest(properties = "jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class ProfilePictureIntegrationTests {
    private static final String PHOTO_PATH = "/api/profiles/me/photo";
    private static final byte[] JPEG = {(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a, 0x00};
    private static final byte[] WEBP = {'R', 'I', 'F', 'F', 0x00, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P',
        'V', 'P', '8', ' '};

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ConnectionRepository connectionRepository;
    @Autowired private JwtService jwtService;

    @Test
    @Transactional
    void uploadsSupportedTypesPersistsAcrossProfileReadsAndCanBeRemovedByOwner() throws Exception {
        User owner = createUser("photo-owner");
        User other = createUser("photo-other");
        String ownerToken = tokenFor(owner);
        String otherToken = tokenFor(other);

        upload(ownerToken, "portrait.jpg", "image/jpeg", JPEG, "image/jpeg");
        upload(ownerToken, "portrait.jpeg", "image/jpeg", JPEG, "image/jpeg");
        upload(ownerToken, "portrait.png", "image/png", PNG, "image/png");
        upload(ownerToken, "portrait.webp", "image/webp", WEBP, "image/webp");

        mockMvc.perform(put("/api/profiles/me").header("Authorization", "Bearer " + ownerToken)
                .contentType("application/json").content("{\"bio\":\"Still here\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(org.hamcrest.Matchers.startsWith("data:image/webp;base64,")));

        mockMvc.perform(get("/api/profiles/me").header("Authorization", "Bearer " + tokenFor(owner)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(org.hamcrest.Matchers.startsWith("data:image/webp;base64,")));

        mockMvc.perform(delete(PHOTO_PATH).header("Authorization", "Bearer " + otherToken))
            .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/profiles/me").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(org.hamcrest.Matchers.startsWith("data:image/webp;base64,")));

        mockMvc.perform(delete(PHOTO_PATH).header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/profiles/me").header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void rejectsUnsupportedAndOversizedUploadsAndRequiresAuthentication() throws Exception {
        String token = tokenFor(createUser("photo-validation"));
        mockMvc.perform(multipart(PHOTO_PATH)
                .file(new MockMultipartFile("file", "not-image.gif", "image/gif", new byte[] {1, 2, 3}))
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("JPG")));

        byte[] oversized = new byte[5 * 1024 * 1024 + 1];
        System.arraycopy(PNG, 0, oversized, 0, PNG.length);
        mockMvc.perform(multipart(PHOTO_PATH)
                .file(new MockMultipartFile("file", "large.png", "image/png", oversized))
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isPayloadTooLarge());

        mockMvc.perform(multipart(PHOTO_PATH)
                .file(new MockMultipartFile("file", "portrait.png", "image/png", PNG)))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void connectedProfilesConnectionsAndChatsReceiveThePersistedAvatar() throws Exception {
        User owner = createUser("photo-visible-owner");
        User viewer = createUser("photo-visible-viewer");
        String ownerToken = tokenFor(owner);
        String viewerToken = tokenFor(viewer);
        upload(ownerToken, "portrait.png", "image/png", PNG, "image/png");

        Connection connection = new Connection();
        connection.setSender(owner);
        connection.setReceiver(viewer);
        connection.setStatus(ConnectionStatus.ACCEPTED);
        connection.setRequestedAt(OffsetDateTime.now());
        connection.setRespondedAt(OffsetDateTime.now());
        connection.setConnectedAt(OffsetDateTime.now());
        connectionRepository.saveAndFlush(connection);

        String photo = "data:image/png;base64,";
        mockMvc.perform(get("/api/profiles/peers/" + owner.getUserId())
                .header("Authorization", "Bearer " + viewerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(org.hamcrest.Matchers.startsWith(photo)));

        mockMvc.perform(get("/api/connections").header("Authorization", "Bearer " + viewerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].sender.profileImageUrl").value(org.hamcrest.Matchers.startsWith(photo)));

        var opened = mockMvc.perform(post("/api/conversations")
                .header("Authorization", "Bearer " + viewerToken)
                .contentType("application/json")
                .content("{\"otherUserId\":" + owner.getUserId() + "}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.otherParticipant.profileImageUrl")
                .value(org.hamcrest.Matchers.startsWith(photo)))
            .andReturn();
        long conversationId = ((Number) com.jayway.jsonpath.JsonPath.read(
            opened.getResponse().getContentAsString(), "$.conversationId")).longValue();
        mockMvc.perform(post("/api/conversations/" + conversationId + "/messages")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType("application/json").content("{\"messageText\":\"hello\"}"))
            .andExpect(status().isCreated());
        mockMvc.perform(get("/api/conversations/" + conversationId + "/messages")
                .header("Authorization", "Bearer " + viewerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].sender.profileImageUrl")
                .value(org.hamcrest.Matchers.startsWith(photo)));
    }

    private void upload(String token, String filename, String contentType, byte[] bytes, String expectedMime)
            throws Exception {
        mockMvc.perform(multipart(PHOTO_PATH)
                .file(new MockMultipartFile("file", filename, contentType, bytes))
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.profileImageUrl").value(
                org.hamcrest.Matchers.startsWith("data:" + expectedMime + ";base64,")));
    }

    private User createUser(String suffix) {
        User user = new User();
        String userCode = "PHT" + suffix.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        user.setUserCode(userCode.substring(0, Math.min(userCode.length(), 20)));
        user.setFullName("Profile Photo " + suffix);
        user.setEmail(suffix + "@example.com");
        user.setPasswordHash("test-hash");
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        return userRepository.saveAndFlush(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user.getUserId(), user.getEmail());
    }
}

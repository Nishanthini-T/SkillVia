package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ProfileLinkRequest;
import skillvia.dto.ProfileUpsertRequest;
import skillvia.entity.Profile;
import skillvia.entity.ProfileLink;
import skillvia.entity.ProfileLinkType;
import skillvia.entity.User;
import skillvia.repository.ProfileLinkRepository;
import skillvia.repository.ProfileRepository;
import skillvia.service.CurrentUserService;
import skillvia.service.ProfileService;

class ProfileServiceTests {
    private ProfileRepository profiles;
    private ProfileLinkRepository links;
    private CurrentUserService currentUserService;
    private ProfileService service;
    private User currentUser;

    @BeforeEach
    void setUp() {
        profiles = mock(ProfileRepository.class);
        links = mock(ProfileLinkRepository.class);
        currentUserService = mock(CurrentUserService.class);
        currentUser = new User();
        currentUser.setUserId(55L);
        currentUser.setEmail("current@example.com");
        when(currentUserService.getCurrentUser()).thenReturn(currentUser);
        service = new ProfileService(profiles, links, currentUserService);
    }

    @Test
    void retrievesOnlyTheAuthenticatedUsersProfileAndReturnsNotFoundWhenMissing() {
        Profile profile = profile(12L);
        when(profiles.findByUser_UserId(55L)).thenReturn(Optional.of(profile));
        assertEquals(12L, service.getMyProfile().profileId());
        verify(profiles).findByUser_UserId(55L);

        when(profiles.findByUser_UserId(55L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class, service::getMyProfile)
            .getStatusCode().value());
    }

    @Test
    void createsThenUpdatesProfileForAuthenticatedUser() {
        when(profiles.findByUser_UserId(55L)).thenReturn(Optional.empty());
        when(profiles.save(any(Profile.class))).thenAnswer(invocation -> {
            Profile saved = invocation.getArgument(0);
            saved.setProfileId(12L);
            return saved;
        });
        ProfileUpsertRequest first = profileRequest("First bio", "Example College");
        var created = service.upsertMyProfile(first);
        assertEquals("First bio", created.bio());
        assertEquals(55L, created.userId());
        var captor = org.mockito.ArgumentCaptor.forClass(Profile.class);
        verify(profiles).save(captor.capture());
        assertEquals(55L, captor.getValue().getUser().getUserId());

        Profile existing = profile(12L);
        when(profiles.findByUser_UserId(55L)).thenReturn(Optional.of(existing));
        var updated = service.upsertMyProfile(profileRequest("Updated bio", "Example College"));
        assertEquals("Updated bio", updated.bio());
        assertEquals("Example College", updated.college());
        assertNotNull(updated.updatedAt());
    }

    @Test
    void addsUpdatesAndDeletesLinksForAuthenticatedUser() {
        ProfileLinkRequest addRequest = new ProfileLinkRequest(ProfileLinkType.GITHUB, "https://github.com/current");
        when(links.existsByUser_UserIdAndLinkType(55L, ProfileLinkType.GITHUB)).thenReturn(false);
        when(links.save(any(ProfileLink.class))).thenAnswer(invocation -> {
            ProfileLink saved = invocation.getArgument(0);
            saved.setLinkId(81L);
            return saved;
        });
        var added = service.addMyLink(addRequest);
        assertEquals(81L, added.linkId());
        assertEquals("https://github.com/current", added.url());
        var addCaptor = org.mockito.ArgumentCaptor.forClass(ProfileLink.class);
        verify(links).save(addCaptor.capture());
        assertEquals(55L, addCaptor.getValue().getUser().getUserId());

        ProfileLink existing = link(81L, ProfileLinkType.GITHUB);
        when(links.findByLinkIdAndUser_UserId(81L, 55L)).thenReturn(Optional.of(existing));
        when(links.existsByUser_UserIdAndLinkTypeAndLinkIdNot(55L, ProfileLinkType.LINKEDIN, 81L))
            .thenReturn(false);
        var updated = service.updateMyLink(81L,
            new ProfileLinkRequest(ProfileLinkType.LINKEDIN, "https://linkedin.com/in/current"));
        assertEquals(ProfileLinkType.LINKEDIN, updated.linkType());
        assertEquals("https://linkedin.com/in/current", updated.url());

        service.deleteMyLink(81L);
        verify(links).delete(existing);
    }

    @Test
    void listsOnlyAuthenticatedUsersLinks() {
        when(links.findAllByUser_UserIdOrderByLinkTypeAsc(55L)).thenReturn(List.of(link(81L, ProfileLinkType.GITHUB)));
        assertEquals(1, service.getMyLinks().size());
        verify(links).findAllByUser_UserIdOrderByLinkTypeAsc(55L);
    }

    @Test
    void linkOwnedByAnotherUserCannotBeUpdatedOrDeleted() {
        when(links.findByLinkIdAndUser_UserId(91L, 55L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.updateMyLink(91L, new ProfileLinkRequest(ProfileLinkType.PORTFOLIO,
                "https://example.com"))).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.deleteMyLink(91L)).getStatusCode().value());
        verify(links, never()).save(any());
        verify(links, never()).delete(any(ProfileLink.class));
    }

    @Test
    void duplicateLinkTypeReturnsConflict() {
        when(links.existsByUser_UserIdAndLinkType(55L, ProfileLinkType.GITHUB)).thenReturn(true);
        assertEquals(409, assertThrows(ResponseStatusException.class,
            () -> service.addMyLink(new ProfileLinkRequest(ProfileLinkType.GITHUB, "https://github.com/current")))
            .getStatusCode().value());
        verify(links, never()).save(any());
    }

    private Profile profile(Long id) {
        Profile profile = new Profile();
        profile.setProfileId(id);
        profile.setUser(currentUser);
        profile.setBio("Existing bio");
        profile.setCreatedAt(java.time.OffsetDateTime.now());
        return profile;
    }

    private ProfileLink link(Long id, ProfileLinkType type) {
        ProfileLink link = new ProfileLink();
        link.setLinkId(id);
        link.setUser(currentUser);
        link.setLinkType(type);
        link.setUrl("https://example.com");
        return link;
    }

    private ProfileUpsertRequest profileRequest(String bio, String college) {
        return new ProfileUpsertRequest(bio, college, "Computer Science", "Year 2", "Somewhere",
            "Java, design", "Build projects", "Hands-on", "https://example.com/avatar.png");
    }
}

package skillvia.service;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;
import skillvia.dto.ProfileLinkRequest;
import skillvia.dto.ProfileLinkResponse;
import skillvia.dto.ProfileResponse;
import skillvia.dto.ProfileUpsertRequest;
import skillvia.entity.Profile;
import skillvia.entity.ProfileLink;
import skillvia.repository.ProfileLinkRepository;
import skillvia.repository.ProfileRepository;

@Service
public class ProfileService {
    private static final long MAX_PROFILE_PHOTO_BYTES = 5L * 1024 * 1024;
    private final ProfileRepository profileRepository;
    private final ProfileLinkRepository profileLinkRepository;
    private final CurrentUserService currentUserService;

    public ProfileService(ProfileRepository profileRepository,
                          ProfileLinkRepository profileLinkRepository,
                          CurrentUserService currentUserService) {
        this.profileRepository = profileRepository;
        this.profileLinkRepository = profileLinkRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getMyProfile() {
        var user = currentUserService.getCurrentUser();
        Profile profile = profileRepository.findByUser_UserId(user.getUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
        return ProfileResponse.from(profile, user.getUserId());
    }

    @Transactional
    public ProfileResponse upsertMyProfile(ProfileUpsertRequest request) {
        var user = currentUserService.getCurrentUser();
        OffsetDateTime now = OffsetDateTime.now();
        Profile profile = profileRepository.findByUser_UserId(user.getUserId()).orElseGet(() -> {
            Profile created = new Profile();
            created.setUser(user);
            created.setCreatedAt(now);
            return created;
        });
        profile.setBio(request.bio());
        profile.setCollege(request.college());
        profile.setDepartment(request.department());
        profile.setYear(request.year());
        profile.setLocation(request.location());
        profile.setInterests(request.interests());
        profile.setLearningGoals(request.learningGoals());
        profile.setPreferredLearningStyle(request.preferredLearningStyle());
        if (request.profileImageUrl() != null || profile.getProfileImageUrl() == null
                || !profile.getProfileImageUrl().startsWith("data:image/")) {
            profile.setProfileImageUrl(blankToNull(request.profileImageUrl()));
        }
        profile.setUpdatedAt(now);
        Profile saved = profileRepository.save(profile);
        return ProfileResponse.from(saved, user.getUserId());
    }

    @Transactional
    public ProfileResponse uploadMyPhoto(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an image to upload.");
        }
        if (file.getSize() > MAX_PROFILE_PHOTO_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Image must be 5 MB or smaller.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The image could not be read. Please try again.");
        }
        String mimeType = detectImageMimeType(bytes);
        if (mimeType == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Use a valid JPG, JPEG, PNG, or WebP image.");
        }

        var user = currentUserService.getCurrentUser();
        OffsetDateTime now = OffsetDateTime.now();
        Profile profile = profileRepository.findByUser_UserId(user.getUserId()).orElseGet(() -> {
            Profile created = new Profile();
            created.setUser(user);
            created.setCreatedAt(now);
            return created;
        });
        profile.setProfileImageUrl("data:" + mimeType + ";base64," + Base64.getEncoder().encodeToString(bytes));
        profile.setUpdatedAt(now);
        Profile saved = profileRepository.save(profile);
        return ProfileResponse.from(saved, user.getUserId());
    }

    @Transactional
    public void removeMyPhoto() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        profileRepository.findByUser_UserId(userId).ifPresent(profile -> {
            profile.setProfileImageUrl(null);
            profile.setUpdatedAt(OffsetDateTime.now());
            profileRepository.save(profile);
        });
    }

    private String detectImageMimeType(byte[] bytes) {
        if (bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8
                && (bytes[2] & 0xff) == 0xff) {
            return "image/jpeg";
        }
        if (bytes.length >= 8 && (bytes[0] & 0xff) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N'
                && bytes[3] == 'G' && bytes[4] == 0x0d && bytes[5] == 0x0a
                && bytes[6] == 0x1a && bytes[7] == 0x0a) {
            return "image/png";
        }
        if (bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F'
                && bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E'
                && bytes[10] == 'B' && bytes[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    @Transactional(readOnly = true)
    public List<ProfileLinkResponse> getMyLinks() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return profileLinkRepository.findAllByUser_UserIdOrderByLinkTypeAsc(userId).stream()
            .map(ProfileLinkResponse::from).toList();
    }

    @Transactional
    public ProfileLinkResponse addMyLink(ProfileLinkRequest request) {
        var user = currentUserService.getCurrentUser();
        if (profileLinkRepository.existsByUser_UserIdAndLinkType(user.getUserId(), request.linkType())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A link of this type already exists");
        }
        ProfileLink link = new ProfileLink();
        link.setUser(user);
        link.setLinkType(request.linkType());
        link.setUrl(request.url());
        link.setCreatedAt(OffsetDateTime.now());
        return ProfileLinkResponse.from(profileLinkRepository.save(link));
    }

    @Transactional
    public ProfileLinkResponse updateMyLink(Long linkId, ProfileLinkRequest request) {
        var user = currentUserService.getCurrentUser();
        ProfileLink link = findOwnedLink(linkId, user.getUserId());
        if (profileLinkRepository.existsByUser_UserIdAndLinkTypeAndLinkIdNot(
                user.getUserId(), request.linkType(), linkId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A link of this type already exists");
        }
        link.setLinkType(request.linkType());
        link.setUrl(request.url());
        return ProfileLinkResponse.from(profileLinkRepository.save(link));
    }

    @Transactional
    public void deleteMyLink(Long linkId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        profileLinkRepository.delete(findOwnedLink(linkId, userId));
    }

    private ProfileLink findOwnedLink(Long linkId, Long userId) {
        return profileLinkRepository.findByLinkIdAndUser_UserId(linkId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile link not found"));
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}

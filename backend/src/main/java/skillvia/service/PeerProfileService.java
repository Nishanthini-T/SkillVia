package skillvia.service;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.PeerPreferencesResponse;
import skillvia.dto.PeerProfileResponse;
import skillvia.dto.PeerSkillResponse;
import skillvia.dto.PublicProfileLinkResponse;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.SkillType;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ProfileLinkRepository;
import skillvia.repository.ProfileRepository;
import skillvia.repository.UserPreferenceRepository;
import skillvia.repository.UserRepository;
import skillvia.repository.UserSkillRepository;

@Service
public class PeerProfileService {
    private final CurrentUserService currentUserService;
    private final ConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final UserSkillRepository userSkillRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ProfileLinkRepository profileLinkRepository;

    public PeerProfileService(CurrentUserService currentUserService, ConnectionRepository connectionRepository,
                              UserRepository userRepository, ProfileRepository profileRepository,
                              UserSkillRepository userSkillRepository, UserPreferenceRepository preferenceRepository,
                              ProfileLinkRepository profileLinkRepository) {
        this.currentUserService = currentUserService;
        this.connectionRepository = connectionRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.userSkillRepository = userSkillRepository;
        this.preferenceRepository = preferenceRepository;
        this.profileLinkRepository = profileLinkRepository;
    }

    @Transactional(readOnly = true)
    public PeerProfileResponse getPeerProfile(Long peerUserId) {
        var currentUser = currentUserService.getCurrentUser();
        if (currentUser.getUserId().equals(peerUserId)
                || connectionRepository.findPairByStatus(currentUser.getUserId(), peerUserId,
                    ConnectionStatus.ACCEPTED).isEmpty()) {
            throw notFound();
        }

        var peer = userRepository.findById(peerUserId)
            .filter(user -> Boolean.TRUE.equals(user.getIsActive()))
            .orElseThrow(PeerProfileService::notFound);
        var profile = profileRepository.findByUser_UserId(peerUserId).orElse(null);
        var preferences = preferenceRepository.findByUser_UserId(peerUserId)
            .map(PeerPreferencesResponse::from).orElse(null);
        var userSkills = userSkillRepository.findAllByUser_UserIdOrderByCreatedAtAsc(peerUserId);
        List<PeerSkillResponse> teachingSkills = userSkills.stream()
            .filter(skill -> skill.getSkillType() == SkillType.TEACH)
            .map(PeerSkillResponse::from).toList();
        List<PeerSkillResponse> learningSkills = userSkills.stream()
            .filter(skill -> skill.getSkillType() == SkillType.LEARN)
            .map(PeerSkillResponse::from).toList();
        List<PublicProfileLinkResponse> publicLinks = profileLinkRepository
            .findAllByUser_UserIdOrderByLinkTypeAsc(peerUserId).stream()
            .map(PublicProfileLinkResponse::from).toList();

        return new PeerProfileResponse(peer.getUserId(), peer.getUserCode(), peer.getFullName(),
            peer.getParticipationType(), profile == null ? null : profile.getBio(),
            profile == null ? null : profile.getCollege(), profile == null ? null : profile.getDepartment(),
            profile == null ? null : profile.getYear(), profile == null ? null : profile.getLocation(),
            profile == null ? null : profile.getInterests(), profile == null ? null : profile.getLearningGoals(),
            profile == null ? null : profile.getPreferredLearningStyle(),
            profile == null ? null : profile.getProfileImageUrl(), teachingSkills, learningSkills,
            preferences, publicLinks);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Connected profile not found");
    }
}

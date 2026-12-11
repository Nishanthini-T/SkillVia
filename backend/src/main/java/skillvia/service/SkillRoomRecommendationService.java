package skillvia.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import skillvia.dto.SkillRoomMatchProjection;
import skillvia.dto.SkillRoomRecommendationResponse;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.SkillType;
import skillvia.repository.SkillRoomRecommendationRepository;

@Service
public class SkillRoomRecommendationService {
    private static final List<ConnectionStatus> EXCLUDED_STATUSES =
        List.of(ConnectionStatus.PENDING, ConnectionStatus.ACCEPTED);

    private final SkillRoomRecommendationRepository recommendationRepository;
    private final CurrentUserService currentUserService;

    public SkillRoomRecommendationService(SkillRoomRecommendationRepository recommendationRepository,
                                          CurrentUserService currentUserService) {
        this.recommendationRepository = recommendationRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public List<SkillRoomRecommendationResponse> getRecommendations() {
        Long requesterId = currentUserService.getCurrentUser().getUserId();
        Map<Long, CandidateMatches> candidates = new LinkedHashMap<>();
        // What I want to learn matches what the candidate teaches.
        collect(recommendationRepository.findMatches(requesterId, SkillType.LEARN, SkillType.TEACH,
            EXCLUDED_STATUSES), candidates, true);
        // What I teach matches what the candidate wants to learn.
        collect(recommendationRepository.findMatches(requesterId, SkillType.TEACH, SkillType.LEARN,
            EXCLUDED_STATUSES), candidates, false);
        return candidates.values().stream().map(CandidateMatches::toResponse).toList();
    }

    private void collect(List<SkillRoomMatchProjection> rows, Map<Long, CandidateMatches> candidates,
                         boolean candidateCanTeach) {
        for (SkillRoomMatchProjection row : rows) {
            CandidateMatches matches = candidates.computeIfAbsent(row.getUserId(), ignored -> new CandidateMatches(row));
            if (candidateCanTeach) {
                matches.skillsTheyCanTeach.add(row.getSkillName());
            } else {
                matches.skillsTheyWantToLearn.add(row.getSkillName());
            }
        }
    }

    private static final class CandidateMatches {
        private final SkillRoomMatchProjection profile;
        private final LinkedHashSet<String> skillsTheyCanTeach = new LinkedHashSet<>();
        private final LinkedHashSet<String> skillsTheyWantToLearn = new LinkedHashSet<>();

        private CandidateMatches(SkillRoomMatchProjection profile) {
            this.profile = profile;
        }

        private SkillRoomRecommendationResponse toResponse() {
            return new SkillRoomRecommendationResponse(profile.getUserId(), profile.getUserCode(),
                profile.getFullName(), profile.getParticipationType(), profile.getProfileImageUrl(),
                profile.getBio(), profile.getCollege(), profile.getDepartment(), profile.getStudyYear(),
                profile.getLocation(), profile.getInterests(), profile.getLearningGoals(),
                profile.getPreferredLearningStyle(), new ArrayList<>(skillsTheyCanTeach),
                new ArrayList<>(skillsTheyWantToLearn));
        }
    }
}

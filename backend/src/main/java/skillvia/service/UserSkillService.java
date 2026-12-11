package skillvia.service;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.UserSkillCreateRequest;
import skillvia.dto.UserSkillResponse;
import skillvia.dto.UserSkillUpdateRequest;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.SkillType;
import skillvia.entity.UserSkill;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserSkillRepository;
import skillvia.repository.UserRepository;

@Service
public class UserSkillService {
    private static final int MAX_LEARN_SKILLS = 3;

    private final UserSkillRepository userSkillRepository;
    private final SkillRepository skillRepository;
    private final CurrentUserService currentUserService;
    private final UserRepository userRepository;

    public UserSkillService(UserSkillRepository userSkillRepository, SkillRepository skillRepository,
                            CurrentUserService currentUserService, UserRepository userRepository) {
        this.userSkillRepository = userSkillRepository;
        this.skillRepository = skillRepository;
        this.currentUserService = currentUserService;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<UserSkillResponse> getMySkills() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return userSkillRepository.findAllByUser_UserIdOrderByCreatedAtAsc(userId).stream()
            .map(UserSkillResponse::from).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public UserSkillResponse addSkill(UserSkillCreateRequest request) {
        var user = currentUserService.getCurrentUser();
        if (request.skillType() == SkillType.LEARN) {
            user = userRepository.findByUserIdForUpdate(user.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated user not found"));
        }
        validateParticipation(user.getParticipationType(), request.skillType());
        if (request.skillType() == SkillType.TEACH && request.progressPercentage() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Progress can only be set for learning skills");
        }

        var skill = skillRepository.findById(request.skillId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found"));

        if (userSkillRepository.existsByUser_UserIdAndSkill_SkillIdAndSkillType(
                user.getUserId(), skill.getSkillId(), request.skillType())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This skill is already selected for that role");
        }
        if (request.skillType() == SkillType.LEARN
                && userSkillRepository.countByUser_UserIdAndSkillType(user.getUserId(), SkillType.LEARN)
                    >= MAX_LEARN_SKILLS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A user can select at most 3 learning skills");
        }

        UserSkill userSkill = new UserSkill();
        userSkill.setUser(user);
        userSkill.setSkill(skill);
        userSkill.setSkillType(request.skillType());
        userSkill.setProficiencyLevel(request.proficiencyLevel());
        userSkill.setDescription(request.description());
        userSkill.setProgressPercentage(request.progressPercentage());
        userSkill.setCreatedAt(OffsetDateTime.now());
        return UserSkillResponse.from(userSkillRepository.save(userSkill));
    }

    @Transactional
    public UserSkillResponse updateSkill(Long userSkillId, UserSkillUpdateRequest request) {
        var user = currentUserService.getCurrentUser();
        UserSkill userSkill = findOwnedSkill(userSkillId, user.getUserId());
        validateParticipation(user.getParticipationType(), userSkill.getSkillType());

        if (request.progressPercentage() != null && userSkill.getSkillType() != SkillType.LEARN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Progress can only be updated for learning skills");
        }
        if (request.proficiencyLevel() != null) {
            userSkill.setProficiencyLevel(request.proficiencyLevel());
        }
        if (request.description() != null) {
            userSkill.setDescription(request.description());
        }
        if (request.progressPercentage() != null) {
            userSkill.setProgressPercentage(request.progressPercentage());
        }
        return UserSkillResponse.from(userSkillRepository.save(userSkill));
    }

    @Transactional
    public void removeSkill(Long userSkillId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        userSkillRepository.delete(findOwnedSkill(userSkillId, userId));
    }

    private UserSkill findOwnedSkill(Long userSkillId, Long userId) {
        return userSkillRepository.findByUserSkillIdAndUser_UserId(userSkillId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected skill not found"));
    }

    private void validateParticipation(String participationType, SkillType skillType) {
        boolean allowed = switch (participationType == null ? "" : participationType) {
            case "BOTH" -> true;
            case "LEARN" -> skillType == SkillType.LEARN;
            case "TEACH" -> skillType == SkillType.TEACH;
            default -> false;
        };
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Your participation type does not allow " + skillType + " skills");
        }
    }
}

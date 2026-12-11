package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.UserSkillCreateRequest;
import skillvia.dto.UserSkillUpdateRequest;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.entity.SkillType;
import skillvia.entity.User;
import skillvia.entity.UserSkill;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserRepository;
import skillvia.repository.UserSkillRepository;
import skillvia.service.UserSkillService;
import skillvia.service.CurrentUserService;

class UserSkillServiceTests {
    private UserSkillRepository userSkills;
    private SkillRepository skills;
    private CurrentUserService currentUserService;
    private UserRepository users;
    private UserSkillService service;
    private User user;
    private Skill skill;

    @BeforeEach
    void setUp() {
        userSkills = mock(UserSkillRepository.class);
        skills = mock(SkillRepository.class);
        currentUserService = mock(CurrentUserService.class);
        users = mock(UserRepository.class);
        user = new User();
        user.setUserId(7L);
        user.setParticipationType("BOTH");
        when(currentUserService.getCurrentUser()).thenReturn(user);
        when(users.findByUserIdForUpdate(7L)).thenReturn(Optional.of(user));
        skill = new Skill();
        skill.setSkillId(12L);
        skill.setSkillName("Java");
        SkillCategory category = new SkillCategory();
        category.setCategoryId(2L);
        category.setCategoryName("Programming");
        skill.setCategory(category);
        when(skills.findById(12L)).thenReturn(Optional.of(skill));
        service = new UserSkillService(userSkills, skills, currentUserService, users);
    }

    @Test
    void addsLearningAndTeachingSkillsForBothParticipation() {
        when(userSkills.existsByUser_UserIdAndSkill_SkillIdAndSkillType(7L, 12L, SkillType.LEARN)).thenReturn(false);
        when(userSkills.countByUser_UserIdAndSkillType(7L, SkillType.LEARN)).thenReturn(0L);
        when(userSkills.existsByUser_UserIdAndSkill_SkillIdAndSkillType(7L, 12L, SkillType.TEACH)).thenReturn(false);
        when(userSkills.save(any(UserSkill.class))).thenAnswer(invocation -> {
            UserSkill saved = invocation.getArgument(0);
            saved.setUserSkillId(55L);
            return saved;
        });

        var learning = service.addSkill(createRequest(SkillType.LEARN, 20));
        var teaching = service.addSkill(createRequest(SkillType.TEACH, null));
        assertEquals(SkillType.LEARN, learning.skillType());
        assertEquals(SkillType.TEACH, teaching.skillType());
        assertEquals(20, learning.progressPercentage());
        verify(users).findByUserIdForUpdate(7L);
    }

    @Test
    void rejectsFourthLearningSkillAndDuplicateSelections() {
        when(userSkills.existsByUser_UserIdAndSkill_SkillIdAndSkillType(7L, 12L, SkillType.LEARN)).thenReturn(false);
        when(userSkills.countByUser_UserIdAndSkillType(7L, SkillType.LEARN)).thenReturn(3L);
        var maxException = assertThrows(ResponseStatusException.class,
            () -> service.addSkill(createRequest(SkillType.LEARN, null)));
        assertEquals(400, maxException.getStatusCode().value());

        when(userSkills.existsByUser_UserIdAndSkill_SkillIdAndSkillType(7L, 12L, SkillType.TEACH)).thenReturn(true);
        var duplicateException = assertThrows(ResponseStatusException.class,
            () -> service.addSkill(createRequest(SkillType.TEACH, null)));
        assertEquals(409, duplicateException.getStatusCode().value());
        verify(userSkills, never()).save(any());
    }

    @Test
    void enforcesParticipationTypeAndRejectsProgressForTeachingSkills() {
        user.setParticipationType("LEARN");
        assertEquals(403, assertThrows(ResponseStatusException.class,
            () -> service.addSkill(createRequest(SkillType.TEACH, null))).getStatusCode().value());

        user.setParticipationType("TEACH");
        when(userSkills.existsByUser_UserIdAndSkill_SkillIdAndSkillType(7L, 12L, SkillType.TEACH)).thenReturn(false);
        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.addSkill(createRequest(SkillType.TEACH, 10))).getStatusCode().value());
    }

    @Test
    void updatesProgressAndProficiencyAndRemovesOnlyOwnedSkills() {
        UserSkill saved = selectedSkill(44L, SkillType.LEARN);
        when(userSkills.findByUserSkillIdAndUser_UserId(44L, 7L)).thenReturn(Optional.of(saved));
        when(userSkills.save(any(UserSkill.class))).thenAnswer(invocation -> invocation.getArgument(0));
        var updated = service.updateSkill(44L,
            new UserSkillUpdateRequest(ProficiencyLevel.ADVANCED, "Learning", 75));
        assertEquals(ProficiencyLevel.ADVANCED, updated.proficiencyLevel());
        assertEquals(75, updated.progressPercentage());

        service.removeSkill(44L);
        verify(userSkills).delete(saved);
    }

    @Test
    void refusesToModifyAnotherUsersSkill() {
        when(userSkills.findByUserSkillIdAndUser_UserId(99L, 7L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.updateSkill(99L, new UserSkillUpdateRequest(ProficiencyLevel.ADVANCED, null, null)))
            .getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.removeSkill(99L)).getStatusCode().value());
        verify(userSkills, never()).save(any());
        verify(userSkills, never()).delete(any(UserSkill.class));
    }

    @Test
    void listsCurrentUsersSkillsOnly() {
        when(userSkills.findAllByUser_UserIdOrderByCreatedAtAsc(7L)).thenReturn(List.of(selectedSkill(44L, SkillType.LEARN)));
        assertEquals(1, service.getMySkills().size());
        verify(userSkills).findAllByUser_UserIdOrderByCreatedAtAsc(7L);
    }

    private UserSkillCreateRequest createRequest(SkillType type, Integer progress) {
        return new UserSkillCreateRequest(12L, type, ProficiencyLevel.BEGINNER, "Description", progress);
    }

    private UserSkill selectedSkill(Long id, SkillType type) {
        UserSkill selected = new UserSkill();
        selected.setUserSkillId(id);
        selected.setUser(user);
        selected.setSkill(skill);
        selected.setSkillType(type);
        selected.setProficiencyLevel(ProficiencyLevel.BEGINNER);
        return selected;
    }
}

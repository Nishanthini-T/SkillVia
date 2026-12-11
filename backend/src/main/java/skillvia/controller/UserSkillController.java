package skillvia.controller;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.UserSkillCreateRequest;
import skillvia.dto.UserSkillResponse;
import skillvia.dto.UserSkillUpdateRequest;
import skillvia.service.UserSkillService;

@RestController
@RequestMapping("/api/user-skills/me")
public class UserSkillController {
    private final UserSkillService userSkillService;

    public UserSkillController(UserSkillService userSkillService) {
        this.userSkillService = userSkillService;
    }

    @GetMapping
    public List<UserSkillResponse> getMySkills() {
        return userSkillService.getMySkills();
    }

    @PostMapping
    public ResponseEntity<UserSkillResponse> addSkill(@Valid @RequestBody UserSkillCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userSkillService.addSkill(request));
    }

    @PutMapping("/{userSkillId}")
    public UserSkillResponse updateSkill(@PathVariable @Positive Long userSkillId,
                                         @Valid @RequestBody UserSkillUpdateRequest request) {
        return userSkillService.updateSkill(userSkillId, request);
    }

    @DeleteMapping("/{userSkillId}")
    public ResponseEntity<Void> removeSkill(@PathVariable @Positive Long userSkillId) {
        userSkillService.removeSkill(userSkillId);
        return ResponseEntity.noContent().build();
    }
}

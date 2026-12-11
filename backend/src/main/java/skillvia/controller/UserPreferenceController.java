package skillvia.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.UserPreferenceRequest;
import skillvia.dto.UserPreferenceResponse;
import skillvia.service.UserPreferenceService;

@RestController
@RequestMapping("/api/preferences/me")
public class UserPreferenceController {
    private final UserPreferenceService preferenceService;

    public UserPreferenceController(UserPreferenceService preferenceService) {
        this.preferenceService = preferenceService;
    }

    @GetMapping
    public UserPreferenceResponse getMyPreferences() {
        return preferenceService.getMyPreferences();
    }

    @PutMapping
    public UserPreferenceResponse upsertMyPreferences(@Valid @RequestBody UserPreferenceRequest request) {
        return preferenceService.upsertMyPreferences(request);
    }
}

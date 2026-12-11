package skillvia.controller;

import java.util.List;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import skillvia.dto.ProfileLinkRequest;
import skillvia.dto.ProfileLinkResponse;
import skillvia.dto.ProfileResponse;
import skillvia.dto.ProfileUpsertRequest;
import skillvia.dto.ProfileStatisticsResponse;
import skillvia.service.ProfileService;
import skillvia.service.StatisticsService;

@RestController
@RequestMapping("/api/profiles/me")
public class ProfileController {
    private final ProfileService profileService;
    private final StatisticsService statisticsService;

    public ProfileController(ProfileService profileService, StatisticsService statisticsService) {
        this.profileService = profileService;
        this.statisticsService = statisticsService;
    }

    @GetMapping("/statistics")
    public ProfileStatisticsResponse statistics() {
        return statisticsService.profileStatistics();
    }

    @GetMapping
    public ProfileResponse getMyProfile() {
        return profileService.getMyProfile();
    }

    @PutMapping
    public ProfileResponse upsertMyProfile(@Valid @RequestBody ProfileUpsertRequest request) {
        return profileService.upsertMyProfile(request);
    }

    @PostMapping(value = "/photo", consumes = "multipart/form-data")
    public ProfileResponse uploadMyPhoto(@RequestParam("file") MultipartFile file) {
        return profileService.uploadMyPhoto(file);
    }

    @DeleteMapping("/photo")
    public ResponseEntity<Void> removeMyPhoto() {
        profileService.removeMyPhoto();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/links")
    public List<ProfileLinkResponse> getMyLinks() {
        return profileService.getMyLinks();
    }

    @PostMapping("/links")
    public ResponseEntity<ProfileLinkResponse> addMyLink(@Valid @RequestBody ProfileLinkRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(profileService.addMyLink(request));
    }

    @PutMapping("/links/{linkId}")
    public ProfileLinkResponse updateMyLink(@PathVariable Long linkId,
                                            @Valid @RequestBody ProfileLinkRequest request) {
        return profileService.updateMyLink(linkId, request);
    }

    @DeleteMapping("/links/{linkId}")
    public ResponseEntity<Void> deleteMyLink(@PathVariable Long linkId) {
        profileService.deleteMyLink(linkId);
        return ResponseEntity.noContent().build();
    }
}

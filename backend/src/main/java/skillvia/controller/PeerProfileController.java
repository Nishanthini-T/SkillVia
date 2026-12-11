package skillvia.controller;

import jakarta.validation.constraints.Positive;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.PeerProfileResponse;
import skillvia.service.PeerProfileService;

@Validated
@RestController
@RequestMapping("/api/profiles/peers")
public class PeerProfileController {
    private final PeerProfileService peerProfileService;

    public PeerProfileController(PeerProfileService peerProfileService) {
        this.peerProfileService = peerProfileService;
    }

    @GetMapping("/{userId}")
    public PeerProfileResponse getPeerProfile(@PathVariable @Positive Long userId) {
        return peerProfileService.getPeerProfile(userId);
    }
}

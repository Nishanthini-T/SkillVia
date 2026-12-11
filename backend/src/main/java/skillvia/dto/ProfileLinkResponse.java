package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.ProfileLink;
import skillvia.entity.ProfileLinkType;

public record ProfileLinkResponse(Long linkId, ProfileLinkType linkType, String url, OffsetDateTime createdAt) {
    public static ProfileLinkResponse from(ProfileLink link) {
        return new ProfileLinkResponse(link.getLinkId(), link.getLinkType(), link.getUrl(), link.getCreatedAt());
    }
}

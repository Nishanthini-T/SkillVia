package skillvia.dto;

import skillvia.entity.ProfileLink;

public record PublicProfileLinkResponse(String linkType, String url) {
    public static PublicProfileLinkResponse from(ProfileLink link) {
        return new PublicProfileLinkResponse(link.getLinkType().name(), link.getUrl());
    }
}

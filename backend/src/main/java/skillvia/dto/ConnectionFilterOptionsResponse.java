package skillvia.dto;

import java.util.List;

public record ConnectionFilterOptionsResponse(List<String> categories, List<String> skills,
                                             List<String> colleges, List<String> departments,
                                             List<String> availability, List<String> minimumRatings) {}

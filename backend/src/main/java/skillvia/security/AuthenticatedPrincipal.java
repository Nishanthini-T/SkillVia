package skillvia.security;

public record AuthenticatedPrincipal(Long userId, String email) {}

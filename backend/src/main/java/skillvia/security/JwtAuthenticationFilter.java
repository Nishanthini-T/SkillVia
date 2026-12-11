package skillvia.security;

import java.io.IOException;
import java.util.List;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import skillvia.entity.User;
import skillvia.repository.UserRepository;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            try {
                Long userId = jwtService.extractUserId(token);
                String email = jwtService.extractEmail(token);
                User user = userRepository.findById(userId).orElse(null);
                if (user == null || !user.getEmail().equals(email)
                        || !Boolean.TRUE.equals(user.getIsActive())
                        || jwtService.extractTokenVersion(token) != user.getTokenVersion()) {
                    reject(request, response);
                    return;
                }
                if (!jwtService.isTokenValid(token, email)) {
                    reject(request, response);
                    return;
                }
                var authentication = new UsernamePasswordAuthenticationToken(
                    new AuthenticatedPrincipal(user.getUserId(), user.getEmail()), null,
                    List.of(new SimpleGrantedAuthority("ROLE_USER")));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (RuntimeException exception) {
                SecurityContextHolder.clearContext();
                reject(request, response);
                return;
            }
        } else if (header != null && !header.isBlank()) {
            reject(request, response);
            return;
        }
        filterChain.doFilter(request, response);
    }

    private void reject(HttpServletRequest request, HttpServletResponse response) throws IOException {
        Object value = request.getAttribute(CorrelationIdFilter.ATTRIBUTE);
        String correlationId = value instanceof String id ? id : java.util.UUID.randomUUID().toString();
        response.setHeader(CorrelationIdFilter.HEADER, correlationId);
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"message\":\"Invalid or expired authentication token\",\"correlationId\":\""
            + correlationId + "\"}");
    }
}

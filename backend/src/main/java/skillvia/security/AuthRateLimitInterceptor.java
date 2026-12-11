package skillvia.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuthRateLimitInterceptor implements HandlerInterceptor {
    private final AuthRateLimitService rateLimitService;

    public AuthRateLimitInterceptor(AuthRateLimitService rateLimitService) {
        this.rateLimitService = rateLimitService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) return true;
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if ("/api/users/login".equals(path)) {
            rateLimitService.checkIp(AuthRateLimitService.Operation.LOGIN, request.getRemoteAddr());
        } else if ("/api/users/register".equals(path)) {
            rateLimitService.checkIp(AuthRateLimitService.Operation.REGISTER, request.getRemoteAddr());
        }
        return true;
    }
}

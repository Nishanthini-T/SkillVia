package skillvia.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import skillvia.security.AuthRateLimitInterceptor;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    private final AuthRateLimitInterceptor authRateLimitInterceptor;

    public WebMvcConfig(AuthRateLimitInterceptor authRateLimitInterceptor) {
        this.authRateLimitInterceptor = authRateLimitInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authRateLimitInterceptor).addPathPatterns("/api/users/login", "/api/users/register");
    }
}

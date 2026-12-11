package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import skillvia.security.AuthRateLimitExceededException;
import skillvia.security.AuthRateLimitService;

class AuthRateLimitServiceTests {
    @Test
    void limitsIpAndNormalizedAccountSeparately() {
        AuthRateLimitService limiter = new AuthRateLimitService(2, 1, 2, 1, 300, 300);
        limiter.checkIp(AuthRateLimitService.Operation.LOGIN, "127.0.0.1");
        limiter.checkAccount(AuthRateLimitService.Operation.LOGIN, " Person@Example.com ");
        limiter.checkIp(AuthRateLimitService.Operation.LOGIN, "127.0.0.1");

        AuthRateLimitExceededException accountLimit = assertThrows(AuthRateLimitExceededException.class,
            () -> limiter.checkAccount(AuthRateLimitService.Operation.LOGIN, "person@example.com"));
        assertTrue(accountLimit.getRetryAfterSeconds() > 0);

        AuthRateLimitExceededException ipLimit = assertThrows(AuthRateLimitExceededException.class,
            () -> limiter.checkIp(AuthRateLimitService.Operation.LOGIN, "127.0.0.1"));
        assertTrue(ipLimit.getRetryAfterSeconds() > 0);
    }

    @Test
    void registrationAndLoginHaveIndependentWindowsAndCounters() {
        AuthRateLimitService limiter = new AuthRateLimitService(1, 1, 1, 1, 300, 300);
        limiter.checkIp(AuthRateLimitService.Operation.LOGIN, "192.0.2.1");
        limiter.checkIp(AuthRateLimitService.Operation.REGISTER, "192.0.2.1");
        assertThrows(AuthRateLimitExceededException.class,
            () -> limiter.checkIp(AuthRateLimitService.Operation.LOGIN, "192.0.2.1"));
        assertThrows(AuthRateLimitExceededException.class,
            () -> limiter.checkIp(AuthRateLimitService.Operation.REGISTER, "192.0.2.1"));
    }
}

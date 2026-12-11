package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.http.HttpStatus;
import skillvia.exception.GlobalExceptionHandler;
import skillvia.security.AuthRateLimitExceededException;
import skillvia.security.CorrelationIdFilter;

class AuthHttpErrorTests {
    @Test
    void rateLimitMapsTo429RetryAfterAndCorrelationId() {
        HttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute(CorrelationIdFilter.ATTRIBUTE, "test-correlation-id");

        var response = new GlobalExceptionHandler().handleRateLimit(new AuthRateLimitExceededException(37), request);

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, response.getStatusCode());
        assertEquals("37", response.getHeaders().getFirst("Retry-After"));
        assertEquals("test-correlation-id", response.getBody().getCorrelationId());
        assertTrue(response.getBody().getMessage().contains("Too many"));
    }

    @Test
    void unexpectedErrorsReturnSafeMessageWithCorrelationId() {
        HttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute(CorrelationIdFilter.ATTRIBUTE, "safe-id");

        var response = new GlobalExceptionHandler().handleUnexpected(
            new IllegalStateException("internal-error-detail"), request);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertEquals("The request could not be completed", response.getBody().getMessage());
        assertEquals("safe-id", response.getBody().getCorrelationId());
    }
}

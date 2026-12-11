package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import jakarta.validation.Validation;
import skillvia.dto.RegisterRequest;
import skillvia.validation.BcryptPasswordLengthValidator;

class BcryptPasswordLengthValidatorTests {
    private final BcryptPasswordLengthValidator validator = new BcryptPasswordLengthValidator();

    @Test
    void acceptsPasswordsUpToBcryptByteLimit() {
        assertTrue(validator.isValid("a".repeat(72), null));
        assertTrue(validator.isValid("é".repeat(36), null));
    }

    @Test
    void rejectsPasswordsOverBcryptByteLimit() {
        assertFalse(validator.isValid("a".repeat(73), null));
        assertFalse(validator.isValid("😀".repeat(19), null));
    }

    @Test
    void registrationRequiresTwelveCharactersAndRejectsMultibyteOverflow() {
        var validatorFactory = Validation.buildDefaultValidatorFactory();
        try {
            var validator = validatorFactory.getValidator();
            RegisterRequest request = new RegisterRequest();
            request.setFullName("Test User");
            request.setEmail("person@example.com");
            request.setParticipationType("BOTH");

            request.setPassword("short-pass");
            assertTrue(validator.validate(request).stream()
                .anyMatch(error -> error.getPropertyPath().toString().equals("password")));

            request.setPassword("a".repeat(70) + "é");
            assertTrue(validator.validate(request).isEmpty());

            request.setPassword("a".repeat(71) + "é");
            assertTrue(validator.validate(request).stream()
                .anyMatch(error -> error.getMessage().contains("72 UTF-8 bytes")));
        } finally {
            validatorFactory.close();
        }
    }
}

package skillvia.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Fixed-window limiter. Keys are kept in memory and account identifiers are hashed. */
@Service
public class AuthRateLimitService {
    public enum Operation { LOGIN, REGISTER }

    private static final int MAX_BUCKETS = 20_000;
    private final Map<String, Bucket> buckets = new HashMap<>();
    private final int loginIpLimit;
    private final int loginAccountLimit;
    private final int registerIpLimit;
    private final int registerAccountLimit;
    private final Duration loginWindow;
    private final Duration registerWindow;
    private int callsSinceCleanup;

    public AuthRateLimitService(
            @Value("${app.auth-rate-limit.login.ip-limit:30}") int loginIpLimit,
            @Value("${app.auth-rate-limit.login.account-limit:10}") int loginAccountLimit,
            @Value("${app.auth-rate-limit.register.ip-limit:10}") int registerIpLimit,
            @Value("${app.auth-rate-limit.register.account-limit:3}") int registerAccountLimit,
            @Value("${app.auth-rate-limit.login.window-seconds:900}") long loginWindowSeconds,
            @Value("${app.auth-rate-limit.register.window-seconds:3600}") long registerWindowSeconds) {
        this.loginIpLimit = positive(loginIpLimit, "login IP limit");
        this.loginAccountLimit = positive(loginAccountLimit, "login account limit");
        this.registerIpLimit = positive(registerIpLimit, "registration IP limit");
        this.registerAccountLimit = positive(registerAccountLimit, "registration account limit");
        this.loginWindow = Duration.ofSeconds(positive(loginWindowSeconds, "login window"));
        this.registerWindow = Duration.ofSeconds(positive(registerWindowSeconds, "registration window"));
    }

    public void checkIp(Operation operation, String ipAddress) {
        Limits limits = limits(operation);
        check(operation.name() + ":ip:" + safeIp(ipAddress), limits.ipLimit(), limits.window());
    }

    public void checkAccount(Operation operation, String account) {
        if (account == null || account.isBlank()) return;
        Limits limits = limits(operation);
        check(operation.name() + ":account:" + sha256(account.trim().toLowerCase(java.util.Locale.ROOT)),
            limits.accountLimit(), limits.window());
    }

    private synchronized void check(String key, int limit, Duration window) {
        long now = System.currentTimeMillis();
        if (++callsSinceCleanup >= 128 || buckets.size() >= MAX_BUCKETS) {
            purgeExpired(now);
            callsSinceCleanup = 0;
        }
        Bucket bucket = buckets.get(key);
        if (bucket == null || now >= bucket.windowEndsAt()) {
            if (buckets.size() >= MAX_BUCKETS) {
                Iterator<String> keys = buckets.keySet().iterator();
                if (keys.hasNext()) buckets.remove(keys.next());
            }
            bucket = new Bucket(now + window.toMillis(), 0);
        }
        if (bucket.count() >= limit) {
            throw new AuthRateLimitExceededException(Math.max(1, (bucket.windowEndsAt() - now + 999) / 1000));
        }
        buckets.put(key, new Bucket(bucket.windowEndsAt(), bucket.count() + 1));
    }

    private void purgeExpired(long now) { buckets.values().removeIf(bucket -> now >= bucket.windowEndsAt()); }

    private Limits limits(Operation operation) {
        return operation == Operation.LOGIN
            ? new Limits(loginIpLimit, loginAccountLimit, loginWindow)
            : new Limits(registerIpLimit, registerAccountLimit, registerWindow);
    }

    private static int positive(int value, String name) {
        if (value <= 0) throw new IllegalArgumentException(name + " must be positive");
        return value;
    }

    private static long positive(long value, String name) {
        if (value <= 0) throw new IllegalArgumentException(name + " must be positive");
        return value;
    }

    private static String safeIp(String ipAddress) {
        return ipAddress == null || ipAddress.isBlank() ? "unknown" : ipAddress;
    }

    private static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }
    }

    private record Bucket(long windowEndsAt, int count) {}
    private record Limits(int ipLimit, int accountLimit, Duration window) {}
}

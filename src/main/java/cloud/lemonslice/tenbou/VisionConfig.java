package cloud.lemonslice.tenbou;

import java.net.URI;
import java.util.Set;

public record VisionConfig(boolean enabled, String baseUrl, String model, String apiKey,
                           Boolean jsonMode, boolean allowAuthenticated, Integer hourlyLimit) {
    static final VisionConfig OFF = new VisionConfig(false, "", "", "", true, false, 10);

    int limit() {
        return hourlyLimit == null || hourlyLimit < 1 ? 10 : Math.min(100, hourlyLimit);
    }

    URI endpoint() {
        if (baseUrl == null || model == null || model.isBlank()) return null;
        try {
            URI uri = URI.create(baseUrl.trim().replaceAll("/+$", ""));
            if (uri.getHost() == null || uri.getUserInfo() != null || uri.getQuery() != null
                || uri.getFragment() != null) return null;
            boolean loopback = Set.of("localhost", "127.0.0.1", "[::1]").contains(uri.getHost());
            if (!"https".equals(uri.getScheme()) && !(loopback && "http".equals(uri.getScheme()))) return null;
            if (!loopback && (apiKey == null || apiKey.isBlank())) return null;
            return uri.getPath().endsWith("/chat/completions") ? uri : URI.create(uri + "/chat/completions");
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    @Override public String toString() { return "VisionConfig[enabled=" + enabled + "]"; }
}

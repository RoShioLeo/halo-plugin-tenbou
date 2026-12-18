package cloud.lemonslice.tenbou;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.RouterFunctions;
import org.springframework.web.reactive.function.server.ServerResponse;
import reactor.core.publisher.Mono;

@Component
public final class PublicRoutes {
    private static final String ROOT = "/tools/tenbou";
    private static final Pattern ASSET = Pattern.compile(
        "index\\.html|tenbou\\.svg|[a-z-]+\\.(?:css|js)|tiles/(?:[mps][0-9]|z[1-7])\\.svg"
        + "|vendor/(?:majiang\\.js|(?:TILES|MAJIANG)-LICENSE\\.txt)");
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css",
        "svg", "image/svg+xml", "txt", "text/plain");

    @Bean
    public RouterFunction<ServerResponse> tenbouWeb() {
        return RouterFunctions.route()
            .GET(ROOT, request -> file("index.html"))
            .GET(ROOT + "/", request -> file("index.html"))
            .GET(ROOT + "/api/status", request -> ServerResponse.ok()
                .contentType(MediaType.APPLICATION_JSON).bodyValue(Map.of("ready", false)))
            .GET(ROOT + "/{*path}", request -> file(request.pathVariable("path").replaceFirst("^/", "")))
            .build();
    }

    private Mono<ServerResponse> file(String name) {
        if (!ASSET.matcher(name).matches()) return ServerResponse.notFound().build();
        var resource = new ClassPathResource("web/" + name, PublicRoutes.class.getClassLoader());
        if (!resource.exists()) return ServerResponse.notFound().build();
        var type = TYPES.get(name.substring(name.lastIndexOf('.') + 1));
        return ServerResponse.ok().contentType(new MediaType(MediaType.parseMediaType(type), StandardCharsets.UTF_8))
            .cacheControl(CacheControl.noCache()).header("X-Content-Type-Options", "nosniff")
            .bodyValue(resource);
    }
}

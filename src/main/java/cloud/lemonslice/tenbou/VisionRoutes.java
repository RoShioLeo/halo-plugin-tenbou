package cloud.lemonslice.tenbou;

import java.util.Map;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.core.io.buffer.DataBufferLimitException;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.web.server.csrf.CsrfToken;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.RouterFunctions;
import org.springframework.web.reactive.function.server.ServerRequest;
import org.springframework.web.reactive.function.server.ServerResponse;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;
import run.halo.app.core.user.service.RoleService;
import run.halo.app.plugin.ReactiveSettingFetcher;

@Component
public final class VisionRoutes {
    private static final String ROOT = "/tools/tenbou/api/";
    private final Supplier<Mono<VisionConfig>> config;
    private final Supplier<Mono<Actor>> identity;
    private final VisionService service;

    record Actor(String name, boolean admin) {
        boolean allowed(VisionConfig c) { return !name.isBlank() && (admin || c.allowAuthenticated()); }
    }

    @Autowired
    public VisionRoutes(ReactiveSettingFetcher settings, RoleService roles, VisionService service) {
        this(() -> settings.fetch("vision", VisionConfig.class).defaultIfEmpty(VisionConfig.OFF),
            () -> ReactiveSecurityContextHolder.getContext().flatMap(ctx -> Mono.justOrEmpty(ctx.getAuthentication()))
                .filter(auth -> auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken))
                .flatMap(auth -> roles.getRolesByUsername(auth.getName()).hasElement("super-role")
                    .map(admin -> new Actor(auth.getName(), admin))).defaultIfEmpty(new Actor("",false)), service);
    }

    VisionRoutes(Supplier<Mono<VisionConfig>> config, Supplier<Mono<Actor>> identity, VisionService service) {
        this.config = config;
        this.identity = identity;
        this.service = service;
    }

    RouterFunction<ServerResponse> routes() {
        return RouterFunctions.route()
            .GET(ROOT+"status", request -> Mono.zip(config.get(), identity.get()).flatMap(pair -> {
                var c = pair.getT1();
                var actor = pair.getT2();
                boolean enabled = c.enabled() && c.endpoint()!=null;
                return json(Map.of("ready",enabled && actor.allowed(c), "csrf",true,
                    "loginRequired",enabled && c.allowAuthenticated() && actor.name().isBlank()));
            }))
            .GET(ROOT+"csrf", request -> {
                Mono<CsrfToken> csrf = request.exchange().getAttribute(CsrfToken.class.getName());
                return csrf == null ? json(Map.of("token","")) :
                    csrf.flatMap(t -> json(Map.of("token", t.getToken(), "headerName", t.getHeaderName())));
            })
            .POST(ROOT+"recognize", request -> recognize(request,false))
            .POST(ROOT+"ai/test", request -> recognize(request,true))
            .build();
    }

    private Mono<ServerResponse> recognize(ServerRequest request, boolean test) {
        return Mono.zip(config.get(), identity.get()).flatMap(pair -> {
            var c = pair.getT1();
            var actor = pair.getT2();
            if (actor.name().isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请先登录博客");
            if (!actor.allowed(c) || (test && !actor.admin()))
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,"仅超级管理员可用");
            if (!test && !c.enabled())
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"未启用 AI 识别");
            if (!(test?"test":"photo").equals(request.headers().firstHeader("X-Tenbou")))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"请求无效");
            var input = test ? Mono.fromCallable(VisionService::sample).subscribeOn(Schedulers.boundedElastic()) : image(request);
            return service.recognize(c,actor.name(),input,!test && "3".equals(request.headers().firstHeader("X-Players")))
                .flatMap(data -> {
                    if (!test) return json(data.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    boolean match = data.path("hand").toString().equals("[\"p1\",\"p2\",\"p3\"]");
                    return json(Map.of("message",match?"连接成功，样图识别正确":"连接成功，样图识别结果有偏差"));
                });
        }).onErrorResume(error -> {
            if (error instanceof ResponseStatusException e)
                return send(e.getStatusCode().value(), Map.of("error",e.getReason()==null?"识别失败":e.getReason()));
            return send(500, Map.of("error","暂时无法识别，请稍后重试"));
        });
    }

    private Mono<byte[]> image(ServerRequest request) {
        if (!request.headers().contentType().filter(MediaType.IMAGE_JPEG::isCompatibleWith).isPresent())
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"仅接受 JPEG 选区");
        return DataBufferUtils.join(request.bodyToFlux(DataBuffer.class), VisionService.MAX_BYTES)
            .map(buffer -> {
                try {
                    byte[] bytes = new byte[buffer.readableByteCount()];
                    buffer.read(bytes);
                    return bytes;
                } finally { DataBufferUtils.release(buffer); }
            })
            .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST,"请选择图片")))
            .onErrorMap(DataBufferLimitException.class,
                e -> new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"选区不能超过 5 MB"));
    }

    private static Mono<ServerResponse> json(Object value) { return send(200,value); }
    private static Mono<ServerResponse> send(int code, Object value) {
        return ServerResponse.status(code).cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_JSON)
            .bodyValue(value);
    }
}

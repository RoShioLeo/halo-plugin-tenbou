package cloud.lemonslice.tenbou;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Semaphore;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.reactive.JdkClientHttpConnector;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

@Component
public final class VisionService implements AutoCloseable {
    static final int MAX_BYTES = 5 * 1024 * 1024;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(12))
        .followRedirects(HttpClient.Redirect.NEVER).build();
    private final WebClient client = WebClient.builder().clientConnector(new JdkClientHttpConnector(http))
        .codecs(c -> c.defaultCodecs().maxInMemorySize(128 * 1024)).build();
    private final Semaphore permits = new Semaphore(2);
    private final Map<String, ArrayDeque<Long>> usage = new HashMap<>();

    @Override public void close() { http.shutdownNow(); }

    private synchronized void reserve(String name, int limit) {
        long now = System.currentTimeMillis(), cutoff = now - Duration.ofHours(1).toMillis();
        usage.values().removeIf(times -> times.isEmpty() || times.peekLast() <= cutoff);
        var times = usage.computeIfAbsent(name, key -> new ArrayDeque<>());
        while (!times.isEmpty() && times.peekFirst() <= cutoff) times.removeFirst();
        if (times.size() >= limit)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "本小时识别次数已用完");
        times.addLast(now);
    }

    Mono<ObjectNode> recognize(VisionConfig config, String username, Mono<byte[]> input, boolean three) {
        return Mono.defer(() -> {
            if (config.endpoint() == null)
                return Mono.error(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "请检查点棒的 AI 服务设置"));
            if (!permits.tryAcquire())
                return Mono.error(new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "识别繁忙，请稍后再试"));
            return input.publishOn(Schedulers.boundedElastic()).map(VisionService::sanitize)
                .flatMap(bytes -> {
                    reserve(username, config.limit());
                    var request = client.post().uri(config.endpoint()).contentType(MediaType.APPLICATION_JSON);
                    if (config.apiKey() != null && !config.apiKey().isBlank())
                        request.headers(headers -> headers.setBearerAuth(config.apiKey().trim()));
                    return request.bodyValue(TileReader.request(config, bytes, three))
                        .exchangeToMono(res -> {
                            if (!res.statusCode().is2xxSuccessful()) return Mono.error(new ResponseStatusException(
                                HttpStatus.BAD_GATEWAY, "模型服务返回 HTTP " + res.statusCode().value() + "，请检查配置"));
                            return res.bodyToMono(byte[].class);
                        })
                        .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.BAD_GATEWAY, "模型未返回牌面")))
                        .map(TileReader::response);
                })
                .timeout(Duration.ofSeconds(65))
                .onErrorMap(e -> !(e instanceof ResponseStatusException),
                    e -> new ResponseStatusException(HttpStatus.BAD_GATEWAY, "模型服务连接失败或超时"))
                .doFinally(signal -> permits.release());
        });
    }

    private static byte[] sanitize(byte[] input) {
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(input))) {
            if (input.length > MAX_BYTES || stream.readUnsignedShort() != 0xffd8) throw new IllegalArgumentException();
            stream.seek(0);
            var reader = ImageIO.getImageReadersByFormatName("jpeg").next();
            try {
                reader.setInput(stream, true, true);
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if (w < 24 || h < 24 || (long)w*h > 6_000_000) throw new IllegalArgumentException();
                return encode(reader.read(0));
            } finally { reader.dispose(); }
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片无效或选区过大，请重新框选");
        }
    }

    private static byte[] encode(BufferedImage image) throws java.io.IOException {
        var output = new ByteArrayOutputStream();
        try (var stream = new javax.imageio.stream.MemoryCacheImageOutputStream(output)) {
            if (!ImageIO.write(image,"jpeg",stream)) throw new java.io.IOException();
        }
        return output.toByteArray();
    }

    static byte[] sample() throws java.io.IOException {
        var image = new BufferedImage(320,148,BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        try {
            g.setColor(new Color(0x245740));
            g.fillRect(0,0,320,148);
            for (int i=0; i<3; i++) {
                int x = 58+102*i;
                g.setColor(Color.WHITE);
                g.fillRoundRect(x-47,8,94,132,10,10);
                for (int j=0; j<=i; j++) {
                    int cx = x+(i==2?(j-1)*20:0), cy = 74+(2*j-i)*19;
                    g.setColor(i==0 ? Color.RED : new Color(0x17407f));
                    g.fillOval(cx-14,cy-14,28,28);
                    g.setColor(Color.WHITE);
                    g.fillOval(cx-7,cy-7,14,14);
                }
            }
        } finally { g.dispose(); }
        return encode(image);
    }
}

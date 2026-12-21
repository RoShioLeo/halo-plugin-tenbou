package cloud.lemonslice.tenbou;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.reactive.server.WebTestClient;
import reactor.core.publisher.Mono;
import static org.junit.jupiter.api.Assertions.*;

class VisionRoutesTest {
    private final VisionService service = new VisionService();
    private final ObjectMapper json = new ObjectMapper();
    private final AtomicInteger calls = new AtomicInteger();
    private VisionRoutes.Actor actor = new VisionRoutes.Actor("admin",true);
    private VisionConfig config;
    private HttpServer server;
    private WebTestClient web;
    private volatile String body, auth;
    private int status = 200;
    private String output = "{\"hand\":[\"1p\",\"2p\",\"3p\"]}";

    @BeforeEach void start() throws Exception {
        server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/v1/chat/completions", exchange -> {
            calls.incrementAndGet();
            auth=exchange.getRequestHeaders().getFirst("Authorization");
            body=new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8);
            var value=Map.of("choices",List.of(Map.of("message",Map.of("content",output))));
            var bytes=json.writeValueAsBytes(value);
            exchange.getResponseHeaders().set("Content-Type","application/json");
            exchange.sendResponseHeaders(status,bytes.length);
            try(var stream=exchange.getResponseBody()){stream.write(bytes);}
        });
        server.start();
        config=settings(true,false,10);
        var routes=new VisionRoutes(()->Mono.just(config),()->Mono.just(actor),service);
        web=WebTestClient.bindToRouterFunction(new PublicRoutes().tenbouWeb(routes)).build();
    }
    private VisionConfig settings(boolean enabled,boolean allow,int limit){
        return new VisionConfig(enabled,"http://127.0.0.1:"+server.getAddress().getPort()+"/v1",
            "mock-model","test-only",true,allow,limit);
    }
    @AfterEach void stop(){service.close();server.stop(0);}
    private WebTestClient.ResponseSpec photo() throws Exception {
        return web.post().uri("/tools/tenbou/api/recognize").contentType(MediaType.IMAGE_JPEG)
            .header("X-Tenbou","photo").header("X-Players","3").bodyValue(VisionService.sample()).exchange();
    }
    private WebTestClient.ResponseSpec probe(){
        return web.post().uri("/tools/tenbou/api/ai/test").header("X-Tenbou","test").exchange();
    }
    @Test void checksRoleAndConfigOnEveryRequest() throws Exception {
        actor=new VisionRoutes.Actor("",false);
        web.get().uri("/tools/tenbou/api/status").exchange().expectStatus().isOk()
            .expectBody().jsonPath("$.ready").isEqualTo(false).jsonPath("$.apiKey").doesNotExist();
        photo().expectStatus().isUnauthorized();
        actor=new VisionRoutes.Actor("member",false);
        photo().expectStatus().isForbidden();
        config=settings(true,true,10);
        probe().expectStatus().isForbidden();
        assertEquals(0,calls.get());
        photo().expectStatus().isOk();
        config=settings(false,true,10);
        photo().expectStatus().isEqualTo(503);
        actor=new VisionRoutes.Actor("admin",true);
        probe().expectStatus().isOk().expectBody().jsonPath("$.message").isEqualTo("连接成功，样图识别正确");
        assertEquals(2,calls.get());
    }
    @Test void sendsCroppedImageAndReturnsOnlyNormalizedTiles() throws Exception {
        output="""
            ```json
            {"hand":["5m","0p","s1","?",null],"melds":[{"type":"pon","tiles":["7z","7z","7z"]}],
             "win":1,"uncertain":[2,99,-1],"scores":[999],"debug":"test-only"}
            ```
            """;
        photo().expectStatus().isOk().expectBody()
            .jsonPath("$.hand[1]").isEqualTo("p0").jsonPath("$.melds[0].tiles[1]").isEqualTo("z7")
            .jsonPath("$.melds[0].needsReview").isEqualTo(true)
            .jsonPath("$.uncertain.length()").isEqualTo(3).jsonPath("$.win").isEqualTo(1)
            .jsonPath("$.scores").doesNotExist().jsonPath("$.debug").doesNotExist();
        assertEquals("Bearer test-only",auth);
        assertTrue(body.contains("三人日麻"));
        assertTrue(body.contains("data:image/jpeg;base64,"));
        assertFalse(body.contains("test-only"));
        assertEquals("json_object",json.readTree(body).at("/response_format/type").asText());
    }
    @Test void comparesMeldsWithDetailRead() throws Exception {
        output="""
            {"hand":["1p"],"melds":[{"type":"chi","tiles":["3s","2s","4s"]},
              {"type":"closed","tiles":["8s","8s","8s","8s"]},
              {"type":"pon","tiles":["6z","6z","6z"]},{"type":"pon","tiles":["5m","0m","5m"]}],
             "meldCheck":[{"type":"chi","tiles":["s2","s3","s4"],"clear":true},
              {"type":"kan","tiles":["8s","8s","8s","8s"],"clear":true},
              {"type":"pon","tiles":["6z","6z","6z"],"clear":false},
              {"type":"pon","tiles":["5m","5m","5m"],"clear":true}]}
            """;
        photo().expectStatus().isOk().expectBody()
            .jsonPath("$.melds[0].needsReview").doesNotExist()
            .jsonPath("$.melds[1].needsReview").isEqualTo(true)
            .jsonPath("$.melds[2].needsReview").isEqualTo(true)
            .jsonPath("$.melds[3].needsReview").isEqualTo(true)
            .jsonPath("$.meldCheck").doesNotExist();
        assertEquals(1,calls.get());
    }
    @Test void limitsRequestsPerUser() throws Exception {
        config=settings(true,true,1);
        photo().expectStatus().isOk();
        photo().expectStatus().isEqualTo(429);
        actor=new VisionRoutes.Actor("other",false);
        photo().expectStatus().isOk();
        assertEquals(2,calls.get());
    }
    @Test void rejectsBadInputBeforeCallingProvider(){
        web.post().uri("/tools/tenbou/api/recognize").header("X-Tenbou","photo")
            .contentType(MediaType.IMAGE_JPEG).bodyValue(new byte[]{1,2,3}).exchange().expectStatus().isBadRequest();
        web.post().uri("/tools/tenbou/api/recognize").header("X-Tenbou","photo")
            .contentType(MediaType.TEXT_PLAIN).bodyValue("text").exchange().expectStatus().isEqualTo(415);
        assertEquals(0,calls.get());
    }
    @Test void rejectsUnsafeUrlAndHidesProviderBody() throws Exception {
        for(String url:List.of("http://provider.example","https://a:b@provider.example","https://provider.example?key=abc"))
            assertNull(new VisionConfig(true,url,"model","key",true,false,1).endpoint());
        status=401;output="test-only";
        photo().expectStatus().isEqualTo(502).expectBody(String.class).value(s->assertFalse(s.contains("test-only")));
        status=200;
        photo().expectStatus().isEqualTo(502);
        output="{\"hand\":[]}";
        photo().expectStatus().isEqualTo(422);
    }
}

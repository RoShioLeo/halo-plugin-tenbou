package cloud.lemonslice.tenbou;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.reactive.server.WebTestClient;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PublicRoutesTest {
    private final WebTestClient client = WebTestClient.bindToRouterFunction(new PublicRoutes().assets()).build();

    @Test void servesBothEntryPaths() {
        for (String url : new String[]{"/tools/tenbou", "/tools/tenbou/"}) {
            client.get().uri(url).exchange().expectStatus().isOk().expectBody(String.class)
                .value(html -> {
                    assertTrue(html.contains("<base href=\"/tools/tenbou/\">"));
                    assertTrue(html.contains("<title>点棒 · Tenbou</title>"));
                    assertTrue(!html.contains("本地原型"));
                });
        }
    }

    @Test void limitsAssetsToToolFiles() {
        for (String asset : new String[]{"style.css","app.js","desk.css","desk.js","lookup.css","lookup.js","examples.js","tenbou.svg","tiles/m1.svg","vendor/majiang.js"}) {
            client.get().uri("/tools/tenbou/"+asset).exchange().expectStatus().isOk()
                .expectHeader().valueEquals("X-Content-Type-Options","nosniff");
        }
        for (String asset : new String[]{"plugin.yaml","vision.py","tiles/m99.svg","missing.js"}) {
            client.get().uri("/tools/tenbou/"+asset).exchange().expectStatus().isNotFound();
        }
    }
}

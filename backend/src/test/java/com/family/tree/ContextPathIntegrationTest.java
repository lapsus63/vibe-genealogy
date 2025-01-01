package com.family.tree;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.reactive.server.EntityExchangeResult;
import org.springframework.test.web.reactive.server.WebTestClient;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "app.data-dir=./target/test-data-prod"
)
@ActiveProfiles("prod")
class ContextPathIntegrationTest {

    @LocalServerPort
    private int port;

    private WebTestClient webTestClient;

    @BeforeEach
    void setUp() {
        this.webTestClient = WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    @Test
    void testContextPathIsVibeGenealogyInProdProfile() {
        // Test that the context path /vibe-genealogy is active in prod profile
        // We test swagger-ui which is publicly accessible (no auth required)
        String url = "http://localhost:" + port + "/vibe-genealogy/swagger-ui.html";
        EntityExchangeResult<String> response = webTestClient.get().uri(url).exchange().expectBody(String.class).returnResult();
        // Should return 200 or redirect (302), but not 404
        assertThat(response.getStatus()).isNotEqualTo(HttpStatus.NOT_FOUND);
    }
}

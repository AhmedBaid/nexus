package com.api.media_service.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;

import jakarta.servlet.Filter;

class SecurityConfigTest {

    @Test
    void buildsSecurityChainWithHeaderAuthentication() throws Exception {
        try (var context = new AnnotationConfigWebApplicationContext()) {
            context.setServletContext(new MockServletContext());
            context.register(TestSecurityConfiguration.class);
            context.refresh();

            assertThat(context.getBean(SecurityFilterChain.class)).isNotNull();

            Filter securityFilter = context.getBean("springSecurityFilterChain", Filter.class);
            var mvc = MockMvcBuilders.standaloneSetup(new TestController())
                    .apply(springSecurity(securityFilter))
                    .build();

            mvc.perform(get("/media/images/example")).andExpect(status().isOk());
            mvc.perform(post("/media/images"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(content().json("""
                            {"status":401,"error":"Unauthorized","message":"Authentication required"}
                            """));
            mvc.perform(post("/media/images")
                    .header("X-User-Id", "client-1")
                    .header("X-User-Role", "CLIENT"))
                    .andExpect(status().isForbidden())
                    .andExpect(content().json("""
                            {"status":403,"error":"Forbidden","message":"Access denied"}
                            """));
        }
    }

    @RestController
    static class TestController {
        @GetMapping("/media/images/{id}")
        void getImage() {
        }

        @PostMapping("/media/images")
        void uploadImage() {
        }
    }

    @Configuration(proxyBeanMethods = false)
    @EnableWebSecurity
    static class TestSecurityConfiguration {

        @Bean
        SecurityFilterChain testChain(HttpSecurity http) throws Exception {
            return new SecurityConfig().chain(http, "X-User-Id", "X-User-Role");
        }
    }
}

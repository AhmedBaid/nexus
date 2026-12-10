package com.buy01.user.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import feign.RequestTemplate;

class FeignSupportConfigTest {

    @AfterEach
    void clearRequestContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void propagatesIdentityHeadersToFeignRequest() {
        FeignSupportConfig config = configuredConfig();
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-User-Id", "seller-1");
        request.addHeader("X-User-Role", "SELLER");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        RequestTemplate template = new RequestTemplate();

        config.requestTokenInterceptor().apply(template);

        assertThat(template.headers().get("X-User-Id")).containsExactly("seller-1");
        assertThat(template.headers().get("X-User-Role")).containsExactly("SELLER");
    }

    @Test
    void handlesMissingRequestContextAndCreatesEncoder() {
        FeignSupportConfig config = configuredConfig();
        RequestTemplate template = new RequestTemplate();

        config.requestTokenInterceptor().apply(template);

        assertThat(template.headers()).isEmpty();
        assertThat(config.multipartFormEncoder()).isNotNull();
    }

    @Test
    void skipsEachMissingIdentityHeader() {
        FeignSupportConfig config = configuredConfig();
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-User-Role", "SELLER");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        RequestTemplate template = new RequestTemplate();

        config.requestTokenInterceptor().apply(template);

        assertThat(template.headers().get("X-User-Id")).isNull();
        assertThat(template.headers().get("X-User-Role")).containsExactly("SELLER");

        request = new MockHttpServletRequest();
        request.addHeader("X-User-Id", "seller-1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        template = new RequestTemplate();

        config.requestTokenInterceptor().apply(template);

        assertThat(template.headers().get("X-User-Id")).containsExactly("seller-1");
        assertThat(template.headers().get("X-User-Role")).isNull();
    }

    private FeignSupportConfig configuredConfig() {
        FeignSupportConfig config = new FeignSupportConfig();
        ReflectionTestUtils.setField(config, "AUTH_USER_ID_HEADER", "X-User-Id");
        ReflectionTestUtils.setField(config, "AUTH_USER_ROLE_HEADER", "X-User-Role");
        return config;
    }
}

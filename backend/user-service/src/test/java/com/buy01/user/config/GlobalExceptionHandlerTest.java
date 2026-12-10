package com.buy01.user.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.HttpRequestMethodNotSupportedException;

import com.buy01.user.exception.DuplicateResourceException;

import feign.FeignException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void mapsKnownExceptionsToHttpResponses() {
        FeignException feignException = feign.FeignException.errorStatus(
                "media-service",
                feign.Response.builder()
                        .status(404)
                        .reason("Not Found")
                        .request(feign.Request.create(
                                feign.Request.HttpMethod.GET, "/missing", java.util.Map.of(), null,
                                java.nio.charset.StandardCharsets.UTF_8, null))
                        .build());

        assertThat(handler.handleNotFound(feignException).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.handleNotFound(new RuntimeException("missing")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.handleDuplicateResource(new DuplicateResourceException("email exists")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(handler.MethodNotAllowed(new HttpRequestMethodNotSupportedException("POST")).getStatusCode())
                .isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
        assertThat(handler.LoginInvalidCred(new RuntimeException("bad credentials")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }
}

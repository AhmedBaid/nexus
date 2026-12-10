package com.api.product.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.context.request.ServletWebRequest;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void mapsNotFoundAndFallbackResponses() {
        assertThat(handler.notFound(new ProductNotFoundException("missing")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.fallback(new RuntimeException()).getStatusCode())
                .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
    }

    @Test
    void handlesBuiltInInternalMvcError() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        ServletWebRequest webRequest = new ServletWebRequest(request, response);

        assertThat(handler.handleExceptionInternal(
                new RuntimeException(), null, new HttpHeaders(),
                HttpStatusCode.valueOf(405), webRequest).getStatusCode())
                .isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
    }

    @Test
    void handlesValidationErrorsAndKeepsFirstMessagePerField() {
        MethodArgumentNotValidException exception = mock(MethodArgumentNotValidException.class);
        BindingResult bindingResult = mock(BindingResult.class);
        when(exception.getBindingResult()).thenReturn(bindingResult);
        when(bindingResult.getFieldErrors()).thenReturn(List.of(
                new FieldError("product", "name", "Name is required"),
                new FieldError("product", "name", "Name is invalid"),
                new FieldError("product", "price", "Price is required")));

        var response = handler.handleMethodArgumentNotValid(
                exception, new HttpHeaders(), HttpStatusCode.valueOf(400), webRequest());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        ApiError error = (ApiError) response.getBody();
        assertThat(error.fieldErrors()).containsEntry("name", "Name is required")
                .containsEntry("price", "Price is required");
    }

    @Test
    void handlesMalformedRequestBody() {
        var response = handler.handleHttpMessageNotReadable(
                mock(HttpMessageNotReadableException.class), new HttpHeaders(),
                HttpStatusCode.valueOf(400), webRequest());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(((ApiError) response.getBody()).message())
                .isEqualTo("Malformed or invalid request body");
    }

    @Test
    void apiErrorRecordStoresResponseData() {
        ApiError error = new ApiError(java.time.Instant.now(), 404, "Not Found", "Missing", null);

        assertThat(error.status()).isEqualTo(404);
        assertThat(error.message()).isEqualTo("Missing");
    }

    private static ServletWebRequest webRequest() {
        return new ServletWebRequest(new MockHttpServletRequest(), new MockHttpServletResponse());
    }
}

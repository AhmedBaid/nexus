package com.buy_02.order_service.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.context.request.WebRequest;

import com.buy_02.order_service.dto.error.ErrorResponseDTO;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final WebRequest request = mock(WebRequest.class);

    GlobalExceptionHandlerTest() {
        when(request.getDescription(false)).thenReturn("uri=/test");
    }

    @Test
    void handlesGlobalExceptionsWithTheirStatus() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleGlobalException(
                new GlobalException("missing", HttpStatus.NOT_FOUND), request);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertError(response, "missing", 404);
    }

    @Test
    void handlesBadRequestConflictAndForbiddenExceptions() {
        assertError(handler.handleBadRequest(new IllegalArgumentException("bad"), request), "bad", 400);
        assertError(handler.handleConflict(new IllegalStateException("conflict"), request), "conflict", 409);
        assertError(handler.handleForbidden(new AccessDeniedException("denied"), request),
                "You don't have permission to do this", 403);
        assertError(handler.handleNotFound(new ResourceNotFoundException("not found"), request),
                "not found", 404);
    }

    @Test
    void handlesValidationErrorsWithFieldMessages() {
        BindingResult bindingResult = mock(BindingResult.class);
        MethodArgumentNotValidException exception = mock(MethodArgumentNotValidException.class);
        when(exception.getBindingResult()).thenReturn(bindingResult);
        when(bindingResult.getFieldErrors()).thenReturn(List.of(
                new FieldError("request", "fullName", "Full name is required")));

        ResponseEntity<ErrorResponseDTO> response = handler.handleValidationException(exception, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Validation failed", response.getBody().getMessage());
        assertEquals(Map.of("fullName", "Full name is required"), response.getBody().getValidationErrors());
        assertEquals("/test", response.getBody().getPath());
    }

    @Test
    void handlesUnexpectedAndUnsupportedMethodExceptions() {
        assertError(handler.handleUnexpectedException(new RuntimeException("boom"), request),
                "An unexpected error occurred", 500);
        assertError(handler.handleMethodNotAllowed(
                new HttpRequestMethodNotSupportedException("PATCH"), request),
                "Method not allowed", 405);
    }

    private void assertError(ResponseEntity<ErrorResponseDTO> response, String message, int status) {
        assertEquals(status, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(message, response.getBody().getMessage());
        assertEquals(status, response.getBody().getStatus());
        assertEquals("/test", response.getBody().getPath());
    }
}

package com.api.media_service.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import com.api.media_service.storage.StorageException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void mapsMediaExceptionsToClientResponses() {
        assertThat(handler.notFound(new MediaNotFoundException("missing")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.invalidMedia(new InvalidMediaException("invalid")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(handler.productNotFound(new ProductNotFoundException("product")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(handler.upstreamDown(new UpstreamUnavailableException("down", new RuntimeException())).getStatusCode())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(handler.storageDown(new StorageException("storage", new RuntimeException())).getStatusCode())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(handler.fallback(new RuntimeException()).getStatusCode())
                .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
    }

    @Test
    void handlesMalformedAndInternalMvcErrors() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        ServletWebRequest webRequest = new ServletWebRequest(request, response);

        assertThat(handler.handleExceptionInternal(
                new RuntimeException(), null, new HttpHeaders(),
                HttpStatusCode.valueOf(405), webRequest).getStatusCode())
                .isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
    }

    @Test
    void handlesValidationErrorsAndMalformedBodies() {
        MethodArgumentNotValidException exception = mock(MethodArgumentNotValidException.class);
        BindingResult bindingResult = mock(BindingResult.class);
        when(exception.getBindingResult()).thenReturn(bindingResult);
        when(bindingResult.getFieldErrors()).thenReturn(List.of(
                new FieldError("media", "files", "Files are required"),
                new FieldError("media", "files", "Files are invalid")));

        var validation = handler.handleMethodArgumentNotValid(
                exception, new HttpHeaders(), HttpStatusCode.valueOf(400), webRequest());
        var malformed = handler.handleHttpMessageNotReadable(
                mock(HttpMessageNotReadableException.class), new HttpHeaders(),
                HttpStatusCode.valueOf(400), webRequest());

        assertThat(validation.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(((ApiError) validation.getBody()).fieldErrors())
                .containsExactlyEntriesOf(java.util.Map.of("files", "Files are required"));
        assertThat(((ApiError) malformed.getBody()).message())
                .isEqualTo("Malformed or invalid request body");
    }

    @Test
    void mapsMultipartLimitToFriendlyBadRequest() {
        var response = handler.handleExceptionInternal(
                new MaxUploadSizeExceededException(2L * 1024 * 1024), null,
                new HttpHeaders(), HttpStatusCode.valueOf(413), webRequest());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(((ApiError) response.getBody()).message())
                .isEqualTo("File too large (max 2 MB)");
    }

    @Test
    void apiErrorRecordStoresResponseData() {
        ApiError error = new ApiError(java.time.Instant.now(), 400, "Bad Request", "Invalid", null);

        assertThat(error.status()).isEqualTo(400);
        assertThat(error.message()).isEqualTo("Invalid");
    }

    private static ServletWebRequest webRequest() {
        return new ServletWebRequest(new MockHttpServletRequest(), new MockHttpServletResponse());
    }
}

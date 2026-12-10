package com.buy_02.order_service.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.buy_02.order_service.dto.response.ProductDetailsResponse;
import com.buy_02.order_service.dto.response.ProductStockResponse;
import com.buy_02.order_service.exception.GlobalException;

import feign.FeignException;

class ProductClientTest {
    private final ProductApi api = mock(ProductApi.class);
    private final ProductClient productClient = new ProductClient(api, "X-User-Id", "X-User-Role");

    @Test
    void stockReturnsTheAvailableQuantity() {
        ProductStockResponse response = new ProductStockResponse();
        ReflectionTestUtils.setField(response, "quantity", 7L);
        when(api.stock("product-1")).thenReturn(response);

        assertEquals(7L, productClient.stock("product-1"));
    }

    @Test
    void stockReturnsNullWhenTheResponseIsMissing() {
        when(api.stock("product-1")).thenReturn(null);

        assertNull(productClient.stock("product-1"));
    }

    @Test
    void stockTranslatesFeignFailures() {
        when(api.stock("missing")).thenThrow(mock(FeignException.NotFound.class));
        assertStatus(HttpStatus.NOT_FOUND, () -> productClient.stock("missing"));

        when(api.stock("down")).thenThrow(mock(FeignException.class));
        assertStatus(HttpStatus.SERVICE_UNAVAILABLE, () -> productClient.stock("down"));
    }

    @Test
    void getProductDetailsReturnsTheResponse() {
        ProductDetailsResponse response = new ProductDetailsResponse();
        response.setId("product-1");
        when(api.getProductDetails("product-1")).thenReturn(response);

        assertSame(response, productClient.getProductDetails("product-1"));
    }

    @Test
    void getProductDetailsReturnsNullWhenTheResponseIsMissing() {
        when(api.getProductDetails("product-1")).thenReturn(null);

        assertNull(productClient.getProductDetails("product-1"));
    }

    @Test
    void getProductDetailsTranslatesFeignFailures() {
        when(api.getProductDetails("missing")).thenThrow(mock(FeignException.NotFound.class));
        assertStatus(HttpStatus.NOT_FOUND, () -> productClient.getProductDetails("missing"));

        when(api.getProductDetails("down")).thenThrow(mock(FeignException.class));
        assertStatus(HttpStatus.SERVICE_UNAVAILABLE, () -> productClient.getProductDetails("down"));
    }

    @Test
    void decreaseStockSendsTheSellerHeaders() {
        productClient.decreaseStock("product-1", 3L, "seller-1");

        verify(api).decreaseStock(eq("product-1"), eq(3L), anyMap());
        verify(api).decreaseStock("product-1", 3L,
                Map.of("X-User-Id", "seller-1", "X-User-Role", "SELLER"));
    }

    @Test
    void decreaseStockTranslatesFeignFailures() {
        when(api.decreaseStock(eq("missing"), eq(1L), anyMap()))
                .thenThrow(mock(FeignException.NotFound.class));
        assertStatus(HttpStatus.NOT_FOUND, () -> productClient.decreaseStock("missing", 1L, "seller-1"));

        when(api.decreaseStock(eq("short"), eq(1L), anyMap()))
                .thenThrow(mock(FeignException.BadRequest.class));
        assertStatus(HttpStatus.BAD_REQUEST, () -> productClient.decreaseStock("short", 1L, "seller-1"));

        when(api.decreaseStock(eq("down"), eq(1L), anyMap()))
                .thenThrow(mock(FeignException.class));
        assertStatus(HttpStatus.SERVICE_UNAVAILABLE, () -> productClient.decreaseStock("down", 1L, "seller-1"));
    }

    @Test
    void restoreStockUsesSellerHeadersAndReturnsFalseForDeletedProducts() {
        when(api.increaseStock(eq("deleted"), eq(1L), anyMap()))
                .thenThrow(mock(FeignException.NotFound.class));

        assertTrue(productClient.restoreStock("product-1", 2L, "seller-1"));
        assertFalse(productClient.restoreStock("deleted", 1L, "seller-1"));
        verify(api).increaseStock("product-1", 2L,
                Map.of("X-User-Id", "seller-1", "X-User-Role", "SELLER"));
    }

    @Test
    void restoreStockReportsProductServiceFailures() {
        when(api.increaseStock(eq("down"), eq(1L), anyMap()))
                .thenThrow(mock(FeignException.class));

        assertStatus(HttpStatus.SERVICE_UNAVAILABLE,
                () -> productClient.restoreStock("down", 1L, "seller-1"));
    }

    private void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable action) {
        GlobalException error = assertThrows(GlobalException.class, action);
        assertEquals(expected, error.getStatus());
    }
}

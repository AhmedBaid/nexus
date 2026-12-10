package com.api.product.dto;

/**
 * Stock of a single product, used by other services (e.g. order-service).
 */
public record ProductStockResponse(String id, Long quantity) {
}

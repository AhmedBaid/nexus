package com.api.product.exception;

/** Raised when an order requests more units than are still available. */
public class InsufficientStockException extends RuntimeException {
    public InsufficientStockException(String productId) {
        super("Not enough stock available for product: " + productId);
    }
}

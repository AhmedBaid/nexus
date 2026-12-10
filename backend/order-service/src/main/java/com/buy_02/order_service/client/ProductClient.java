package com.buy_02.order_service.client;

import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Map;

import com.buy_02.order_service.dto.response.ProductDetailsResponse;
import com.buy_02.order_service.dto.response.ProductStockResponse;
import com.buy_02.order_service.exception.GlobalException;

import feign.FeignException;
import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class ProductClient {

    private final ProductApi api;
    private final String userIdHeader;
    private final String roleHeader;

    public ProductClient(ProductApi api,
            @Value("${AUTH_USER_ID_HEADER:X-User-Id}") String userIdHeader,
            @Value("${AUTH_USER_ROLE_HEADER:X-User-Role}") String roleHeader) {
        this.api = api;
        this.userIdHeader = userIdHeader;
        this.roleHeader = roleHeader;
    }

    // Get the stock of a product from the product-service
    public Long stock(String productId) {
        try {
            ProductStockResponse response = api.stock(productId);
            return response == null ? null : response.getQuantity();
        } catch (FeignException.NotFound e) {
            throw new GlobalException("product not found", HttpStatus.NOT_FOUND);
        } catch (FeignException e) {
            throw new GlobalException("product service is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    // get the product details from the product-service
    public ProductDetailsResponse getProductDetails(String productId) {
        try {
            ProductDetailsResponse response = api.getProductDetails(productId);
            return response == null ? null : response;
        } catch (FeignException.NotFound e) {
            throw new GlobalException("product not found", HttpStatus.NOT_FOUND);
        } catch (FeignException e) {
            throw new GlobalException("product service is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    /** Decreases stock as the product's seller, after product-service validates it. */
    public void decreaseStock(String productId, long quantity, String sellerId) {
        try {
            api.decreaseStock(productId, quantity, Map.of(
                    userIdHeader, sellerId,
                    roleHeader, "SELLER"));
        } catch (FeignException.NotFound e) {
            throw new GlobalException("product not found", HttpStatus.NOT_FOUND);
        } catch (FeignException.BadRequest e) {
            throw new GlobalException("Not enough stock available", HttpStatus.BAD_REQUEST);
        } catch (FeignException e) {
            throw new GlobalException("product service is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    /** Restores stock; returns false when the product has already been deleted. */
    public boolean restoreStock(String productId, long quantity, String sellerId) {
        try {
            api.increaseStock(productId, quantity, Map.of(
                    userIdHeader, sellerId,
                    roleHeader, "SELLER"));
            return true;
        } catch (FeignException.NotFound e) {
            return false;
        } catch (FeignException e) {
            throw new GlobalException("product service is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
}

package com.buy_02.order_service.dto.response;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor 
public class CartItemResponse {
        private String productId;
        private Long quantity;
        private String name;
        private String description;
        private Double price;
        private List<String> imageUrls;
}

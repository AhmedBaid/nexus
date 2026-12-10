package com.buy_02.order_service.models;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class OrderItem {
    private String productId;
    private String productName;
    private String category;
    private List<String> productImage;
    private Long quantity;
    private Double price;
}

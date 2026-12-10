package com.buy_02.order_service.models;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor 
public class CartItem {
    private String productId;
    private Long quantity;
}

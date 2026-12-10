package com.buy_02.order_service.dto.response;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ProductDetailsResponse {
    private String id;
    private String name;
    private String description;
    private Double price;
    private String userId;
    private String category;
    private List<String> imageUrls;
}

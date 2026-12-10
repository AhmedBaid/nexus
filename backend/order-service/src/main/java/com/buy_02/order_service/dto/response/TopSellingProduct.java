package com.buy_02.order_service.dto.response;

import java.math.BigDecimal;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Setter
@Getter
public class TopSellingProduct {
    private String productId;

    private String productName;

    private String description;

    private List<String> images;

    private long quantitySold;

    private BigDecimal totalRevenue;
}

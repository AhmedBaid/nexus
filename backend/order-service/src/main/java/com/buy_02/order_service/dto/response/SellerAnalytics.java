package com.buy_02.order_service.dto.response;

import java.math.BigDecimal;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Setter
@Getter
public class SellerAnalytics {
    private BigDecimal totalRevenue;

    private long totalOrders;

    private long totalProductsSold;

    private long totalPendingOrders;

    private long totalConfirmedOrders;

    private long totalProcessingOrders;

    private long totalDeliveredOrders;

    private long totalCancelledOrders;

    private double cancellationRate;

    private List<TopSellingProduct> topFiveSellingProducts;

    private List<String> topFiveSellingCategories;
}

package com.buy_02.order_service.dto.response;

import java.util.List;

import lombok.Getter;
import lombok.Setter;
@Getter 
@Setter 
public class ClientAnalytics {
    private long totalSpent;

    private long totalOrders;

    private long totalFulfillmentOrders;

    private long totalProductsPurchased;

    private long totalPendingOrders;

    private long totalConfirmedOrders;

    private long totalProcessingOrders;

    private long totalDeliveredOrders;

    private long totalCancelledOrders;

    private List<TopPurchasedProduct> topFivePurchasedProducts;

    private List<String> topFiveFavoriteCategories;
}
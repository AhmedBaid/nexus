package com.buy_02.order_service.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.buy_02.order_service.dto.response.ClientAnalytics;
import com.buy_02.order_service.dto.response.SellerAnalytics;
import com.buy_02.order_service.enums.OrderStatus;
import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.models.OrderItem;
import com.buy_02.order_service.repository.OrderRepository;

class AnalyticsServiceTest {
    private final OrderRepository orderRepository = mock(OrderRepository.class);
    private final AnalyticsService analyticsService = new AnalyticsService(orderRepository);

    @Test
    void sellerAnalyticsCountsOnlyDeliveredOrdersInRevenueAndProductTotals() {
        Order pendingOrder = order(OrderStatus.PENDING, 15.0, item("product-1", 2, 5.0, "Electronics"));
        Order deliveredOrder = order(OrderStatus.DELIVERED, 14.0, item("product-2", 1, 14.0, "Fashion"));
        Order cancelledOrder = order(OrderStatus.CANCELLED, 30.0, item("product-1", 3, 10.0, "Beauty"));
        when(orderRepository.findAllBySellerId("seller"))
                .thenReturn(List.of(pendingOrder, deliveredOrder, cancelledOrder));

        SellerAnalytics analytics = analyticsService.getSellerAnalytics("seller");

        assertEquals(14.0, analytics.getTotalRevenue().doubleValue());
        assertEquals(3, analytics.getTotalOrders());
        assertEquals(1, analytics.getTotalProductsSold());
        assertEquals(1, analytics.getTotalPendingOrders());
        assertEquals(1, analytics.getTotalDeliveredOrders());
        assertEquals(1, analytics.getTotalCancelledOrders());
        assertEquals(100.0 / 3.0, analytics.getCancellationRate());
        assertEquals("product-2", analytics.getTopFiveSellingProducts().get(0).getProductId());
        assertEquals(14.0, analytics.getTopFiveSellingProducts().get(0).getTotalRevenue().doubleValue());
        assertEquals(List.of("Fashion"), analytics.getTopFiveSellingCategories());
    }

    @Test
    void sellerAnalyticsReturnsZeroTotalsForNoOrders() {
        when(orderRepository.findAllBySellerId("seller")).thenReturn(List.of());

        SellerAnalytics analytics = analyticsService.getSellerAnalytics("seller");

        assertEquals(0.0, analytics.getTotalRevenue().doubleValue());
        assertEquals(0, analytics.getTotalOrders());
        assertEquals(0, analytics.getTotalProductsSold());
        assertEquals(0.0, analytics.getCancellationRate());
        assertEquals(List.of(), analytics.getTopFiveSellingProducts());
        assertEquals(List.of(), analytics.getTopFiveSellingCategories());
    }

    @Test
    void sellerAnalyticsAggregatesRepeatedProductsAndRanksProductsByQuantityThenRevenue() {
        Order order = order(OrderStatus.DELIVERED, 50.0,
                item("product-1", 3, 2.0),
                item("product-2", 3, 10.0),
                item("product-3", 2, 1.0),
                item("product-4", 1, 1.0),
                item("product-5", 1, 1.0),
                item("product-6", 1, 1.0));
        when(orderRepository.findAllBySellerId("seller")).thenReturn(List.of(order));

        SellerAnalytics analytics = analyticsService.getSellerAnalytics("seller");

        assertEquals(List.of("product-2", "product-1", "product-3", "product-4", "product-5"),
                analytics.getTopFiveSellingProducts().stream().map(product -> product.getProductId()).toList());
        assertEquals(3, analytics.getTopFiveSellingProducts().get(0).getQuantitySold());
        assertEquals(30.0, analytics.getTopFiveSellingProducts().get(0).getTotalRevenue().doubleValue());
    }

    @Test
    void sellerAnalyticsReturnsFiveCategoriesRankedByQuantitySold() {
        Order order = order(OrderStatus.DELIVERED, 28.0,
                item("product-1", 3, 1.0, "Electronics"),
                item("product-2", 5, 1.0, "Fashion"),
                item("product-3", 2, 1.0, "Home"),
                item("product-4", 1, 1.0, "Beauty"),
                item("product-5", 4, 1.0, "Sports"),
                item("product-6", 6, 1.0, "Books"),
                item("product-7", 7, 1.0, "Games"));
        when(orderRepository.findAllBySellerId("seller")).thenReturn(List.of(order));

        SellerAnalytics analytics = analyticsService.getSellerAnalytics("seller");

        assertEquals(List.of("Games", "Books", "Fashion", "Sports", "Electronics"),
                analytics.getTopFiveSellingCategories());
    }

    @Test
    void clientAnalyticsCountsSellerOrdersPerCheckoutAndOnlyDeliveredSpend() {
        Order firstSellerOrder = order(OrderStatus.DELIVERED, 12.0, item("product-1", 2, 6.0));
        firstSellerOrder.setOrderGroupId("checkout-1");
        Order pendingSellerOrder = order(OrderStatus.PENDING, 20.0, item("product-3", 4, 5.0));
        pendingSellerOrder.setOrderGroupId("checkout-2");
        Order secondSellerOrder = order(OrderStatus.CANCELLED, 8.0, item("product-2", 1, 8.0));
        secondSellerOrder.setOrderGroupId("checkout-1");
        when(orderRepository.findAllByUserId("client"))
                .thenReturn(List.of(firstSellerOrder, pendingSellerOrder, secondSellerOrder));

        ClientAnalytics analytics = analyticsService.getClientAnalytics("client");

        assertEquals(12, analytics.getTotalSpent());
        assertEquals(2, analytics.getTotalOrders());
        assertEquals(3, analytics.getTotalFulfillmentOrders());
        assertEquals(2, analytics.getTotalProductsPurchased());
        assertEquals(1, analytics.getTotalPendingOrders());
        assertEquals(1, analytics.getTotalDeliveredOrders());
        assertEquals(1, analytics.getTotalCancelledOrders());
        assertEquals("product-1", analytics.getTopFivePurchasedProducts().get(0).getProductId());
        assertEquals(List.of("Electronics"), analytics.getTopFiveFavoriteCategories());
    }

    @Test
    void clientAnalyticsHandlesUngroupedOrdersAndFallsBackToItemTotals() {
        Order withoutItems = new Order();
        withoutItems.setStatus(null);
        withoutItems.setOrderGroupId(null);
        withoutItems.setTotalPrice(null);
        withoutItems.setItems(null);

        Order fallbackTotal = order(OrderStatus.DELIVERED, null,
                item("product-1", 2, 1.25, "Beauty"),
                item(null, 3, 2.0, null),
                item("product-2", -1, 4.0, " "),
                item("product-3", 1, null, " "),
                item("product-4", 1, 5.0, "Electronics"));
        fallbackTotal.getItems().getLast().setQuantity(null);
        fallbackTotal.setOrderGroupId(" ");
        when(orderRepository.findAllByUserId("client")).thenReturn(List.of(withoutItems, fallbackTotal));

        ClientAnalytics analytics = analyticsService.getClientAnalytics("client");

        assertEquals(8, analytics.getTotalSpent());
        assertEquals(2, analytics.getTotalOrders());
        assertEquals(2, analytics.getTotalFulfillmentOrders());
        assertEquals(6, analytics.getTotalProductsPurchased());
        assertEquals(0, analytics.getTotalPendingOrders());
        assertEquals(1, analytics.getTotalDeliveredOrders());
        assertEquals(0, analytics.getTotalCancelledOrders());
        assertEquals("product-1", analytics.getTopFivePurchasedProducts().get(0).getProductId());
        assertEquals(2.5, analytics.getTopFivePurchasedProducts().get(0).getTotalSpent().doubleValue());
        assertEquals(List.of("Beauty"), analytics.getTopFiveFavoriteCategories());
    }

    private Order order(OrderStatus status, Double totalPrice, OrderItem... items) {
        Order order = new Order();
        order.setStatus(status);
        order.setTotalPrice(totalPrice);
        order.setItems(List.of(items));
        return order;
    }

    private OrderItem item(String productId, long quantity, Double price) {
        return item(productId, quantity, price, "Electronics");
    }

    private OrderItem item(String productId, long quantity, Double price, String category) {
        OrderItem item = new OrderItem();
        item.setProductId(productId);
        item.setProductName(productId);
        item.setCategory(category);
        item.setQuantity(quantity);
        item.setPrice(price);
        return item;
    }
}

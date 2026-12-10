package com.buy_02.order_service.service;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.buy_02.order_service.dto.response.ClientAnalytics;
import com.buy_02.order_service.dto.response.SellerAnalytics;
import com.buy_02.order_service.dto.response.TopPurchasedProduct;
import com.buy_02.order_service.dto.response.TopSellingProduct;
import com.buy_02.order_service.enums.OrderStatus;
import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.models.OrderItem;
import com.buy_02.order_service.repository.OrderRepository;

@Service
public class AnalyticsService {
    private final OrderRepository orderRepository;

    public AnalyticsService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    public SellerAnalytics getSellerAnalytics(String userId) {
        List<Order> orders = orderRepository.findAllBySellerId(userId);
        OrderTotals totals = aggregateOrders(orders);
        SellerAnalytics analytics = new SellerAnalytics();

        analytics.setTotalRevenue(totals.amount());
        analytics.setTotalOrders(orders.size());
        analytics.setTotalProductsSold(totals.quantity());
        analytics.setTotalPendingOrders(totals.count(OrderStatus.PENDING));
        analytics.setTotalConfirmedOrders(totals.count(OrderStatus.CONFIRMED));
        analytics.setTotalProcessingOrders(totals.count(OrderStatus.PROCESSING));
        analytics.setTotalDeliveredOrders(totals.count(OrderStatus.DELIVERED));
        analytics.setTotalCancelledOrders(totals.count(OrderStatus.CANCELLED));
        analytics.setCancellationRate(orders.isEmpty()
                ? 0.0
                : totals.count(OrderStatus.CANCELLED) * 100.0 / orders.size());
        analytics.setTopFiveSellingProducts(toTopSellingProducts(totals.productTotals()));
        analytics.setTopFiveSellingCategories(toTopSellingCategories(totals.categoryTotals()));
        return analytics;
    }

    public ClientAnalytics getClientAnalytics(String userId) {
        List<Order> orders = orderRepository.findAllByUserId(userId);
        OrderTotals totals = aggregateOrders(orders);
        ClientAnalytics analytics = new ClientAnalytics();

        Set<String> orderGroupIds = orders.stream()
                .map(Order::getOrderGroupId)
                .filter(groupId -> groupId != null && !groupId.isBlank())
                .collect(Collectors.toSet());
        long ungroupedOrders = orders.stream()
                .filter(order -> order.getOrderGroupId() == null || order.getOrderGroupId().isBlank())
                .count();

        analytics.setTotalSpent(totals.amount().longValue());
        analytics.setTotalOrders(orderGroupIds.size() + ungroupedOrders);
        analytics.setTotalFulfillmentOrders(orders.size());
        analytics.setTotalProductsPurchased(totals.quantity());
        analytics.setTotalPendingOrders(totals.count(OrderStatus.PENDING));
        analytics.setTotalConfirmedOrders(totals.count(OrderStatus.CONFIRMED));
        analytics.setTotalProcessingOrders(totals.count(OrderStatus.PROCESSING));
        analytics.setTotalDeliveredOrders(totals.count(OrderStatus.DELIVERED));
        analytics.setTotalCancelledOrders(totals.count(OrderStatus.CANCELLED));
        analytics.setTopFivePurchasedProducts(toTopPurchasedProducts(totals.productTotals()));
        analytics.setTopFiveFavoriteCategories(toTopSellingCategories(totals.categoryTotals()));
        return analytics;
    }

    private OrderTotals aggregateOrders(List<Order> orders) {
        Map<OrderStatus, Long> statusCounts = new EnumMap<>(OrderStatus.class);
        Map<String, ProductTotals> productTotals = new LinkedHashMap<>();
        Map<String, Long> categoryTotals = new LinkedHashMap<>();
        BigDecimal amount = BigDecimal.ZERO;
        long quantityTotal = 0;

        for (Order order : orders) {
            if (order.getStatus() != null) {
                statusCounts.merge(order.getStatus(), 1L, Long::sum);
            }

            if (order.getStatus() != OrderStatus.DELIVERED) {
                continue;
            }

            amount = amount.add(orderTotal(order));
            for (OrderItem item : orderItems(order)) {
                long quantity = itemQuantity(item);
                quantityTotal += quantity;
                addProductTotals(productTotals, item, quantity);
                addCategoryTotals(categoryTotals, item.getCategory(), quantity);
            }
        }

        return new OrderTotals(amount, quantityTotal, statusCounts, productTotals, categoryTotals);
    }

    private List<OrderItem> orderItems(Order order) {
        return order.getItems() == null ? List.of() : order.getItems();
    }

    private long itemQuantity(OrderItem item) {
        return item.getQuantity() == null || item.getQuantity() < 0 ? 0 : item.getQuantity();
    }

    private BigDecimal orderTotal(Order order) {
        if (order.getTotalPrice() != null) {
            return BigDecimal.valueOf(order.getTotalPrice());
        }
        return orderItems(order).stream()
                .map(item -> itemAmount(item, itemQuantity(item)))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal itemAmount(OrderItem item, long quantity) {
        if (item.getPrice() == null || quantity == 0) {
            return BigDecimal.ZERO;
        }
        return BigDecimal.valueOf(item.getPrice()).multiply(BigDecimal.valueOf(quantity));
    }

    private void addProductTotals(Map<String, ProductTotals> totals, OrderItem item, long quantity) {
        if (item.getProductId() == null || quantity == 0) {
            return;
        }

        ProductTotals product = totals.computeIfAbsent(item.getProductId(), ignored -> new ProductTotals(item));
        product.quantity += quantity;
        product.revenue = product.revenue.add(itemAmount(item, quantity));
    }

    private void addCategoryTotals(Map<String, Long> totals, String category, long quantity) {
        if (category == null || category.isBlank() || quantity == 0) {
            return;
        }
        totals.merge(category, quantity, Long::sum);
    }

    private List<String> toTopSellingCategories(Map<String, Long> totals) {
        return totals.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed()
                        .thenComparing(Map.Entry.comparingByKey()))
                .limit(5)
                .map(Map.Entry::getKey)
                .toList();
    }

    private List<TopSellingProduct> toTopSellingProducts(Map<String, ProductTotals> totals) {
        return toTopProducts(totals, product -> {
            TopSellingProduct result = new TopSellingProduct();
            result.setProductId(product.productId);
            result.setProductName(product.productName);
            result.setImages(product.images);
            result.setQuantitySold(product.quantity);
            result.setTotalRevenue(product.revenue);
            return result;
        });
    }

    private List<TopPurchasedProduct> toTopPurchasedProducts(Map<String, ProductTotals> totals) {
        return toTopProducts(totals, product -> {
            TopPurchasedProduct result = new TopPurchasedProduct();
            result.setProductId(product.productId);
            result.setProductName(product.productName);
            result.setImages(product.images);
            result.setQuantityPurchased(product.quantity);
            result.setTotalSpent(product.revenue);
            return result;
        });
    }

    private <T> List<T> toTopProducts(Map<String, ProductTotals> totals, Function<ProductTotals, T> mapper) {
        return totals.values().stream()
                .sorted(Comparator.comparingLong((ProductTotals product) -> product.quantity).reversed()
                        .thenComparing(product -> product.revenue, Comparator.reverseOrder()))
                .limit(5)
                .map(mapper)
                .collect(Collectors.toList());
    }

    private record OrderTotals(
            BigDecimal amount,
            long quantity,
            Map<OrderStatus, Long> statusCounts,
            Map<String, ProductTotals> productTotals,
            Map<String, Long> categoryTotals) {
        private long count(OrderStatus status) {
            return statusCounts.getOrDefault(status, 0L);
        }
    }

    private static class ProductTotals {
        private final String productId;
        private final String productName;
        private final List<String> images;
        private long quantity;
        private BigDecimal revenue = BigDecimal.ZERO;

        private ProductTotals(OrderItem item) {
            this.productId = item.getProductId();
            this.productName = item.getProductName();
            this.images = item.getProductImage();
        }
    }
}
package com.buy_02.order_service.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.service.OrderService;

@RestController
@PreAuthorize("hasRole('SELLER')")
@RequestMapping("/order")
public class OrderControllerSeller {
    private final OrderService orderService;

    public OrderControllerSeller(OrderService orderService) {
        this.orderService = orderService;
    }

    // get orders for a seller
    @GetMapping("/seller")
    public List<Order> getSellerOrders(Principal principal) {
        String userId = principal.getName();
        return orderService.getSellerOrders(userId);
    }

    // get a specific order for a seller
    @GetMapping("/seller/{orderId}")
    public Order getSellerOrder(Principal principal, @PathVariable String orderId) {
        String userId = principal.getName();
        return orderService.getSellerOrder(userId, orderId);
    }

    // updating the order status
    @PostMapping("/seller/{orderId}/status")
    public void updateOrderStatus(Principal principal, @PathVariable String orderId) {
        String userId = principal.getName();
        orderService.updateOrderStatus(userId, orderId);
    }
}

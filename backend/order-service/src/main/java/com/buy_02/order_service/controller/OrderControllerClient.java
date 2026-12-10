package com.buy_02.order_service.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.dto.request.OrderRequestDto;
import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.service.OrderService;

import jakarta.validation.Valid;

@RestController
@PreAuthorize("hasRole('CLIENT')")
@RequestMapping("/order")
public class OrderControllerClient {
    private final OrderService orderService;

    public OrderControllerClient(OrderService orderService) {
        this.orderService = orderService;
    }

    // create order
    @PostMapping("/create")
    public List<Order> createOrder(@Valid @RequestBody OrderRequestDto orderRequestDto, Principal principal) {
        String userId = principal.getName();
        return orderService.createOrder(orderRequestDto, userId);
    }

    // get orders for a client
    @GetMapping("/client")
    public List<List<Order>> getClientOrders(Principal principal) {
        String userId = principal.getName();
        return orderService.getClientOrders(userId);
    }
    // get a specific order for a client
    @GetMapping("/client/{orderId}")
    public Order getClientOrder(Principal principal, @PathVariable String orderId) {
        String userId = principal.getName();
        return orderService.getClientOrder(userId, orderId);
    }

    // cancel order
    @PostMapping("/client/{groupId}/cancel")
    public void cancelOrder(Principal principal, @PathVariable String groupId) {
        String userId = principal.getName();
        orderService.cancelOrder(userId, groupId);
    }
}

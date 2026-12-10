package com.buy_02.order_service.controller;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.security.Principal;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.buy_02.order_service.dto.request.AddressRequestDto;
import com.buy_02.order_service.dto.request.OrderRequestDto;
import com.buy_02.order_service.dto.response.CartItemResponse;
import com.buy_02.order_service.dto.response.ClientAnalytics;
import com.buy_02.order_service.dto.response.SellerAnalytics;
import com.buy_02.order_service.models.Address;
import com.buy_02.order_service.models.Cart;
import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.service.AddressService;
import com.buy_02.order_service.service.AnalyticsService;
import com.buy_02.order_service.service.CartService;
import com.buy_02.order_service.service.OrderService;

class ControllerTest {
    private final Principal principal = () -> "user-1";

    @Test
    void addressControllerDelegatesEveryOperation() {
        AddressService service = mock(AddressService.class);
        AddressController controller = new AddressController(service);
        AddressRequestDto request = new AddressRequestDto();
        Address address = new Address();
        when(service.addAddress(request, "user-1")).thenReturn(address);
        when(service.getMyAddresses("user-1")).thenReturn(List.of(address));
        when(service.updateAddress("address-1", request, "user-1")).thenReturn(address);

        assertSame(address, controller.addAddress(request, principal));
        assertSame(address, controller.getMyAddresses(principal).get(0));
        assertSame(address, controller.updateAddress("address-1", request, principal));
        controller.deleteAddress("address-1", principal);

        verify(service).addAddress(request, "user-1");
        verify(service).getMyAddresses("user-1");
        verify(service).updateAddress("address-1", request, "user-1");
        verify(service).deleteAddress("address-1", "user-1");
    }

    @Test
    void cartControllerDelegatesEveryOperation() {
        CartService service = mock(CartService.class);
        CartController controller = new CartController(service);
        Cart cart = new Cart();
        CartItemResponse item = new CartItemResponse("product-1", 1L, "Phone", "A phone", 10.0, List.of());
        when(service.addCartItem("product-1", "user-1")).thenReturn(cart);
        when(service.getMyCart("user-1")).thenReturn(List.of(item));
        when(service.updateCartItemUp("product-1", "user-1")).thenReturn(cart);
        when(service.updateCartItemDown("product-1", "user-1")).thenReturn(cart);

        assertSame(cart, controller.addCartItem("product-1", principal));
        assertSame(item, controller.getCart(principal).get(0));
        assertSame(cart, controller.updateCartItemUp("product-1", principal));
        assertSame(cart, controller.updateCartItemDown("product-1", principal));
        controller.removeCartItem("product-1", principal);
        controller.clearCart(principal);

        verify(service).addCartItem("product-1", "user-1");
        verify(service).getMyCart("user-1");
        verify(service).updateCartItemUp("product-1", "user-1");
        verify(service).updateCartItemDown("product-1", "user-1");
        verify(service).removeCartItem("product-1", "user-1");
        verify(service).clearCart("user-1");
    }

    @Test
    void clientOrderControllerDelegatesEveryOperation() {
        OrderService service = mock(OrderService.class);
        OrderControllerClient controller = new OrderControllerClient(service);
        OrderRequestDto request = new OrderRequestDto();
        Order order = new Order();
        when(service.createOrder(request, "user-1")).thenReturn(List.of(order));
        when(service.getClientOrders("user-1")).thenReturn(List.of(List.of(order)));
        when(service.getClientOrder("user-1", "order-1")).thenReturn(order);

        assertSame(order, controller.createOrder(request, principal).get(0));
        assertSame(order, controller.getClientOrders(principal).get(0).get(0));
        assertSame(order, controller.getClientOrder(principal, "order-1"));
        controller.cancelOrder(principal, "group-1");

        verify(service).createOrder(request, "user-1");
        verify(service).getClientOrders("user-1");
        verify(service).getClientOrder("user-1", "order-1");
        verify(service).cancelOrder("user-1", "group-1");
    }

    @Test
    void sellerOrderControllerDelegatesEveryOperation() {
        OrderService service = mock(OrderService.class);
        OrderControllerSeller controller = new OrderControllerSeller(service);
        Order order = new Order();
        when(service.getSellerOrders("user-1")).thenReturn(List.of(order));
        when(service.getSellerOrder("user-1", "order-1")).thenReturn(order);

        assertSame(order, controller.getSellerOrders(principal).get(0));
        assertSame(order, controller.getSellerOrder(principal, "order-1"));
        controller.updateOrderStatus(principal, "order-1");

        verify(service).getSellerOrders("user-1");
        verify(service).getSellerOrder("user-1", "order-1");
        verify(service).updateOrderStatus("user-1", "order-1");
    }

    @Test
    void analyticsControllersDelegateToTheAnalyticsService() {
        AnalyticsService service = mock(AnalyticsService.class);
        ClientAnalyticsController clientController = new ClientAnalyticsController(service);
        SellerAnalyticsController sellerController = new SellerAnalyticsController(service);
        ClientAnalytics clientAnalytics = new ClientAnalytics();
        SellerAnalytics sellerAnalytics = new SellerAnalytics();
        when(service.getClientAnalytics("user-1")).thenReturn(clientAnalytics);
        when(service.getSellerAnalytics("user-1")).thenReturn(sellerAnalytics);

        assertSame(clientAnalytics, clientController.getClientAnalytics(principal));
        assertSame(sellerAnalytics, sellerController.getSellerAnalytics(principal));

        verify(service).getClientAnalytics("user-1");
        verify(service).getSellerAnalytics("user-1");
    }
}

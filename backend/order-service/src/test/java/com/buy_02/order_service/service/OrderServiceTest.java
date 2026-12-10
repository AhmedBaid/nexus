package com.buy_02.order_service.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.buy_02.order_service.client.ProductClient;
import com.buy_02.order_service.dto.request.OrderRequestDto;
import com.buy_02.order_service.dto.request.SelectedProductDto;
import com.buy_02.order_service.dto.response.ProductDetailsResponse;
import com.buy_02.order_service.enums.OrderStatus;
import com.buy_02.order_service.exception.GlobalException;
import com.buy_02.order_service.models.Address;
import com.buy_02.order_service.models.Cart;
import com.buy_02.order_service.models.CartItem;
import com.buy_02.order_service.models.Order;
import com.buy_02.order_service.models.OrderItem;
import com.buy_02.order_service.repository.AddressRepository;
import com.buy_02.order_service.repository.OrderRepository;

class OrderServiceTest {
    private final OrderRepository orderRepository = mock(OrderRepository.class);
    private final AddressRepository addressRepository = mock(AddressRepository.class);
    private final CartService cartService = mock(CartService.class);
    private final ProductClient productClient = mock(ProductClient.class);
    private final OrderService orderService = new OrderService(
            orderRepository, addressRepository, cartService, productClient);

    @Test
    void createOrderStoresCategoryAndBuildsSellerOrders() {
        OrderRequestDto request = request("address-1", List.of("product-1", "product-2"));
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address("client-1")));
        when(cartService.getCart("client-1")).thenReturn(cart(
                new CartItem("product-1", 2L),
                new CartItem("product-2", 1L),
                new CartItem("not-selected", 5L)));
        when(productClient.getProductDetails("product-1")).thenReturn(product("seller-1", 10.0, "Electronics"));
        when(productClient.getProductDetails("product-2")).thenReturn(product("seller-2", 4.0, "Books"));
        when(orderRepository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));

        List<Order> savedOrders = orderService.createOrder(request, "client-1");

        assertEquals(2, savedOrders.size());
        assertEquals("Electronics", savedOrders.get(0).getItems().get(0).getCategory());
        assertEquals(20.0, savedOrders.get(0).getTotalPrice());
        assertEquals("seller-1", savedOrders.get(0).getSellerId());
        assertEquals("Books", savedOrders.get(1).getItems().get(0).getCategory());
        assertEquals(savedOrders.get(0).getOrderGroupId(), savedOrders.get(1).getOrderGroupId());
        verify(productClient).decreaseStock("product-1", 2L, "seller-1");
        verify(productClient).decreaseStock("product-2", 1L, "seller-2");
        verify(cartService).removeCartItems("client-1", java.util.Set.of("product-1", "product-2"));
    }

    @Test
    void createOrderRejectsProductsUpdatedSinceCartWasLoaded() {
        prepareOneProductOrder();
        ProductDetailsResponse changedName = product("seller-1", 10.0, "Electronics");
        changedName.setName("Updated product");
        ProductDetailsResponse changedDescription = product("seller-1", 10.0, "Electronics");
        changedDescription.setDescription("Updated description");
        ProductDetailsResponse changedPrice = product("seller-1", 11.0, "Electronics");
        when(productClient.getProductDetails("product-1"))
                .thenReturn(changedName, changedDescription, changedPrice);

        for (int attempt = 0; attempt < 3; attempt++) {
            GlobalException error = assertThrows(GlobalException.class,
                    () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
            assertEquals(HttpStatus.CONFLICT, error.getStatus());
            assertEquals(
                    "there is some update on your selected products , please refresh cart",
                    error.getMessage());
        }

        verifyNoInteractions(orderRepository);
        verify(cartService, org.mockito.Mockito.never())
                .removeCartItems(org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anySet());
        verify(productClient, org.mockito.Mockito.never())
                .decreaseStock(org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyLong(),
                        org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void createOrderRejectsUnknownAddress() {
        when(addressRepository.findById("missing")).thenReturn(Optional.empty());

        GlobalException error = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("missing", List.of("product-1")), "client-1"));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatus());
        verifyNoInteractions(cartService, productClient);
    }

    @Test
    void createOrderRejectsAddressOwnedByAnotherUser() {
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address("other-client")));

        GlobalException error = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatus());
        verifyNoInteractions(cartService, productClient);
    }

    @Test
    void createOrderRejectsMissingProductSelections() {
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address("client-1")));

        assertStatus(HttpStatus.BAD_REQUEST,
                () -> orderService.createOrder(request("address-1", List.of()), "client-1"));

        OrderRequestDto nullSelection = request("address-1", null);
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> orderService.createOrder(nullSelection, "client-1"));
        verifyNoInteractions(cartService, productClient);
    }

    @Test
    void createOrderRejectsProductsNotInCart() {
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address("client-1")));
        when(cartService.getCart("client-1")).thenReturn(cart(new CartItem("other-product", 1L)));

        GlobalException error = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatus());
        verifyNoInteractions(productClient);
    }

    @Test
    void createOrderRejectsUnavailableProductDetailsAndInvalidProductData() {
        prepareOneProductOrder();
        when(productClient.getProductDetails("product-1")).thenReturn(null);

        GlobalException missingSeller = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, missingSeller.getStatus());

        ProductDetailsResponse noSeller = product(" ", 10.0, "Electronics");
        when(productClient.getProductDetails("product-1")).thenReturn(noSeller);
        GlobalException blankSeller = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, blankSeller.getStatus());

        ProductDetailsResponse nullSeller = product(null, 10.0, "Electronics");
        when(productClient.getProductDetails("product-1")).thenReturn(nullSeller);
        GlobalException missingSellerId = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, missingSellerId.getStatus());

        ProductDetailsResponse noPrice = product("seller-1", null, "Electronics");
        when(productClient.getProductDetails("product-1")).thenReturn(noPrice);
        GlobalException invalidPrice = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.BAD_REQUEST, invalidPrice.getStatus());

        when(productClient.getProductDetails("product-1"))
                .thenReturn(product("seller-1", 10.0, "Electronics"));
        when(cartService.getCart("client-1")).thenReturn(cart(new CartItem("product-1", 0L)));
        GlobalException invalidQuantity = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.BAD_REQUEST, invalidQuantity.getStatus());

        when(cartService.getCart("client-1")).thenReturn(cart(new CartItem("product-1", null)));
        GlobalException missingQuantity = assertThrows(GlobalException.class,
                () -> orderService.createOrder(request("address-1", List.of("product-1")), "client-1"));
        assertEquals(HttpStatus.BAD_REQUEST, missingQuantity.getStatus());
    }

    @Test
    void orderQueriesReturnOrdersAndGroupClientCheckouts() {
        Order first = order("client-1", "seller-1", "checkout-1", OrderStatus.PENDING);
        Order second = order("client-1", "seller-2", "checkout-1", OrderStatus.PENDING);
        Order third = order("client-1", "seller-1", "checkout-2", OrderStatus.PENDING);
        Order ungrouped = order("client-1", "seller-1", null, OrderStatus.PENDING);
        when(orderRepository.findAllBySellerId("seller-1")).thenReturn(List.of(first, third, ungrouped));
        when(orderRepository.findAllByUserId("client-1")).thenReturn(List.of(first, second, third, ungrouped));

        assertEquals(List.of(first, third, ungrouped), orderService.getSellerOrders("seller-1"));
        assertEquals(List.of(List.of(first, second), List.of(third), List.of(ungrouped)),
                orderService.getClientOrders("client-1"));
    }

    @Test
    void sellerAndClientOrderLookupsEnforceOwnership() {
        Order sellerOrder = order("client-1", "seller-1", "checkout-1", OrderStatus.PENDING);
        Order clientOrder = order("client-1", "seller-2", "checkout-1", OrderStatus.PENDING);
        when(orderRepository.findById("seller-order")).thenReturn(Optional.of(sellerOrder));
        when(orderRepository.findById("client-order")).thenReturn(Optional.of(clientOrder));
        when(orderRepository.findById("missing")).thenReturn(Optional.empty());

        assertSame(sellerOrder, orderService.getSellerOrder("seller-1", "seller-order"));
        assertSame(clientOrder, orderService.getClientOrder("client-1", "client-order"));
        assertStatus(HttpStatus.FORBIDDEN,
                () -> orderService.getSellerOrder("other-seller", "seller-order"));
        assertStatus(HttpStatus.FORBIDDEN,
                () -> orderService.getClientOrder("other-client", "client-order"));
        assertStatus(HttpStatus.NOT_FOUND,
                () -> orderService.getSellerOrder("seller-1", "missing"));
        assertStatus(HttpStatus.NOT_FOUND,
                () -> orderService.getClientOrder("client-1", "missing"));
    }

    @Test
    void updateOrderStatusAdvancesEachAllowedState() {
        Order order = order("client-1", "seller-1", "checkout-1", OrderStatus.PENDING);
        when(orderRepository.findById("order-1")).thenReturn(Optional.of(order));

        orderService.updateOrderStatus("seller-1", "order-1");
        assertEquals(OrderStatus.CONFIRMED, order.getStatus());
        orderService.updateOrderStatus("seller-1", "order-1");
        assertEquals(OrderStatus.PROCESSING, order.getStatus());
        orderService.updateOrderStatus("seller-1", "order-1");
        assertEquals(OrderStatus.DELIVERED, order.getStatus());
        verify(orderRepository, org.mockito.Mockito.times(3)).save(order);
    }

    @Test
    void updateOrderStatusRejectsWrongSellerMissingOrdersAndTerminalStates() {
        Order order = order("client-1", "seller-1", "checkout-1", OrderStatus.CANCELLED);
        when(orderRepository.findById("order-1")).thenReturn(Optional.of(order));
        when(orderRepository.findById("missing")).thenReturn(Optional.empty());

        assertStatus(HttpStatus.FORBIDDEN,
                () -> orderService.updateOrderStatus("other-seller", "order-1"));
        assertStatus(HttpStatus.NOT_FOUND,
                () -> orderService.updateOrderStatus("seller-1", "missing"));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> orderService.updateOrderStatus("seller-1", "order-1"));
        verify(orderRepository, org.mockito.Mockito.never()).save(order);
    }

    @Test
    void cancelOrderRejectsMissingGroupsWrongOwnersAndNonPendingOrders() {
        when(orderRepository.findByOrderGroupId("missing")).thenReturn(List.of());
        Order wrongOwner = order("other-client", "seller-1", "wrong-owner", OrderStatus.PENDING);
        when(orderRepository.findByOrderGroupId("wrong-owner")).thenReturn(List.of(wrongOwner));
        Order firstPending = order("client-1", "seller-1", "not-pending", OrderStatus.PENDING);
        Order delivered = order("client-1", "seller-2", "not-pending", OrderStatus.DELIVERED);
        when(orderRepository.findByOrderGroupId("not-pending")).thenReturn(List.of(firstPending, delivered));

        assertStatus(HttpStatus.NOT_FOUND, () -> orderService.cancelOrder("client-1", "missing"));
        assertStatus(HttpStatus.FORBIDDEN, () -> orderService.cancelOrder("client-1", "wrong-owner"));
        assertStatus(HttpStatus.BAD_REQUEST, () -> orderService.cancelOrder("client-1", "not-pending"));
        assertEquals(OrderStatus.PENDING, firstPending.getStatus());
        assertEquals(OrderStatus.DELIVERED, delivered.getStatus());
    }

    @Test
    void cancelOrderRestoresStockAndCancelsCheckoutWhenAProductWasDeleted() {
        Order first = order("client-1", "seller-1", "checkout-1", OrderStatus.PENDING);
        first.setItems(List.of(
                orderItem("product-1", 2L),
                orderItem("deleted-product", 1L),
                orderItem("product-2", 3L)));
        Order second = order("client-1", "seller-2", "checkout-1", OrderStatus.CONFIRMED);
        second.setItems(List.of(orderItem("product-3", 4L)));
        List<Order> checkout = List.of(first, second);
        when(orderRepository.findByOrderGroupId("checkout-1")).thenReturn(checkout);
        when(productClient.restoreStock("product-1", 2L, "seller-1")).thenReturn(true);
        when(productClient.restoreStock("deleted-product", 1L, "seller-1")).thenReturn(false);
        when(productClient.restoreStock("product-2", 3L, "seller-1")).thenReturn(true);
        when(productClient.restoreStock("product-3", 4L, "seller-2")).thenReturn(true);

        orderService.cancelOrder("client-1", "checkout-1");

        assertEquals(OrderStatus.CANCELLED, first.getStatus());
        assertEquals(OrderStatus.CANCELLED, second.getStatus());
        verify(productClient).restoreStock("product-1", 2L, "seller-1");
        verify(productClient).restoreStock("deleted-product", 1L, "seller-1");
        verify(productClient).restoreStock("product-2", 3L, "seller-1");
        verify(productClient).restoreStock("product-3", 4L, "seller-2");
        verify(orderRepository).saveAll(checkout);
    }

    private void prepareOneProductOrder() {
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address("client-1")));
        when(cartService.getCart("client-1")).thenReturn(cart(new CartItem("product-1", 1L)));
    }

    private OrderRequestDto request(String addressId, List<String> productIds) {
        OrderRequestDto request = new OrderRequestDto();
        ReflectionTestUtils.setField(request, "addressId", addressId);
        List<SelectedProductDto> selectedItems = productIds == null
                ? null
                : productIds.stream().map(this::selectedProduct).toList();
        ReflectionTestUtils.setField(request, "selectedItems", selectedItems);
        return request;
    }

    private SelectedProductDto selectedProduct(String productId) {
        SelectedProductDto selectedProduct = new SelectedProductDto();
        selectedProduct.setProductId(productId);
        selectedProduct.setName("Product");
        selectedProduct.setDescription("Description");
        selectedProduct.setPrice(productId.equals("product-2") ? 4.0 : 10.0);
        return selectedProduct;
    }

    private Address address(String userId) {
        Address address = new Address();
        address.setUserId(userId);
        return address;
    }

    private Cart cart(CartItem... items) {
        Cart cart = new Cart();
        cart.setItems(List.of(items));
        return cart;
    }

    private ProductDetailsResponse product(String sellerId, Double price, String category) {
        ProductDetailsResponse product = new ProductDetailsResponse();
        product.setUserId(sellerId);
        product.setName("Product");
        product.setDescription("Description");
        product.setPrice(price);
        product.setCategory(category);
        return product;
    }

    private Order order(String userId, String sellerId, String groupId, OrderStatus status) {
        Order order = new Order();
        order.setUserId(userId);
        order.setSellerId(sellerId);
        order.setOrderGroupId(groupId);
        order.setStatus(status);
        return order;
    }

    private OrderItem orderItem(String productId, long quantity) {
        var item = new OrderItem();
        item.setProductId(productId);
        item.setQuantity(quantity);
        return item;
    }

    private void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable action) {
        GlobalException error = assertThrows(GlobalException.class, action);
        assertEquals(expected, error.getStatus());
    }
}

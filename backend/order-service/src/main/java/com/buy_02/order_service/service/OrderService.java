package com.buy_02.order_service.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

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

@Service
public class OrderService {
    private final OrderRepository orderRepository;
    private final AddressRepository addressRepository;
    private final CartService cartService;
    private final ProductClient productClient;

    public OrderService(OrderRepository orderRepository, AddressRepository addressRepository, CartService cartService,
            ProductClient productClient) {
        this.orderRepository = orderRepository;
        this.addressRepository = addressRepository;
        this.cartService = cartService;
        this.productClient = productClient;
    }

    public List<Order> createOrder(OrderRequestDto orderRequestDto, String userId) {
        Address address = addressRepository.findById(orderRequestDto.getAddressId())
                .orElseThrow(() -> new GlobalException("Address not found", HttpStatus.NOT_FOUND));

        if (!address.getUserId().equals(userId)) {
            throw new GlobalException("Address does not belong to the user", HttpStatus.FORBIDDEN);
        }

        if (orderRequestDto.getSelectedItems() == null || orderRequestDto.getSelectedItems().isEmpty()) {
            throw new GlobalException("No products selected", HttpStatus.BAD_REQUEST);
        }

        Cart cart = cartService.getCart(userId);
        Map<String, SelectedProductDto> selectedProducts = new LinkedHashMap<>();
        for (SelectedProductDto selectedItem : orderRequestDto.getSelectedItems()) {
            if (selectedItem == null || selectedItem.getProductId() == null
                    || selectedProducts.putIfAbsent(selectedItem.getProductId(), selectedItem) != null) {
                throw new GlobalException("Invalid selected products", HttpStatus.BAD_REQUEST);
            }
        }
        Set<String> selectedProductIds = new LinkedHashSet<>(selectedProducts.keySet());
        Set<String> cartProductIds = cart.getItems().stream()
                .map(CartItem::getProductId)
                .collect(java.util.stream.Collectors.toSet());

        if (!cartProductIds.containsAll(selectedProductIds)) {
            throw new GlobalException(
                    "One or more products are not in your cart",
                    HttpStatus.BAD_REQUEST);
        }

        Map<String, List<OrderItem>> itemsBySeller = new LinkedHashMap<>();
        List<StockReduction> stockReductions = new ArrayList<>();
        for (CartItem cartItem : cart.getItems()) {
            if (!selectedProductIds.contains(cartItem.getProductId())) {
                continue;
            }
            ProductDetailsResponse product = productClient.getProductDetails(cartItem.getProductId());
            if (product == null || product.getUserId() == null || product.getUserId().isBlank()) {
                throw new GlobalException("Could not retrieve the product seller", HttpStatus.SERVICE_UNAVAILABLE);
            }
            if (product.getPrice() == null || cartItem.getQuantity() == null || cartItem.getQuantity() <= 0) {
                throw new GlobalException("Product price or cart quantity is invalid", HttpStatus.BAD_REQUEST);
            }
            checkProductUpdates(selectedProducts.get(cartItem.getProductId()), product);

            String sellerId = product.getUserId();
            if (!itemsBySeller.containsKey(sellerId)) {
                itemsBySeller.put(sellerId, new ArrayList<>());
            }

            OrderItem orderItem = toOrderItem(cartItem, product);

            itemsBySeller.get(sellerId).add(orderItem);
            stockReductions.add(new StockReduction(cartItem.getProductId(), cartItem.getQuantity(), sellerId));
        }

        String orderGroupId = UUID.randomUUID().toString();
        List<Order> orders = itemsBySeller.entrySet().stream()
                .map(entry -> buildOrder(userId, entry.getKey(), entry.getValue(), address, orderGroupId))
                .toList();

        stockReductions.forEach(reduction -> productClient.decreaseStock(
                reduction.productId(), reduction.quantity(), reduction.sellerId()));

        List<Order> savedOrders = orderRepository.saveAll(orders);
        cartService.removeCartItems(userId, selectedProductIds);
        return savedOrders;
    }

    private void checkProductUpdates(SelectedProductDto selectedItem, ProductDetailsResponse currentProduct) {
        if (selectedItem == null
                || !Objects.equals(selectedItem.getName(), currentProduct.getName())
                || !Objects.equals(selectedItem.getDescription(), currentProduct.getDescription())
                || !Objects.equals(selectedItem.getPrice(), currentProduct.getPrice())) {
            throw new GlobalException(
                    "there is some update on your selected products , please refresh cart",
                    HttpStatus.CONFLICT);
        }
    }

    private OrderItem toOrderItem(CartItem cartItem, ProductDetailsResponse product) {
        OrderItem item = new OrderItem();
        item.setProductId(cartItem.getProductId());
        item.setProductName(product.getName());
        item.setCategory(product.getCategory());
        item.setProductImage(product.getImageUrls());
        item.setQuantity(cartItem.getQuantity());
        item.setPrice(product.getPrice());
        return item;
    }

    private Order buildOrder(String userId, String sellerId, List<OrderItem> items, Address address,
            String orderGroupId) {
        Order order = new Order();
        order.setUserId(userId);
        order.setSellerId(sellerId);
        order.setOrderGroupId(orderGroupId);
        order.setItems(items);
        order.setTotalPrice(items.stream()
                .mapToDouble(item -> item.getPrice() * item.getQuantity())
                .sum());
        order.setShippingAddress(address);
        return order;
    }

    private record StockReduction(String productId, long quantity, String sellerId) {
    }

    // get orders for a seller
    public List<Order> getSellerOrders(String userId) {
        return orderRepository.findAllBySellerId(userId);
    }

    // get orders for a client
    public List<List<Order>> getClientOrders(String userId) {
        List<Order> orders = orderRepository.findAllByUserId(userId);
        Map<String, List<Order>> groupedOrders = new LinkedHashMap<>();
        for (Order order : orders) {
            if (!groupedOrders.containsKey(order.getOrderGroupId())) {
                groupedOrders.put(order.getOrderGroupId(), new ArrayList<>());
            }
            groupedOrders.get(order.getOrderGroupId()).add(order);
        }
        return new ArrayList<>(groupedOrders.values());
    }

    // get a specific order for a seller
    public Order getSellerOrder(String userId, String orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new GlobalException("Order not found", HttpStatus.NOT_FOUND));
        if (!order.getSellerId().equals(userId)) {
            throw new GlobalException("Order does not belong to the seller", HttpStatus.FORBIDDEN);
        }
        return order;
    }

    // get a specific order for a client
    public Order getClientOrder(String userId, String orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new GlobalException("Order not found", HttpStatus.NOT_FOUND));
        if (!order.getUserId().equals(userId)) {
            throw new GlobalException("Order does not belong to the client", HttpStatus.FORBIDDEN);
        }
        return order;
    }

    // updating the order status
    public void updateOrderStatus(String userId, String orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new GlobalException("Order not found", HttpStatus.NOT_FOUND));
        if (!order.getSellerId().equals(userId)) {
            throw new GlobalException("Order does not belong to the seller", HttpStatus.FORBIDDEN);
        }

        switch (order.getStatus().toString()) {
            case "PENDING" -> order.setStatus(OrderStatus.CONFIRMED);
            case "CONFIRMED" -> order.setStatus(OrderStatus.PROCESSING);
            case "PROCESSING" -> order.setStatus(OrderStatus.DELIVERED);
            default -> throw new GlobalException("Order status cannot be updated", HttpStatus.BAD_REQUEST);
        }
        orderRepository.save(order);
    }

    // cancel order
    public void cancelOrder(String userId, String groupId) {
        List<Order> orders = orderRepository.findByOrderGroupId(groupId);
        if (orders.isEmpty()) {
            throw new GlobalException("Order group not found", HttpStatus.NOT_FOUND);
        }
        for (Order order : orders) {
            if (!order.getUserId().equals(userId)) {
                throw new GlobalException(
                        "Order does not belong to the client",
                        HttpStatus.FORBIDDEN);
            }

            if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.CONFIRMED) {
                throw new GlobalException(
                        "Only pending and confirmed orders can be canceled",
                        HttpStatus.BAD_REQUEST);
            }
        }

        for (Order order : orders) {
            if (order.getItems() == null) {
                continue;
            }
            for (OrderItem item : order.getItems()) {
                if (item.getProductId() == null || item.getQuantity() == null || item.getQuantity() <= 0) {
                    continue;
                }
                if (!productClient.restoreStock(item.getProductId(), item.getQuantity(), order.getSellerId())) {
                    continue;
                }
            }
        }

        for (Order order : orders) {
            order.setStatus(OrderStatus.CANCELLED);
        }

        orderRepository.saveAll(orders);
    }
}

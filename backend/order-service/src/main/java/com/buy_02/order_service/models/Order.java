package com.buy_02.order_service.models;

import java.time.Instant;
import java.util.List;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import com.buy_02.order_service.enums.OrderStatus;

import lombok.Getter;
import lombok.Setter;

@Document(collection = "order")
@Getter
@Setter
public class Order {
    @Id
    private String id;

    private String userId;

    private String sellerId;

    /** Links the seller-specific orders created by one checkout. */
    private String orderGroupId;

    private List<OrderItem> items;

    private Double totalPrice;

    private OrderStatus status = OrderStatus.PENDING;

    private Address shippingAddress;

    @CreatedDate
    private Instant createdAt;
    @LastModifiedDate
    private Instant updatedAt;
}

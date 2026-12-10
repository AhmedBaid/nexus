package com.buy_02.order_service.repository;

import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import com.buy_02.order_service.models.Order;

@Repository
public interface OrderRepository extends MongoRepository<Order, String> {
    List<Order> findAllByUserId(String userId);
    List<Order> findAllBySellerId(String sellerId);
    List<Order> findByOrderGroupId(String groupId);
}

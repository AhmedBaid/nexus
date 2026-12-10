package com.buy_02.order_service.models;

import java.time.Instant;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Getter;
import lombok.Setter;

@Document(collection = "address")
@Getter
@Setter 
public class Address {
    @Id
    private String id;

    private String userId;

    private String fullName;

    private String phone;

    private String street;

    private String city;

    private Long postalCode;

    private String country;

    @CreatedDate
    private Instant createdAt;
    @LastModifiedDate
    private Instant updatedAt;
}
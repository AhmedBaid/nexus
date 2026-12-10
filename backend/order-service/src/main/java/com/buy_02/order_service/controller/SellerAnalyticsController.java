package com.buy_02.order_service.controller;

import java.security.Principal;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.dto.response.SellerAnalytics;
import com.buy_02.order_service.service.AnalyticsService;

@RestController
@RequestMapping("/analytics/seller")
@PreAuthorize("hasRole('SELLER')")
public class SellerAnalyticsController {
    private final AnalyticsService analyticsService;

    public SellerAnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping
    public SellerAnalytics getSellerAnalytics(Principal principal) {
        String userId = principal.getName();
        return analyticsService.getSellerAnalytics(userId);
    }
}
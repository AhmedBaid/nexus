package com.buy_02.order_service.controller;

import java.security.Principal;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.dto.response.ClientAnalytics;
import com.buy_02.order_service.service.AnalyticsService;

@RestController
@RequestMapping("/analytics/client")
@PreAuthorize("hasRole('CLIENT')")
public class ClientAnalyticsController {
    private final AnalyticsService analyticsService;

    public ClientAnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping
    public ClientAnalytics getClientAnalytics(Principal principal) {
        String userId = principal.getName();
        return analyticsService.getClientAnalytics(userId);
    }
}
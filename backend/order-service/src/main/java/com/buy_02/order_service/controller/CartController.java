package com.buy_02.order_service.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.dto.response.CartItemResponse;
import com.buy_02.order_service.models.Cart;
import com.buy_02.order_service.service.CartService;

@RestController
@PreAuthorize("hasRole('CLIENT')")
@RequestMapping("/cart")
public class CartController {
    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @PostMapping("/add/item/{productId}")
    @ResponseStatus(HttpStatus.CREATED)
    public Cart addCartItem(@PathVariable String productId, Principal principal) {
        String userId = principal.getName();
        return cartService.addCartItem(productId, userId);
    }

    @GetMapping("/my-cart")
    public List<CartItemResponse> getCart(Principal principal) {
        String userId = principal.getName();
        return cartService.getMyCart(userId);
    }

    @PutMapping("/items/{productId}/increase")
    public Cart updateCartItemUp(@PathVariable String productId, Principal principal) {
        String userId = principal.getName();
        return cartService.updateCartItemUp(productId, userId);
    }

    @PutMapping("/items/{productId}/decrease")
    public Cart updateCartItemDown(@PathVariable String productId, Principal principal) {
        String userId = principal.getName();
        return cartService.updateCartItemDown(productId, userId);
    }

    @DeleteMapping("/remove/{productId}")
    public void removeCartItem(@PathVariable String productId, Principal principal) {
        String userId = principal.getName();
        cartService.removeCartItem(productId, userId);
    }

    @DeleteMapping("/clear")
    public void clearCart(Principal principal) {
        String userId = principal.getName();
        cartService.clearCart(userId);
    }
}

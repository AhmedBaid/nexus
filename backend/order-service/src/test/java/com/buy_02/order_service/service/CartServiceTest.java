package com.buy_02.order_service.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.buy_02.order_service.client.ProductClient;
import com.buy_02.order_service.dto.response.CartItemResponse;
import com.buy_02.order_service.dto.response.ProductDetailsResponse;
import com.buy_02.order_service.exception.GlobalException;
import com.buy_02.order_service.models.Cart;
import com.buy_02.order_service.models.CartItem;
import com.buy_02.order_service.repository.CartRepository;

class CartServiceTest {
    private final CartRepository cartRepository = mock(CartRepository.class);
    private final ProductClient productClient = mock(ProductClient.class);
    private final CartService cartService = new CartService(cartRepository, productClient);

    @Test
    void addCartItemCreatesANewCartAndAddsTheFirstItem() {
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.empty());
        when(productClient.stock("product-1")).thenReturn(5L);
        when(cartRepository.save(any(Cart.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Cart cart = cartService.addCartItem("product-1", "user-1");

        assertEquals("user-1", cart.getUserId());
        assertEquals(1, cart.getItems().size());
        assertEquals("product-1", cart.getItems().get(0).getProductId());
        assertEquals(1L, cart.getItems().get(0).getQuantity());
        verify(cartRepository).save(cart);
    }

    @Test
    void addCartItemIncrementsAnExistingItem() {
        Cart cart = cart(new CartItem("product-1", 2L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(productClient.stock("product-1")).thenReturn(10L);
        when(cartRepository.save(cart)).thenReturn(cart);

        Cart saved = cartService.addCartItem("product-1", "user-1");

        assertSame(cart, saved);
        assertEquals(3L, cart.getItems().get(0).getQuantity());
        assertEquals(1, cart.getItems().size());
    }

    @Test
    void addCartItemRejectsUnknownStockAndInsufficientStock() {
        when(cartRepository.findByUserId("user-1"))
                .thenReturn(Optional.of(cart(new CartItem("product-1", 1L))));
        when(productClient.stock("product-1")).thenReturn(null);

        assertStatus(HttpStatus.SERVICE_UNAVAILABLE,
                () -> cartService.addCartItem("product-1", "user-1"));

        when(productClient.stock("product-1")).thenReturn(1L);
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> cartService.addCartItem("product-1", "user-1"));
        verify(cartRepository, never()).save(any(Cart.class));
    }

    @Test
    void getMyCartMapsProductDetails() {
        Cart cart = cart(new CartItem("product-1", 2L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(productClient.getProductDetails("product-1")).thenReturn(product());

        List<CartItemResponse> items = cartService.getMyCart("user-1");

        assertEquals(1, items.size());
        assertEquals("product-1", items.get(0).getProductId());
        assertEquals(2L, items.get(0).getQuantity());
        assertEquals("Phone", items.get(0).getName());
        assertEquals("A phone", items.get(0).getDescription());
        assertEquals(500.0, items.get(0).getPrice());
        assertEquals(List.of("/media/images/phone"), items.get(0).getImageUrls());
        verify(cartRepository, never()).save(any(Cart.class));
    }

    @Test
    void getMyCartRemovesDeletedProductsAndSavesTheCart() {
        Cart cart = cart(new CartItem("deleted", 1L), new CartItem("product-1", 2L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(productClient.getProductDetails("deleted"))
                .thenThrow(new GlobalException("missing", HttpStatus.NOT_FOUND));
        when(productClient.getProductDetails("product-1")).thenReturn(product());

        List<CartItemResponse> items = cartService.getMyCart("user-1");

        assertEquals(1, items.size());
        assertEquals(1, cart.getItems().size());
        assertEquals("product-1", cart.getItems().get(0).getProductId());
        verify(cartRepository).save(cart);
    }

    @Test
    void getMyCartWrapsProductServiceFailures() {
        Cart cart = cart(new CartItem("product-1", 2L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(productClient.getProductDetails("product-1"))
                .thenThrow(new GlobalException("down", HttpStatus.SERVICE_UNAVAILABLE));

        assertStatus(HttpStatus.SERVICE_UNAVAILABLE, () -> cartService.getMyCart("user-1"));
    }

    @Test
    void getMyCartUsesAnEmptyCartWhenNoneExists() {
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.empty());

        assertEquals(List.of(), cartService.getMyCart("user-1"));
    }

    @Test
    void updateCartItemUpIncreasesAnExistingItemAfterCheckingStock() {
        Cart cart = cart(new CartItem("product-1", 2L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(productClient.stock("product-1")).thenReturn(5L);
        when(cartRepository.save(cart)).thenReturn(cart);

        Cart saved = cartService.updateCartItemUp("product-1", "user-1");

        assertSame(cart, saved);
        assertEquals(3L, cart.getItems().get(0).getQuantity());
    }

    @Test
    void updateCartItemUpRejectsMissingItemsAndInsufficientStock() {
        when(cartRepository.findByUserId("user-1"))
                .thenReturn(Optional.of(cart(new CartItem("product-1", 1L))));

        assertStatus(HttpStatus.BAD_REQUEST,
                () -> cartService.updateCartItemUp("missing", "user-1"));

        when(productClient.stock("product-1")).thenReturn(1L);
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> cartService.updateCartItemUp("product-1", "user-1"));
        verify(cartRepository, never()).save(any(Cart.class));
    }

    @Test
    void updateCartItemDownRemovesItemsAtQuantityOne() {
        Cart cart = cart(new CartItem("product-1", 1L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(cartRepository.save(cart)).thenReturn(cart);

        Cart saved = cartService.updateCartItemDown("product-1", "user-1");

        assertSame(cart, saved);
        assertEquals(0, cart.getItems().size());
    }

    @Test
    void updateCartItemDownDecrementsItemsAboveQuantityOne() {
        Cart cart = cart(new CartItem("product-1", 3L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(cartRepository.save(cart)).thenReturn(cart);

        cartService.updateCartItemDown("product-1", "user-1");

        assertEquals(2L, cart.getItems().get(0).getQuantity());
    }

    @Test
    void updateCartItemDownRejectsMissingItems() {
        when(cartRepository.findByUserId("user-1"))
                .thenReturn(Optional.of(cart(new CartItem("product-1", 3L))));

        assertStatus(HttpStatus.BAD_REQUEST,
                () -> cartService.updateCartItemDown("missing", "user-1"));
        verify(cartRepository, never()).save(any(Cart.class));
    }

    @Test
    void removeCartItemRemovesMatchingItemsAndStillSavesOtherwise() {
        Cart cart = cart(new CartItem("product-1", 1L), new CartItem("product-2", 1L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));
        when(cartRepository.save(cart)).thenReturn(cart);

        cartService.removeCartItem("product-1", "user-1");
        assertEquals(1, cart.getItems().size());
        assertEquals("product-2", cart.getItems().get(0).getProductId());

        cartService.removeCartItem("missing", "user-1");
        verify(cartRepository, org.mockito.Mockito.times(2)).save(cart);
    }

    @Test
    void clearCartRemovesAllItems() {
        Cart cart = cart(new CartItem("product-1", 1L), new CartItem("product-2", 1L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));

        cartService.clearCart("user-1");

        assertEquals(0, cart.getItems().size());
        verify(cartRepository).save(cart);
    }

    @Test
    void getCartRejectsMissingCarts() {
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.empty());

        assertStatus(HttpStatus.BAD_REQUEST, () -> cartService.getCart("user-1"));
    }

    @Test
    void removeCartItemsOnlySavesWhenSomethingWasRemoved() {
        Cart cart = cart(new CartItem("product-1", 1L), new CartItem("product-2", 1L));
        when(cartRepository.findByUserId("user-1")).thenReturn(Optional.of(cart));

        cartService.removeCartItems("user-1", Set.of("missing"));
        verify(cartRepository, never()).save(cart);

        cartService.removeCartItems("user-1", Set.of("product-1", "product-2"));
        assertEquals(0, cart.getItems().size());
        verify(cartRepository).save(cart);
    }

    private Cart cart(CartItem... items) {
        Cart cart = new Cart();
        cart.setItems(new ArrayList<>(List.of(items)));
        return cart;
    }

    private ProductDetailsResponse product() {
        ProductDetailsResponse product = new ProductDetailsResponse();
        product.setId("product-1");
        product.setName("Phone");
        product.setDescription("A phone");
        product.setPrice(500.0);
        product.setImageUrls(List.of("/media/images/phone"));
        return product;
    }

    private void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable action) {
        GlobalException error = assertThrows(GlobalException.class, action);
        assertEquals(expected, error.getStatus());
    }
}

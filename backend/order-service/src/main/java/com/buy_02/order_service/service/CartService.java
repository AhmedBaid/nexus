package com.buy_02.order_service.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.buy_02.order_service.client.ProductClient;
import com.buy_02.order_service.dto.response.CartItemResponse;
import com.buy_02.order_service.dto.response.ProductDetailsResponse;
import com.buy_02.order_service.exception.GlobalException;
import com.buy_02.order_service.models.Cart;
import com.buy_02.order_service.models.CartItem;
import com.buy_02.order_service.repository.CartRepository;

@Service
public class CartService {
    private final CartRepository cartRepository;
    private final ProductClient productClient;

    public CartService(CartRepository cartRepository, ProductClient productClient) {
        this.cartRepository = cartRepository;
        this.productClient = productClient;
    }

    // add a new item to the cart or update the quantity if it already exists
    public Cart addCartItem(String productId, String userId) {
        Cart cart = cartRepository.findByUserId(userId).orElseGet(() -> {
            Cart newCart = new Cart();
            newCart.setUserId(userId);
            return newCart;
        });

        CartItem existingItem = null;

        for (CartItem item : cart.getItems()) {
            if (Objects.equals(item.getProductId(), productId)) {
                existingItem = item;
                break;
            }
        }

        long newQuantity = existingItem != null
                ? existingItem.getQuantity() + 1
                : 1L;

        // Check the real stock from product-service before adding/updating quantity
        checkStock(productId, newQuantity);

        if (existingItem != null) {
            existingItem.setQuantity(newQuantity);
        } else {
            CartItem newItem = new CartItem(
                    productId,
                    newQuantity);

            cart.getItems().add(newItem);
        }

        return cartRepository.save(cart);
    }

    private void checkStock(String productId, long requestedQuantity) {
        Long availableStock = productClient.stock(productId);

        if (availableStock == null) {
            throw new GlobalException(
                    "Could not retrieve product stock or product does not exist",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }

        if (requestedQuantity > availableStock) {
            throw new GlobalException(
                    "Not enough stock available",
                    HttpStatus.BAD_REQUEST);
        }
    }

    // get the items of my cart
    public List<CartItemResponse> getMyCart(String userId) {
        Cart cart = cartRepository.findByUserId(userId).orElseGet(Cart::new);
        List<CartItemResponse> cartItems = new ArrayList<>();
        Iterator<CartItem> items = cart.getItems().iterator();
        boolean removedDeletedProduct = false;

        while (items.hasNext()) {
            CartItem item = items.next();
            try {
                cartItems.add(toCartItemResponse(item));
            } catch (GlobalException ex) {
                if (ex.getStatus() != HttpStatus.NOT_FOUND) {
                    throw new GlobalException("Error retrieving product details", HttpStatus.SERVICE_UNAVAILABLE);
                }

                items.remove();
                removedDeletedProduct = true;
            }
        }

        if (removedDeletedProduct) {
            cartRepository.save(cart);
        }

        return cartItems;
    }

    private CartItemResponse toCartItemResponse(CartItem item) {
        ProductDetailsResponse product = productClient.getProductDetails(item.getProductId());
        return new CartItemResponse(
                item.getProductId(),
                item.getQuantity(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getImageUrls());
    }

    // increase the quantity of a specific item in the cart
    public Cart updateCartItemUp(String productId, String userId) {
        Cart cart = getCart(userId);

        CartItem existingItem = null;

        for (CartItem item : cart.getItems()) {
            if (Objects.equals(item.getProductId(), productId)) {
                existingItem = item;
                break;
            }
        }

        if (existingItem == null) {
            throw new GlobalException("item not found in cart", HttpStatus.BAD_REQUEST);
        }

        // Check stock before increasing quantity
        checkStock(productId, existingItem.getQuantity() + 1);

        existingItem.setQuantity(existingItem.getQuantity() + 1);
        return cartRepository.save(cart);
    }

    // decrease the quantity of a specific item in the cart
    public Cart updateCartItemDown(String productId, String userId) {
        Cart cart = getCart(userId);

        CartItem existingItem = null;

        for (CartItem item : cart.getItems()) {
            if (Objects.equals(item.getProductId(), productId)) {
                existingItem = item;
                break;
            }
        }

        if (existingItem == null) {
            throw new GlobalException("item not found in cart", HttpStatus.BAD_REQUEST);
        }

        if (existingItem.getQuantity() <= 1) {
            // Remove the item if quantity is 1 or less
            cart.getItems().remove(existingItem);
        } else {
            existingItem.setQuantity(existingItem.getQuantity() - 1);
        }

        return cartRepository.save(cart);
    }

    // delete a specific item from the cart
    public Cart removeCartItem(String productId, String userId) {
        Cart cart = getCart(userId);

        CartItem existingItem = null;

        for (CartItem item : cart.getItems()) {
            if (Objects.equals(item.getProductId(), productId)) {
                existingItem = item;
                break;
            }
        }

        if (existingItem != null) {
            cart.getItems().remove(existingItem);
        }

        return cartRepository.save(cart);
    }

    // clear the cart for a specific user
    public void clearCart(String userId) {
        Cart cart = getCart(userId);
        cart.getItems().clear();
        cartRepository.save(cart);
    }

    public Cart getCart(String userId) {
        return cartRepository.findByUserId(userId)
                .orElseThrow(() -> new GlobalException("cart not found", HttpStatus.BAD_REQUEST));
    }

    public void removeCartItems(String userId, Collection<String> productIds) {
        Cart cart = getCart(userId);
        boolean removed = cart.getItems().removeIf(item -> productIds.contains(item.getProductId()));

        if (removed) {
            cartRepository.save(cart);
        }
    }
}

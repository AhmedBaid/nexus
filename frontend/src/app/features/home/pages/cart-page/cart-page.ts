import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { finalize, Observable } from 'rxjs';
import { API_URL } from '../../../../core/const/variables';
import { CartItemResponse, CartService } from '../../../../core/services/cart-service/cart.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { Address } from '../../../../core/services/adresse-service/address.service';
import { OrderService } from '../../../../core/services/order-service/order.service';
import { AddressPanelComponent } from '../../components/address-panel/address-panel';

@Component({
  imports: [CommonModule, AddressPanelComponent],
  selector: 'app-cart-page',
  styleUrl: './cart-page.css',
  templateUrl: './cart-page.html',
})
export class CartPage implements OnInit {
  private readonly cartService = inject(CartService);
  private readonly toastService = inject(ToastService);
  private readonly orderService = inject(OrderService);

  readonly items = signal<CartItemResponse[]>([]);
  readonly selectedProductIds = signal<Set<string>>(new Set());
  readonly isLoading = signal(false);
  readonly isClearing = signal(false);
  readonly updatingProductIds = signal<Set<string>>(new Set());
  readonly isCheckoutOpen = signal(false);
  readonly currentStep = signal(1);
  readonly selectedAddress = signal<Address | null>(null);
  readonly isPlacingOrder = signal(false);
  readonly orderPlaced = signal(false);
  readonly placedOrderCount = signal(0);
  private hasInitialisedSelection = false;

  readonly selectedItems = computed(() =>
    this.items().filter((item) => this.selectedProductIds().has(item.productId)),
  );
  readonly selectedQuantity = computed(() =>
    this.selectedItems().reduce((total, item) => total + item.quantity, 0),
  );
  readonly subtotal = computed(() =>
    this.selectedItems().reduce((total, item) => total + item.price * item.quantity, 0),
  );
  readonly allSelected = computed(
    () => this.items().length > 0 && this.selectedProductIds().size === this.items().length,
  );
  readonly hasPendingItemUpdates = computed(() => this.updatingProductIds().size > 0);

  ngOnInit(): void {
    this.loadCart();
  }

  loadCart(): void {
    this.isLoading.set(true);
    this.cartService
      .getMyCart()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (items) => {
          this.items.set(items);
          const availableIds = new Set(items.map((item) => item.productId));
          if (!this.hasInitialisedSelection) {
            this.selectedProductIds.set(availableIds);
            this.hasInitialisedSelection = true;
          } else {
            this.selectedProductIds.update(
              (selected) => new Set([...selected].filter((id) => availableIds.has(id))),
            );
          }
        },
        error: (error) => this.showError(error, 'Unable to load your cart.'),
      });
  }

  toggleAll(): void {
    this.selectedProductIds.set(
      this.allSelected() ? new Set() : new Set(this.items().map((item) => item.productId)),
    );
  }

  toggleItem(productId: string): void {
    this.selectedProductIds.update((selected) => {
      const next = new Set(selected);
      next.has(productId) ? next.delete(productId) : next.add(productId);
      return next;
    });
  }

  increase(item: CartItemResponse): void {
    this.updateItem(item, this.cartService.increaseItem(item.productId), 'Quantity increased.');
  }

  decrease(item: CartItemResponse): void {
    this.updateItem(
      item,
      this.cartService.decreaseItem(item.productId),
      item.quantity === 1 ? `${item.name} was removed from your cart.` : 'Quantity decreased.',
    );
  }

  remove(item: CartItemResponse): void {
    this.updateItem(
      item,
      this.cartService.removeItem(item.productId),
      `${item.name} was removed from your cart.`,
    );
  }

  clear(): void {
    if (this.isClearing() || this.hasPendingItemUpdates()) return;

    this.isClearing.set(true);
    this.cartService
      .clearCart()
      .pipe(finalize(() => this.isClearing.set(false)))
      .subscribe({
        next: () => {
          this.items.set([]);
          this.selectedProductIds.set(new Set());
          this.toastService.show('Your cart was cleared.', 'success', 3500);
        },
        error: (error) => this.showError(error, 'Unable to clear your cart.'),
      });
  }

  isUpdating(productId: string): boolean {
    return this.updatingProductIds().has(productId);
  }

  imageUrl(item: CartItemResponse): string {
    const imageUrl = item.imageUrls?.[0];
    if (!imageUrl) return 'images/noProductImage.png';
    return imageUrl.startsWith('http') ? imageUrl : `${API_URL}${imageUrl}`;
  }

  private updateItem(
    item: CartItemResponse,
    request: Observable<void>,
    successMessage: string,
  ): void {
    if (this.isUpdating(item.productId)) return;

    this.updatingProductIds.update((ids) => new Set(ids).add(item.productId));
    request
      .pipe(
        finalize(() =>
          this.updatingProductIds.update((ids) => {
            const next = new Set(ids);
            next.delete(item.productId);
            return next;
          }),
        ),
      )
      .subscribe({
        next: () => {
          this.toastService.show(successMessage, 'success', 3500);
          this.loadCart();
        },
        error: (error) => this.showError(error, 'Unable to update this cart item.'),
      });
  }

  private showError(error: any, fallbackMessage: string): void {
    this.toastService.show(error.error?.message || fallbackMessage, 'error', 3500);
  }

  startCheckout(): void {
    this.currentStep.set(1);
    this.orderPlaced.set(false);
    this.isCheckoutOpen.set(true);
  }

  cancelCheckout(): void {
    if (this.isPlacingOrder()) return;
    this.isCheckoutOpen.set(false);
  }

  chooseAddress(address: Address | null): void {
    this.selectedAddress.set(address);
  }

  continueToReview(): void {
    if (!this.selectedAddress()) {
      this.toastService.show('Choose a delivery address to continue.', 'error', 3500);
      return;
    }
    this.currentStep.set(2);
  }

  returnToShipping(): void {
    this.currentStep.set(1);
  }

  continueToConfirmation(): void {
    if (!this.selectedAddress() || this.selectedItems().length === 0) {
      this.toastService.show('Your delivery address and products are required.', 'error', 3500);
      return;
    }
    this.currentStep.set(3);
  }

  placeOrder(): void {
    const address = this.selectedAddress();
    const selectedItems = this.selectedItems().map(({ productId, name, description, price }) => ({
      productId,
      name,
      description,
      price,
    }));
    if (!address || selectedItems.length === 0 || this.isPlacingOrder()) return;

    this.isPlacingOrder.set(true);
    this.orderService
      .createOrder({ addressId: address.id, selectedItems })
      .pipe(finalize(() => this.isPlacingOrder.set(false)))
      .subscribe({
        next: (orders) => {
          this.placedOrderCount.set(orders.length);
          this.orderPlaced.set(true);
          this.loadCart();
          this.toastService.show('Your order has been placed.', 'success', 3500);
        },
        error: (error) => this.showError(error, 'Unable to place your order. Please try again.'),
      });
  }
}

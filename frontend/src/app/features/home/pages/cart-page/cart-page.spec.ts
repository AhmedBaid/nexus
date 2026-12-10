import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CartService, CartItemResponse } from '../../../../core/services/cart-service/cart.service';
import { OrderService } from '../../../../core/services/order-service/order.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { AddressService } from '../../../../core/services/adresse-service/address.service';
import { CartPage } from './cart-page';

describe('CartPage', () => {
  let component: CartPage;
  let fixture: ComponentFixture<CartPage>;
  let cartService: {
    getMyCart: ReturnType<typeof vi.fn>;
    increaseItem: ReturnType<typeof vi.fn>;
    decreaseItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
    clearCart: ReturnType<typeof vi.fn>;
  };
  let orderService: { createOrder: ReturnType<typeof vi.fn> };
  let toast: { show: ReturnType<typeof vi.fn> };

  const phone: CartItemResponse = {
    productId: 'product-1',
    quantity: 2,
    name: 'Phone',
    description: 'A smart phone',
    price: 500,
    imageUrls: ['/media/images/phone'],
  };
  const book: CartItemResponse = {
    productId: 'product-2',
    quantity: 1,
    name: 'Book',
    description: '',
    price: 20,
    imageUrls: [],
  };
  const address = {
    id: 'address-1',
    fullName: 'Jane Doe',
    phone: '0612345678',
    street: '1 Main Street',
    city: 'Casablanca',
    postalCode: 20200,
    country: 'Morocco',
  };

  beforeEach(async () => {
    cartService = {
      getMyCart: vi.fn().mockReturnValue(of([])),
      increaseItem: vi.fn().mockReturnValue(of(undefined)),
      decreaseItem: vi.fn().mockReturnValue(of(undefined)),
      removeItem: vi.fn().mockReturnValue(of(undefined)),
      clearCart: vi.fn().mockReturnValue(of(undefined)),
    };
    orderService = { createOrder: vi.fn().mockReturnValue(of([{ id: 'order-1' }])) };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CartPage],
      providers: [
        { provide: CartService, useValue: cartService },
        { provide: OrderService, useValue: orderService },
        { provide: ToastService, useValue: toast },
        {
          provide: AddressService,
          useValue: {
            getMyAddresses: vi.fn().mockReturnValue(of([])),
            addAddress: vi.fn(),
            updateAddress: vi.fn(),
            deleteAddress: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CartPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function loadItems(items: CartItemResponse[] = [phone, book]): void {
    cartService.getMyCart.mockReturnValue(of(items));
    component.selectedProductIds.set(new Set(items.map((item) => item.productId)));
    component.loadCart();
    fixture.detectChanges();
  }

  it('creates and loads the cart', () => {
    expect(component).toBeTruthy();
    expect(cartService.getMyCart).toHaveBeenCalled();
    expect(component.items()).toEqual([]);
  });

  it('renders cart items, totals, and image URLs', () => {
    loadItems();

    expect(component.items()).toEqual([phone, book]);
    expect(component.selectedQuantity()).toBe(3);
    expect(component.subtotal()).toBe(1020);
    expect(component.allSelected()).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.item')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.summary').textContent).toContain('1020 MAD');
    expect(fixture.nativeElement.querySelector('.item .desc').textContent).toContain('A smart phone');
    expect(component.imageUrl(phone)).toBe('/api/media/images/phone');
    expect(component.imageUrl(book)).toBe('images/noProductImage.png');
    expect(component.imageUrl({ ...phone, imageUrls: ['https://cdn.test/phone.png'] }))
      .toBe('https://cdn.test/phone.png');
  });

  it('reloads the cart and keeps only still-available selections', () => {
    loadItems();
    component.toggleItem('product-2');
    expect(component.selectedProductIds()).toEqual(new Set(['product-1']));

    loadItems([phone]);

    expect(component.items()).toEqual([phone]);
    expect(component.selectedProductIds()).toEqual(new Set(['product-1']));
  });

  it('toggles all items and individual selections', () => {
    loadItems();
    component.toggleAll();
    expect(component.selectedProductIds()).toEqual(new Set());
    expect(component.allSelected()).toBe(false);

    component.toggleAll();
    expect(component.selectedProductIds()).toEqual(new Set(['product-1', 'product-2']));

    component.toggleItem('product-1');
    expect(component.selectedProductIds()).toEqual(new Set(['product-2']));
    component.toggleItem('product-1');
    expect(component.selectedProductIds()).toEqual(new Set(['product-1', 'product-2']));
  });

  it('increases, decreases, and removes items', () => {
    loadItems();

    component.increase(phone);
    expect(cartService.increaseItem).toHaveBeenCalledWith('product-1');
    expect(toast.show).toHaveBeenCalledWith('Quantity increased.', 'success', 3500);

    component.decrease(phone);
    expect(cartService.decreaseItem).toHaveBeenCalledWith('product-1');
    expect(toast.show).toHaveBeenCalledWith('Quantity decreased.', 'success', 3500);

    component.decrease(book);
    expect(toast.show).toHaveBeenCalledWith('Book was removed from your cart.', 'success', 3500);

    component.remove(phone);
    expect(cartService.removeItem).toHaveBeenCalledWith('product-1');
    expect(toast.show).toHaveBeenCalledWith('Phone was removed from your cart.', 'success', 3500);
  });

  it('ignores duplicate updates and reports update failures', () => {
    loadItems();
    component.updatingProductIds.set(new Set(['product-1']));
    expect(component.hasPendingItemUpdates()).toBe(true);
    expect(component.isUpdating('product-1')).toBe(true);
    toast.show.mockClear();

    component.increase(phone);
    expect(toast.show).not.toHaveBeenCalled();
    expect(component.updatingProductIds()).toEqual(new Set(['product-1']));

    component.updatingProductIds.set(new Set());
    cartService.increaseItem.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'update failed' } })),
    );
    component.increase(phone);
    expect(toast.show).toHaveBeenCalledWith('update failed', 'error', 3500);

    cartService.increaseItem.mockReturnValueOnce(throwError(() => ({})));
    component.increase(phone);
    expect(toast.show).toHaveBeenCalledWith('Unable to update this cart item.', 'error', 3500);
  });

  it('clears the cart and guards against concurrent or pending updates', () => {
    loadItems();
    component.clear();
    expect(cartService.clearCart).toHaveBeenCalled();
    expect(component.items()).toEqual([]);
    expect(toast.show).toHaveBeenCalledWith('Your cart was cleared.', 'success', 3500);

    component.isClearing.set(true);
    component.clear();
    component.isClearing.set(false);
    component.updatingProductIds.set(new Set(['product-1']));
    component.clear();
    expect(cartService.clearCart).toHaveBeenCalledTimes(1);

    component.updatingProductIds.set(new Set());
    cartService.clearCart.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'clear failed' } })),
    );
    component.clear();
    expect(toast.show).toHaveBeenCalledWith('clear failed', 'error', 3500);

    cartService.clearCart.mockReturnValueOnce(throwError(() => ({})));
    component.clear();
    expect(toast.show).toHaveBeenCalledWith('Unable to clear your cart.', 'error', 3500);
  });

  it('reports cart load failures', () => {
    cartService.getMyCart.mockReturnValueOnce(throwError(() => ({ error: { message: 'load failed' } })));
    component.loadCart();
    expect(toast.show).toHaveBeenCalledWith('load failed', 'error', 3500);

    cartService.getMyCart.mockReturnValueOnce(throwError(() => ({})));
    component.loadCart();
    expect(toast.show).toHaveBeenCalledWith('Unable to load your cart.', 'error', 3500);
  });

  it('moves through the checkout steps and validates the required data', () => {
    loadItems();
    component.startCheckout();
    expect(component.currentStep()).toBe(1);
    expect(component.isCheckoutOpen()).toBe(true);

    component.continueToReview();
    expect(toast.show).toHaveBeenCalledWith('Choose a delivery address to continue.', 'error', 3500);
    expect(component.currentStep()).toBe(1);

    component.chooseAddress(address);
    expect(component.selectedAddress()).toEqual(address);
    component.continueToReview();
    expect(component.currentStep()).toBe(2);

    component.returnToShipping();
    expect(component.currentStep()).toBe(1);

    component.selectedProductIds.set(new Set());
    component.continueToConfirmation();
    expect(toast.show).toHaveBeenCalledWith(
      'Your delivery address and products are required.', 'error', 3500);
    expect(component.currentStep()).toBe(1);

    component.selectedProductIds.set(new Set(['product-1', 'product-2']));
    component.continueToConfirmation();
    expect(component.currentStep()).toBe(3);
  });

  it('places an order and renders the success confirmation', () => {
    loadItems();
    component.chooseAddress(address);
    component.startCheckout();
    component.continueToReview();
    component.continueToConfirmation();
    fixture.detectChanges();

    component.placeOrder();
    fixture.detectChanges();

    expect(orderService.createOrder).toHaveBeenCalledWith({
      addressId: 'address-1',
      selectedItems: [
        { productId: 'product-1', name: 'Phone', description: 'A smart phone', price: 500 },
        { productId: 'product-2', name: 'Book', description: '', price: 20 },
      ],
    });
    expect(component.orderPlaced()).toBe(true);
    expect(component.placedOrderCount()).toBe(1);
    expect(toast.show).toHaveBeenCalledWith('Your order has been placed.', 'success', 3500);
    expect(fixture.nativeElement.querySelector('.order-success').textContent)
      .toContain('Your order is now being prepared');
  });

  it('reports order failures and ignores incomplete orders', () => {
    loadItems();
    component.placeOrder();
    expect(orderService.createOrder).not.toHaveBeenCalled();

    component.chooseAddress(address);
    component.selectedProductIds.set(new Set());
    component.placeOrder();
    expect(orderService.createOrder).not.toHaveBeenCalled();

    component.selectedProductIds.set(new Set(['product-1']));
    orderService.createOrder.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'order failed' } })),
    );
    component.placeOrder();
    expect(toast.show).toHaveBeenCalledWith('order failed', 'error', 3500);

    orderService.createOrder.mockReturnValueOnce(throwError(() => ({})));
    component.placeOrder();
    expect(toast.show).toHaveBeenCalledWith('Unable to place your order. Please try again.', 'error', 3500);
  });

  it('shows the refresh-cart message when selected products have changed', () => {
    loadItems();
    component.chooseAddress(address);
    orderService.createOrder.mockReturnValueOnce(
      throwError(() => ({
        error: { message: 'there is some update on your selected products , please refresh cart' },
      })),
    );

    component.placeOrder();

    expect(toast.show).toHaveBeenCalledWith(
      'there is some update on your selected products , please refresh cart',
      'error',
      3500,
    );
    expect(component.orderPlaced()).toBe(false);
  });

  it('guards checkout cancellation while placing an order', () => {
    component.startCheckout();
    component.isPlacingOrder.set(true);
    component.cancelCheckout();
    expect(component.isCheckoutOpen()).toBe(true);

    component.isPlacingOrder.set(false);
    component.cancelCheckout();
    expect(component.isCheckoutOpen()).toBe(false);
  });

  it('renders the review step with the selected address and products', () => {
    loadItems();
    component.chooseAddress(address);
    component.startCheckout();
    component.continueToReview();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.review-address').textContent).toContain('Jane Doe');
    expect(fixture.nativeElement.querySelectorAll('.review-product')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.review-total').textContent).toContain('1020 MAD');
  });

  it('renders the confirmation step with and without an address', () => {
    loadItems();
    component.startCheckout();
    component.currentStep.set(3);
    component.selectedAddress.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirmation-address')).toBeNull();

    component.selectedAddress.set(address);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirmation-address').textContent)
      .toContain('Jane Doe, Casablanca');
  });

  it('renders plural order success copy', () => {
    component.orderPlaced.set(true);
    component.placedOrderCount.set(2);
    component.isCheckoutOpen.set(true);
    component.currentStep.set(3);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.order-success').textContent)
      .toContain('Your orders are now being prepared');
  });
});

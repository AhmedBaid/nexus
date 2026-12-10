import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ActivatedRoute } from '@angular/router';
import { ProfilePage } from './profile-page';
import { UserService } from '../../../../core/services/user-service/user.service';
import { MediaService } from '../../../../core/services/media-service/media.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { AddressService } from '../../../../core/services/adresse-service/address.service';
import { CartService } from '../../../../core/services/cart-service/cart.service';
import { OrderService } from '../../../../core/services/order-service/order.service';
import { ProductService } from '../../../../core/services/product-service/product.service';
import { Filevalidator } from '../../../../core/utils/getRealMimeType';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let userService: any;
  let mediaService: any;
  let toast: { show: ReturnType<typeof vi.fn> };
  let addressService: any;
  let cartService: any;
  let orderService: any;

  beforeEach(async () => {
    userService = {
      currentUser: signal<any>({ avatar: 'avatar.jpg' }),
    };
    mediaService = {
      mediaItems: signal<any[]>([]),
      serveMediaLocaly: vi.fn().mockReturnValue('blob-preview'),
      removeFiles: vi.fn(),
      UploadMedia: vi.fn().mockReturnValue(of({ MediaId: 'new-avatar.jpg' })),
    };
    toast = { show: vi.fn() };
    addressService = {
      getMyAddresses: vi.fn().mockReturnValue(of([])),
      addAddress: vi.fn().mockReturnValue(of({ id: 'address-1' })),
    };
    cartService = {
      getMyCart: vi.fn().mockReturnValue(of([])),
      addItem: vi.fn().mockReturnValue(of(undefined)),
      increaseItem: vi.fn().mockReturnValue(of(undefined)),
      decreaseItem: vi.fn().mockReturnValue(of(undefined)),
    };
    orderService = {
      createOrder: vi.fn().mockReturnValue(of([])),
      cancelClientOrder: vi.fn().mockReturnValue(of(undefined)),
      getClientOrders: vi.fn().mockReturnValue(of([])),
      getSellerOrders: vi.fn().mockReturnValue(of([])),
      getSellerAnalytics: vi.fn().mockReturnValue(
        of({
          totalRevenue: 0,
          totalOrders: 0,
          totalProductsSold: 0,
          totalPendingOrders: 0,
          totalConfirmedOrders: 0,
          totalProcessingOrders: 0,
          totalDeliveredOrders: 0,
          totalCancelledOrders: 0,
          cancellationRate: 0,
          topFiveSellingProducts: [],
          topFiveSellingCategories: [],
        }),
      ),
      getClientAnalytics: vi.fn().mockReturnValue(
        of({
          totalSpent: 0,
          totalOrders: 0,
          totalFulfillmentOrders: 0,
          totalProductsPurchased: 0,
          totalPendingOrders: 0,
          totalConfirmedOrders: 0,
          totalProcessingOrders: 0,
          totalDeliveredOrders: 0,
          totalCancelledOrders: 0,
          topFivePurchasedProducts: [],
          topFiveFavoriteCategories: [],
        }),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        { provide: UserService, useValue: userService },
        { provide: MediaService, useValue: mediaService },
        { provide: ToastService, useValue: toast },
        { provide: AddressService, useValue: addressService },
        { provide: CartService, useValue: cartService },
        { provide: OrderService, useValue: orderService },
        {
          provide: ProductService,
          useValue: {
            products: signal<any[]>([]),
            allProducts: signal<any[]>([]),
            getMyProducts: vi.fn().mockReturnValue(of({ content: [], page: { totalPages: 1 } })),
            updateProduct: vi.fn(),
            deleteProduct: vi.fn(),
            deleteImage: vi.fn(),
            uploadImages: vi.fn(),
          },
        },
        { provide: Filevalidator, useValue: { validateRealMimeType: vi.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads seller sales and calculates status shares from all orders', () => {
    userService.currentUser.set({ role: 'SELLER' });
    orderService.getSellerAnalytics.mockReturnValue(
      of({
        totalRevenue: 35,
        totalOrders: 4,
        totalProductsSold: 4,
        totalPendingOrders: 1,
        totalConfirmedOrders: 0,
        totalProcessingOrders: 0,
        totalDeliveredOrders: 2,
        totalCancelledOrders: 1,
        cancellationRate: 25,
        topFiveSellingProducts: [
          {
            productId: 'product-1',
            productName: 'Product',
            description: null,
            images: [],
            quantitySold: 3,
            totalRevenue: 35,
          },
        ],
        topFiveSellingCategories: ['Electronics', 'Fashion'],
      }),
    );

    component.selectTab('sales-analytics');

    expect(orderService.getSellerAnalytics).toHaveBeenCalled();
    expect(component.sellerStatusDistribution()).toEqual([
      { status: 'DELIVERED', label: 'Delivered', count: 2, percentage: 50 },
      { status: 'PENDING', label: 'Pending', count: 1, percentage: 25 },
      { status: 'CONFIRMED', label: 'Confirmed', count: 0, percentage: 0 },
      { status: 'PROCESSING', label: 'Processing', count: 0, percentage: 0 },
      { status: 'CANCELLED', label: 'Cancelled', count: 1, percentage: 25 },
    ]);
    expect(component.sellerAnalyticsSummary()).toEqual({
      totalOrders: 4,
      revenue: 35,
      productsSold: 4,
      cancellationRate: 25,
    });
    expect(component.topSellingProducts()[0].quantitySold).toBe(3);
    expect(component.topSellingCategories()).toEqual(['Electronics', 'Fashion']);
    fixture.detectChanges();
    const analyticsGrid = fixture.nativeElement.querySelector('.sales-analytics-grid') as HTMLElement;
    expect(Array.from(analyticsGrid.children).map((panel) => panel.getAttribute('aria-labelledby'))).toEqual([
      'sales-status-title',
      'top-products-title',
      'top-categories-title',
    ]);
    expect(fixture.nativeElement.querySelector('[aria-labelledby="top-categories-title"]').textContent)
      .toContain('Electronics');
    expect(fixture.nativeElement.querySelector('[aria-labelledby="top-categories-title"]').textContent)
      .toContain('Fashion');
  });

  it('fetches and renders customer analytics using the seller analytics layout', () => {
    userService.currentUser.set({ role: 'CLIENT' });
    orderService.getClientAnalytics.mockReturnValue(
      of({
        totalSpent: 42,
        totalOrders: 1,
        totalFulfillmentOrders: 2,
        totalProductsPurchased: 3,
        totalPendingOrders: 1,
        totalConfirmedOrders: 0,
        totalProcessingOrders: 0,
        totalDeliveredOrders: 1,
        totalCancelledOrders: 0,
        topFivePurchasedProducts: [
          {
            productId: 'product-1',
            productName: 'Keyboard',
            description: null,
            images: [],
            quantityPurchased: 3,
            totalSpent: 42,
          },
        ],
        topFiveFavoriteCategories: ['Electronics'],
      }),
    );

    component.selectTab('customer-analytics');

    expect(orderService.getClientAnalytics).toHaveBeenCalledOnce();
    expect(component.clientStatusDistribution()).toEqual([
      { status: 'DELIVERED', label: 'Delivered', count: 1, percentage: 50 },
      { status: 'PENDING', label: 'Pending', count: 1, percentage: 50 },
      { status: 'CONFIRMED', label: 'Confirmed', count: 0, percentage: 0 },
      { status: 'PROCESSING', label: 'Processing', count: 0, percentage: 0 },
      { status: 'CANCELLED', label: 'Cancelled', count: 0, percentage: 0 },
    ]);
    expect(component.analyticsTopProducts()[0]).toMatchObject({
      productName: 'Keyboard',
      quantity: 3,
      quantityLabel: 'purchased',
      amount: 42,
    });
    expect(component.analyticsTopCategories()).toEqual(['Electronics']);

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.analytics-layout')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#top-products-title').textContent)
      .toContain('purchased');
    expect(fixture.nativeElement.querySelector('#top-categories-title').textContent)
      .toContain('favorite');
    expect(fixture.nativeElement.querySelector('[aria-labelledby="top-categories-title"]').textContent)
      .toContain('Electronics');
  });

  it('returns avatar URL and default avatar', () => {
    expect(component.getAvatarUrl()).toBe('/api/media/images/avatar.jpg');

    userService.currentUser.set(null);
    expect(component.getAvatarUrl()).toBe('images/AvatarMaker.png');
  });

  it('sets a local avatar preview', () => {
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });

    component.onUpdateAvatar({ target: input } as unknown as Event);

    expect(component.newAvatarUrl()).toBe('blob-preview');
  });

  it('deletes the new avatar', () => {
    component.createForm.controls.media.setErrors({ invalidMedia: true });
    component.onDeleteNewAvatar();

    expect(component.newAvatarUrl()).toBeNull();
    expect(mediaService.removeFiles).toHaveBeenCalled();
    expect(component.createForm.untouched).toBe(true);
  });

  it('ignores empty selections and rejects invalid image files', () => {
    component.onUpdateAvatar({ target: { files: [] } } as any);
    expect(mediaService.serveMediaLocaly).not.toHaveBeenCalled();

    const invalid = new File(['image'], 'avatar.bmp', { type: 'image/bmp' });
    component.onUpdateAvatar({ target: { files: [invalid] } } as any);

    expect(component.media?.errors).toEqual({ invalidMedia: true });
    expect(component.media?.touched).toBe(true);
    expect(mediaService.serveMediaLocaly).not.toHaveBeenCalled();
  });

  it('clears touched state before accepting a valid replacement', () => {
    component.createForm.controls.media.setErrors({ previous: true });
    component.createForm.controls.media.markAsTouched();
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });

    component.onUpdateAvatar({ target: { files: [file] } } as any);

    expect(component.createForm.untouched).toBe(true);
    expect(component.newAvatarUrl()).toBe('blob-preview');
  });

  it('uploads the avatar and updates the current user', () => {
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });
    mediaService.mediaItems.set([{ file, previewUrl: 'blob:avatar' }]);

    component.oneSubmit();

    expect(mediaService.UploadMedia).toHaveBeenCalled();
    const form = mediaService.UploadMedia.mock.calls[0][0] as FormData;
    expect(form.get('file')).toBe(file);
    expect(userService.currentUser()?.avatar).toBe('new-avatar.jpg');
    expect(component.newAvatarUrl()).toBeNull();
    expect(mediaService.removeFiles).toHaveBeenCalled();
  });

  it('reports avatar upload failures', () => {
    mediaService.mediaItems.set([{ file: new File(['image'], 'avatar.png') }]);
    mediaService.UploadMedia.mockReturnValue(
      throwError(() => ({ error: { message: 'upload failed' } })),
    );

    component.oneSubmit();

    expect(toast.show).toHaveBeenCalledWith('upload failed', 'error', 3500);
  });

  it('clears selected media when destroyed', () => {
    component.ngOnDestroy();
    expect(mediaService.removeFiles).toHaveBeenCalled();
  });

  it('reorders the previous items using the original address and create-order endpoint', () => {
    const address = {
      id: 'address-1',
      fullName: 'Customer',
      phone: '123456789',
      street: '1 Main St',
      city: 'Town',
      postalCode: 12345,
      country: 'Country',
    };
    addressService.getMyAddresses.mockReturnValue(of([address]));
    cartService.getMyCart
      .mockReturnValueOnce(of([]))
      .mockReturnValueOnce(of([{
        productId: 'product-1',
        quantity: 2,
        name: 'Product',
        description: '',
        price: 10,
        imageUrls: [],
      }]));

    component.redoOrder([
      {
        id: 'order-1',
        orderGroupId: 'group-1',
        totalPrice: 20,
        status: 'DELIVERED',
        items: [
          {
            productId: 'product-1',
            productName: 'Product',
            productImage: [],
            quantity: 2,
            price: 10,
          },
        ],
        shippingAddress: address,
      },
    ]);

    expect(cartService.addItem).toHaveBeenCalledWith('product-1');
    expect(cartService.increaseItem).toHaveBeenCalledWith('product-1');
    expect(orderService.createOrder).toHaveBeenCalledWith({
      addressId: 'address-1',
      selectedItems: [{
        productId: 'product-1',
        name: 'Product',
        description: '',
        price: 10,
      }],
    });
    expect(addressService.addAddress).not.toHaveBeenCalled();
    expect(toast.show).toHaveBeenCalledWith('Your order has been placed again.', 'success', 3500);
  });

  function shippingAddress() {
    return {
      fullName: 'Customer',
      phone: '123456789',
      street: '1 Main St',
      city: 'Town',
      postalCode: 12345,
      country: 'Country',
    };
  }

  function order(overrides: any = {}) {
    return {
      id: 'order-1',
      orderGroupId: 'group-1',
      totalPrice: 20,
      status: 'DELIVERED',
      items: [{
        productId: 'product-1',
        productName: 'Product',
        productImage: ['/media/images/product-1'],
        quantity: 2,
        price: 10,
      }],
      shippingAddress: shippingAddress(),
      ...overrides,
    };
  }

  it('renders the default address tab for clients', () => {
    expect(component.isSeller).toBe(false);
    expect(component.activeTab()).toBe('addresses');
    expect(fixture.nativeElement.querySelector('app-address-panel')).not.toBeNull();
  });

  it('renders the seller products dashboard and tabs', () => {
    userService.currentUser.set({ role: 'SELLER', name: 'Seller' });
    component.selectTab('products');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-dashboard-page')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.profile-tabs button')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.profile-section').classList.contains('analytics-layout'))
      .toBe(false);
  });

  it('renders client order groups and opens order details dialogs', () => {
    userService.currentUser.set({ role: 'CLIENT' });
    const first = order({ id: 'order-aaaa1111', status: 'DELIVERED' });
    const second = order({ id: 'order-bbbb2222', status: 'PENDING', totalPrice: 10 });
    orderService.getClientOrders.mockReturnValue(of([[first, second]]));

    component.selectTab('order-tracking');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.order-group-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.order-group-header').textContent)
      .toContain('2 seller orders');
    expect(fixture.nativeElement.querySelector('.order-group-header').textContent)
      .toContain('30 MAD');
    expect(fixture.nativeElement.querySelectorAll('.sub-order')).toHaveLength(2);

    (fixture.nativeElement.querySelector('.sub-order .order-view') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-dialog').textContent).toContain('Order #order-aa');

    (fixture.nativeElement.querySelector('.order-dialog-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.order-dialog')).toBeNull();

    (fixture.nativeElement.querySelector('.client-order-actions .order-action-secondary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.shipping-address-dialog').textContent)
      .toContain('1 Main St');
  });

  it('renders seller order management, filters, and order dialogs', () => {
    userService.currentUser.set({ role: 'SELLER' });
    const pending = order({ id: 'order-pending', status: 'PENDING', orderGroupId: 'group-pending' });
    const delivered = order({ id: 'order-delivered', status: 'DELIVERED', orderGroupId: 'group-delivered' });
    orderService.getSellerOrders.mockReturnValue(of([pending, delivered]));

    component.selectTab('order-management');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.order-card')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.order-status-filter')).not.toBeNull();

    component.setSellerOrderStatus({ target: { value: 'PENDING' } } as any);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.order-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.order-card').textContent).toContain('PENDING');

    (fixture.nativeElement.querySelector('.order-view') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.viewingOrder()).toEqual(pending);

    component.viewingOrder.set(null);
    (fixture.nativeElement.querySelector('.seller-shipping-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.viewingShippingAddress()).toEqual(shippingAddress());

    component.setSellerOrderStatus({ target: { value: 'CANCELLED' } } as any);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.orders-empty').textContent)
      .toContain('No matching orders');

    component.showOrderAction('manage');
    expect(toast.show).toHaveBeenCalledWith('Order management will be available soon.', 'info', 3500);
  });

  it('renders empty seller order lists and guards repeated loads', () => {
    userService.currentUser.set({ role: 'SELLER' });
    orderService.getSellerOrders.mockReturnValue(of([]));

    component.selectTab('order-management');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.orders-empty').textContent).toContain('No orders yet');

    orderService.getSellerOrders.mockClear();
    component.isLoadingOrders.set(true);
    component.loadOrders();
    expect(orderService.getSellerOrders).not.toHaveBeenCalled();
  });

  it('reports order loading failures for sellers and clients', () => {
    userService.currentUser.set({ role: 'SELLER' });
    orderService.getSellerOrders.mockReturnValue(
      throwError(() => ({ error: { message: 'seller orders failed' } })),
    );
    component.loadOrders();
    expect(toast.show).toHaveBeenCalledWith('seller orders failed', 'error', 3500);

    userService.currentUser.set({ role: 'CLIENT' });
    orderService.getClientOrders.mockReturnValue(throwError(() => ({})));
    component.loadOrders();
    expect(toast.show).toHaveBeenCalledWith('Unable to load your orders.', 'error', 3500);
  });

  it('renders analytics loading, empty, and error states', () => {
    userService.currentUser.set({ role: 'CLIENT' });
    const analytics = new Subject<any>();
    orderService.getClientAnalytics.mockReturnValue(analytics);

    component.selectTab('customer-analytics');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.orders-state').textContent)
      .toContain('Loading your analytics');

    analytics.next({
      totalSpent: 0,
      totalOrders: 0,
      totalFulfillmentOrders: 0,
      totalProductsPurchased: 0,
      totalPendingOrders: 0,
      totalConfirmedOrders: 0,
      totalProcessingOrders: 0,
      totalDeliveredOrders: 0,
      totalCancelledOrders: 0,
      topFivePurchasedProducts: [],
      topFiveFavoriteCategories: [],
    });
    analytics.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.orders-empty').textContent)
      .toContain('No purchase data yet');

    orderService.getClientAnalytics.mockReturnValue(
      throwError(() => ({ error: { message: 'analytics failed' } })),
    );
    component.selectTab('customer-analytics');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
      .toContain('Analytics unavailable');
    expect(toast.show).toHaveBeenCalledWith('analytics failed', 'error', 3500);
  });

  it('cancels client orders and reports cancellation failures', () => {
    const first = order({ id: 'order-1', status: 'PENDING', orderGroupId: 'group-1' });
    component.clientOrderGroups.set([[first]]);

    component.cancelOrder('group-1');

    expect(orderService.cancelClientOrder).toHaveBeenCalledWith('group-1');
    expect(component.clientOrderGroups()[0][0].status).toBe('CANCELLED');
    expect(toast.show).toHaveBeenCalledWith('Order cancelled successfully.', 'success', 3500);

    orderService.cancelClientOrder.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'cancel failed' } })),
    );
    component.cancelOrder('group-1');
    expect(toast.show).toHaveBeenCalledWith('cancel failed', 'error', 3500);

    orderService.cancelClientOrder.mockReturnValueOnce(throwError(() => ({})));
    component.cancelOrder('group-1');
    expect(toast.show).toHaveBeenCalledWith(
      'Unable to cancel the order. Please try again.', 'error', 3500);
  });

  it('reorders with a new address and adjusts the cart down', () => {
    addressService.getMyAddresses.mockReturnValue(of([]));
    addressService.addAddress.mockReturnValue(of({ id: 'new-address' }));
    cartService.getMyCart.mockReturnValue(of([{
      productId: 'product-1', quantity: 3, name: 'Product', description: '',
      price: 10, imageUrls: [],
    }]));
    orderService.createOrder.mockReturnValue(of([order({ id: 'new-order' })]));

    component.redoOrder([order()]);

    expect(addressService.addAddress).toHaveBeenCalledWith({
      fullName: 'Customer',
      phone: '123456789',
      street: '1 Main St',
      city: 'Town',
      postalCode: 12345,
      country: 'Country',
    });
    expect(cartService.decreaseItem).toHaveBeenCalledWith('product-1');
    expect(orderService.createOrder).toHaveBeenCalledWith({
      addressId: 'new-address',
      selectedItems: [{
        productId: 'product-1',
        name: 'Product',
        description: '',
        price: 10,
      }],
    });
    expect(component.clientOrderGroups()[0][0].id).toBe('new-order');
  });

  it('ignores empty reorders and reports reorder failures', () => {
    component.redoOrder([]);
    component.redoOrder([order({ items: [] })]);
    expect(toast.show).toHaveBeenCalledWith('This order has no products to reorder.', 'error', 3500);

    component.redoingOrderGroupId.set('group-1');
    component.redoOrder([order()]);
    component.redoingOrderGroupId.set(null);

    addressService.getMyAddresses.mockReturnValue(of([]));
    addressService.addAddress.mockReturnValue(of({ id: 'new-address' }));
    cartService.getMyCart.mockReturnValue(of([]));
    orderService.createOrder.mockReturnValue(
      throwError(() => ({ error: { message: 'redo failed' } })),
    );
    component.redoOrder([order()]);
    expect(toast.show).toHaveBeenCalledWith('redo failed', 'error', 3500);

    orderService.createOrder.mockReturnValue(throwError(() => ({})));
    component.redoOrder([order()]);
    expect(toast.show).toHaveBeenCalledWith(
      'Unable to redo this order. The cart may have been updated; review it before retrying.',
      'error',
      3500,
    );
  });

  it('renders avatar previews and invalid media feedback', () => {
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });
    mediaService.mediaItems.set([{ file, previewUrl: 'blob:avatar' }]);
    component.newAvatarUrl.set('blob:new-avatar');
    component.createForm.controls.media.setErrors({ invalidMedia: true });
    component.createForm.controls.media.markAsTouched();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img[alt="New avatar preview"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Allowed media formats');

    (fixture.nativeElement.querySelector('[title="Remove new image"]') as HTMLButtonElement).click();
    expect(component.newAvatarUrl()).toBeNull();
    expect(mediaService.removeFiles).toHaveBeenCalled();
  });

  it('renders the seller avatar actions based on media selection', () => {
    userService.currentUser.set({ role: 'SELLER' });
    component.selectTab('products');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Update Avatar');

    mediaService.mediaItems.set([{ file: new File(['image'], 'avatar.png'), previewUrl: 'blob:avatar' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Save Avatar');
  });

  it('loads the analytics matching the current user role', () => {
    const sellerLoad = vi.spyOn(component, 'loadSellerAnalytics');
    const clientLoad = vi.spyOn(component, 'loadClientAnalytics');

    userService.currentUser.set({ role: 'SELLER' });
    component.loadActiveAnalytics();
    expect(sellerLoad).toHaveBeenCalled();

    userService.currentUser.set({ role: 'CLIENT' });
    component.loadActiveAnalytics();
    expect(clientLoad).toHaveBeenCalled();
  });

  it('exposes order group helpers and product images', () => {
    const first = order({ totalPrice: 20 });
    const second = order({ id: 'order-2', totalPrice: 10 });

    expect(component.groupTotal([first, second])).toBe(30);
    expect(component.groupItemCount([first, second])).toBe(4);
    expect(component.shippingLine(shippingAddress()))
      .toBe('1 Main St, Town, 12345, Country');
    expect(component.productImage(['/media/images/product-1']))
      .toBe('/api/media/images/product-1');
    expect(component.productImage(null)).toBe('images/noProductImage.png');
  });

});

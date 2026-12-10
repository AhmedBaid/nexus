import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../const/variables';
import { OrderService } from './order.service';

describe('OrderService', () => {
  let service: OrderService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OrderService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates an order with the selected address and products', () => {
    const requestBody = {
      addressId: 'address-1',
      selectedItems: [{
        productId: 'product-1',
        name: 'Phone',
        description: 'A smart phone',
        price: 500,
      }],
    };

    service.createOrder(requestBody).subscribe();

    const request = httpTesting.expectOne(`${API_URL}/order/create`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(requestBody);
    request.flush([]);
  });

  it('fetches client orders and individual client orders', () => {
    service.getClientOrders().subscribe();
    const clientOrders = httpTesting.expectOne(`${API_URL}/order/client`);
    expect(clientOrders.request.method).toBe('GET');
    clientOrders.flush([]);

    service.getClientOrder('order-1').subscribe();
    const clientOrder = httpTesting.expectOne(`${API_URL}/order/client/order-1`);
    expect(clientOrder.request.method).toBe('GET');
    clientOrder.flush({ id: 'order-1' });
  });

  it('fetches seller orders, individual seller orders, and seller analytics', () => {
    service.getSellerOrders().subscribe();
    const sellerOrders = httpTesting.expectOne(`${API_URL}/order/seller`);
    expect(sellerOrders.request.method).toBe('GET');
    sellerOrders.flush([]);

    service.getSellerOrder('order-2').subscribe();
    const sellerOrder = httpTesting.expectOne(`${API_URL}/order/seller/order-2`);
    expect(sellerOrder.request.method).toBe('GET');
    sellerOrder.flush({ id: 'order-2' });

    service.getSellerAnalytics().subscribe();
    const sellerAnalytics = httpTesting.expectOne(`${API_URL}/analytics/seller`);
    expect(sellerAnalytics.request.method).toBe('GET');
    sellerAnalytics.flush({ totalRevenue: 0, topFiveSellingCategories: [] });
  });

  it('advances seller order status and cancels a client checkout', () => {
    service.advanceSellerOrderStatus('order-3').subscribe();
    const advance = httpTesting.expectOne(`${API_URL}/order/seller/order-3/status`);
    expect(advance.request.method).toBe('POST');
    expect(advance.request.body).toBeNull();
    advance.flush(null);

    service.cancelClientOrder('checkout-1').subscribe();
    const cancel = httpTesting.expectOne(`${API_URL}/order/client/checkout-1/cancel`);
    expect(cancel.request.method).toBe('POST');
    expect(cancel.request.body).toBeNull();
    cancel.flush(null);
  });

  it('fetches client analytics from the analytics endpoint', () => {
    service.getClientAnalytics().subscribe();

    const request = httpTesting.expectOne(`${API_URL}/analytics/client`);
    expect(request.request.method).toBe('GET');
    request.flush({ totalSpent: 0, topFiveFavoriteCategories: [] });
  });
});

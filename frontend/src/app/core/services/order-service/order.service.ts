import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../const/variables';

export interface CreateOrderRequest {
  addressId: string;
  selectedItems: SelectedProduct[];
}

export interface SelectedProduct {
  productId: string;
  name: string;
  description: string;
  price: number;
}

export interface Order {
  id: string;
  orderGroupId: string;
  totalPrice: number;
  status: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  createdAt?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  category?: string | null;
  productImage: string[];
  quantity: number;
  price: number;
}

export interface SellerTopSellingProduct {
  productId: string;
  productName: string;
  description: string | null;
  images: string[] | null;
  quantitySold: number;
  totalRevenue: number;
}

export interface SellerAnalytics {
  totalRevenue: number;
  totalOrders: number;
  totalProductsSold: number;
  totalPendingOrders: number;
  totalConfirmedOrders: number;
  totalProcessingOrders: number;
  totalDeliveredOrders: number;
  totalCancelledOrders: number;
  cancellationRate: number;
  topFiveSellingProducts: SellerTopSellingProduct[];
  topFiveSellingCategories: string[];
}

export interface ClientTopPurchasedProduct {
  productId: string;
  productName: string;
  description: string | null;
  images: string[] | null;
  quantityPurchased: number;
  totalSpent: number;
}

export interface ClientAnalytics {
  totalSpent: number;
  totalOrders: number;
  totalFulfillmentOrders: number;
  totalProductsPurchased: number;
  totalPendingOrders: number;
  totalConfirmedOrders: number;
  totalProcessingOrders: number;
  totalDeliveredOrders: number;
  totalCancelledOrders: number;
  topFivePurchasedProducts: ClientTopPurchasedProduct[];
  topFiveFavoriteCategories: string[];
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  postalCode: number;
  country: string;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  createOrder(request: CreateOrderRequest): Observable<Order[]> {
    return this.http.post<Order[]>(`${API_URL}/order/create`, request);
  }

  getClientOrders(): Observable<Order[][]> {
    return this.http.get<Order[][]>(`${API_URL}/order/client`);
  }

  getClientOrder(orderId: string): Observable<Order> {
    return this.http.get<Order>(`${API_URL}/order/client/${(orderId)}`);
  }

  getSellerOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${API_URL}/order/seller`);
  }

  getSellerAnalytics(): Observable<SellerAnalytics> {
    return this.http.get<SellerAnalytics>(`${API_URL}/analytics/seller`);
  }

  getClientAnalytics(): Observable<ClientAnalytics> {
    return this.http.get<ClientAnalytics>(`${API_URL}/analytics/client`);
  }

  getSellerOrder(orderId: string): Observable<Order> {
    return this.http.get<Order>(`${API_URL}/order/seller/${orderId}`);
  }

  advanceSellerOrderStatus(orderId: string): Observable<void> {
    return this.http.post<void>(`${API_URL}/order/seller/${orderId}/status`, null);
  }

  cancelClientOrder(groupId: string): Observable<void> {
    return this.http.post<void>(`${API_URL}/order/client/${groupId}/cancel`, null);
  }
}

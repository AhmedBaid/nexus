import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../const/variables';

export interface CartItemResponse {
  productId: string;
  quantity: number;
  name: string;
  description: string;
  price: number;
  imageUrls: string[];
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);

  addItem(productId: string): Observable<void> {
    return this.http.post<void>(`${API_URL}/cart/add/item/${productId}`, {});
  }

  getMyCart(): Observable<CartItemResponse[]> {
    return this.http.get<CartItemResponse[]>(`${API_URL}/cart/my-cart`);
  }

  increaseItem(productId: string): Observable<void> {
    return this.http.put<void>(`${API_URL}/cart/items/${productId}/increase`, {});
  }

  decreaseItem(productId: string): Observable<void> {
    return this.http.put<void>(`${API_URL}/cart/items/${productId}/decrease`, {});
  }

  removeItem(productId: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/cart/remove/${productId}`);
  }

  clearCart(): Observable<void> {
    return this.http.delete<void>(`${API_URL}/cart/clear`);
  }
}

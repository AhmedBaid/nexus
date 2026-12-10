import { DestroyRef, Directive, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, finalize, map, Observable } from 'rxjs';
import { OrderService } from '../../../core/services/order-service/order.service';
import type { Order } from '../../../core/services/order-service/order.service';
import { ToastService } from '../../../core/services/toast-service/toast.service';
import {
  orderItemCount,
  orderItemImage,
  orderStatusLabel,
} from './order-detail-page.utils';

@Directive()
export abstract class OrderDetailPageBase implements OnInit {
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  protected readonly orderService = inject(OrderService);
  protected readonly destroyRef = inject(DestroyRef);
  protected readonly toastService = inject(ToastService);

  readonly order = signal<Order | null>(null);
  readonly isLoading = signal(true);
  protected orderId = '';

  protected abstract readonly ordersRoute: string;
  protected abstract fetchOrder(orderId: string): Observable<Order>;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('orderId')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((orderId) => {
        if (!orderId) {
          this.order.set(null);
          this.isLoading.set(false);
          this.toastService.show('Invalid order ID. Please try again.', 'error');
          void this.router.navigate([this.ordersRoute]);
          return;
        }

        this.orderId = orderId;
        this.loadOrder();
      });
  }

  loadOrder(): void {
    if (!this.orderId) return;

    this.isLoading.set(true);
    this.fetchOrder(this.orderId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (order) => this.order.set(order),
        error: (error) => {
          this.order.set(null);
          this.toastService.show(
            error.error?.message || 'We could not load this order. Please try again.',
            'error',
          );
          void this.router.navigate([this.ordersRoute]);
        },
      });
  }

  isCancelled(order: Order): boolean {
    return order.status === 'CANCELLED';
  }

  productImage(item: Order['items'][number]): string {
    return orderItemImage(item);
  }

  itemCount(order: Order): number {
    return orderItemCount(order);
  }

  statusLabel(status: string): string {
    return orderStatusLabel(status);
  }
}

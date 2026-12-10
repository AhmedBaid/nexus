import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { OrderDetailHeaderComponent } from '../../components/order-detail-header/order-detail-header';
import { OrderDetailsSummaryComponent } from '../../components/order-details-summary/order-details-summary';
import { OrderProgressStepperComponent } from '../../components/order-progress-stepper/order-progress-stepper';
import { OrderDetailPageBase } from '../order-detail-page.base';
import type { Order } from '../../../../core/services/order-service/order.service';
import { createOrderStages } from '../order-detail-page.utils';
import type { OrderStatusStage } from '../order-detail-page.utils';

const NEXT_STATUS: Record<string, { status: OrderStatusStage['status']; label: string }> = {
  PENDING: { status: 'CONFIRMED', label: 'Confirm order' },
  CONFIRMED: { status: 'PROCESSING', label: 'Process order' },
  PROCESSING: { status: 'DELIVERED', label: 'Mark as delivered' },
};

@Component({
  imports: [
    CommonModule,
    RouterLink,
    OrderDetailHeaderComponent,
    OrderDetailsSummaryComponent,
    OrderProgressStepperComponent,
  ],
  selector: 'app-order-management-page',
  styleUrl: './manage-seller-order-page.css',
  templateUrl: './manage-seller-order-page.html',
})
export class OrderManagementPage extends OrderDetailPageBase {
  protected readonly ordersRoute = '/order-management';
  readonly isUpdating = signal(false);

  readonly stages = createOrderStages({
    PENDING: { label: 'Pending', description: 'The customer has placed this order.' },
    CONFIRMED: { label: 'Confirmed', description: 'You have confirmed the order.' },
    PROCESSING: { label: 'Processing', description: 'The items are being prepared.' },
    DELIVERED: { label: 'Delivered', description: 'The order has been delivered.' },
  });

  protected fetchOrder(orderId: string): Observable<Order> {
    return this.orderService.getSellerOrder(orderId);
  }

  advanceStatus(order: Order): void {
    if (this.isUpdating() || !NEXT_STATUS[order.status]) return;

    this.isUpdating.set(true);
    this.orderService
      .advanceSellerOrderStatus(order.id)
      .pipe(finalize(() => this.isUpdating.set(false)))
      .subscribe({
        next: () => {
          const nextStatus = NEXT_STATUS[order.status].status;
          this.order.update((current) => (current ? { ...current, status: nextStatus } : current));
          this.toastService.show(`Order ${nextStatus.toLowerCase()} successfully.`, 'success');
        },
        error: (error) => {
          this.toastService.show(
            error.error?.message || 'Unable to update this order. Please try again.',
            'error',
          );
        },
      });
  }

  nextActionLabel(status: string): string | null {
    return NEXT_STATUS[status]?.label ?? null;
  }
}

import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { OrderDetailHeaderComponent } from '../../components/order-detail-header/order-detail-header';
import { OrderDetailsSummaryComponent } from '../../components/order-details-summary/order-details-summary';
import { OrderProgressStepperComponent } from '../../components/order-progress-stepper/order-progress-stepper';
import { OrderDetailPageBase } from '../order-detail-page.base';
import type { Order } from '../../../../core/services/order-service/order.service';
import { createOrderStages } from '../order-detail-page.utils';

@Component({
  imports: [
    CommonModule,
    RouterLink,
    OrderDetailHeaderComponent,
    OrderDetailsSummaryComponent,
    OrderProgressStepperComponent,
  ],
  selector: 'app-order-tracking-page',
  styleUrl: './track-client-order-page.css',
  templateUrl: './track-client-order-page.html',
})
export class OrderTrackingPage extends OrderDetailPageBase {
  protected readonly ordersRoute = '/order-tracking';

  readonly stages = createOrderStages({
    PENDING: { label: 'Order received', description: 'Your order has been placed.' },
    CONFIRMED: { label: 'Confirmed', description: 'The seller has confirmed your order.' },
    PROCESSING: { label: 'Preparing', description: 'Your items are being prepared.' },
    DELIVERED: { label: 'Delivered', description: 'Your order has arrived.' },
  });

  protected fetchOrder(orderId: string): Observable<Order> {
    return this.orderService.getClientOrder(orderId);
  }
}

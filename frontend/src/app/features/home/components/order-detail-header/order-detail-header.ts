import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { Order } from '../../../../core/services/order-service/order.service';
import { orderItemCount, orderStatusLabel } from '../../pages/order-detail-page.utils';

@Component({
  imports: [CommonModule],
  selector: 'app-order-detail-header',
  styleUrl: './order-detail-header.css',
  templateUrl: './order-detail-header.html',
})
export class OrderDetailHeaderComponent {
  @Input({ required: true }) order!: Order;
  @Input({ required: true }) eyebrow = '';
  @Input({ required: true }) icon = '';
  @Input() showStatusIcon = false;

  itemCount(): number {
    return orderItemCount(this.order);
  }

  statusLabel(status: string): string {
    return orderStatusLabel(status);
  }
}

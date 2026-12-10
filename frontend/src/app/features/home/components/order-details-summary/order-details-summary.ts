import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { Order } from '../../../../core/services/order-service/order.service';
import { orderItemCount, orderItemImage } from '../../pages/order-detail-page.utils';

@Component({
  imports: [CommonModule],
  selector: 'app-order-details-summary',
  styleUrl: './order-details-summary.css',
  templateUrl: './order-details-summary.html',
})
export class OrderDetailsSummaryComponent {
  @Input({ required: true }) order!: Order;
  @Input() addressLabel = 'Delivery address';

  itemCount(): number {
    return orderItemCount(this.order);
  }

  productImage(item: Order['items'][number]): string {
    return orderItemImage(item);
  }
}

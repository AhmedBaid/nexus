import { API_URL } from '../../../core/const/variables';
import type { Order, OrderItem } from '../../../core/services/order-service/order.service';

export interface OrderStatusStage {
  status: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'DELIVERED';
  label: string;
  description: string;
  icon: string;
}

type OrderStatus = OrderStatusStage['status'];
type OrderStageCopy = Record<OrderStatus, Pick<OrderStatusStage, 'label' | 'description'>>;

const ORDER_STAGE_ORDER: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'DELIVERED',
];

const ORDER_STAGE_ICONS: Record<OrderStatus, string> = {
  PENDING: 'fa-receipt',
  CONFIRMED: 'fa-circle-check',
  PROCESSING: 'fa-box-open',
  DELIVERED: 'fa-house-circle-check',
};

export function createOrderStages(copy: OrderStageCopy): OrderStatusStage[] {
  return ORDER_STAGE_ORDER.map((status) => ({
    status,
    ...copy[status],
    icon: ORDER_STAGE_ICONS[status],
  }));
}

export function orderItemCount(order: Pick<Order, 'items'>): number {
  return order.items?.reduce((total, item) => total + item.quantity, 0) ?? 0;
}

export function productImageUrl(images: string[] | null | undefined): string {
  const image = images?.[0];
  if (!image) return 'images/noProductImage.png';
  return image.startsWith('http') ? image : `${API_URL}${image}`;
}

export function orderStatusLabel(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function orderStageNumber(status: string, stages: readonly OrderStatusStage[]): number {
  return stages.findIndex((stage) => stage.status === status) + 1;
}

export function orderItemImage(item: OrderItem): string {
  return productImageUrl(item.productImage);
}

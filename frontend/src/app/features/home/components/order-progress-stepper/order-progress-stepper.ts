import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { orderStageNumber } from '../../pages/order-detail-page.utils';
import type { OrderStatusStage } from '../../pages/order-detail-page.utils';

@Component({
  imports: [CommonModule],
  selector: 'app-order-progress-stepper',
  styleUrl: './order-progress-stepper.css',
  templateUrl: './order-progress-stepper.html',
})
export class OrderProgressStepperComponent {
  @Input({ required: true }) status = '';
  @Input({ required: true }) stages: readonly OrderStatusStage[] = [];

  isComplete(stage: OrderStatusStage): boolean {
    return this.status !== 'CANCELLED'
      && orderStageNumber(this.status, this.stages) > orderStageNumber(stage.status, this.stages);
  }

  isCurrent(stage: OrderStatusStage): boolean {
    return this.status !== 'CANCELLED' && this.status === stage.status;
  }
}

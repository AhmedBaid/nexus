import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { API_URL } from '../../../../core/const/variables';
import { ProductResponse } from '../../../../core/shared/interfaces/Product';
import { UserService } from '../../../../core/services/user-service/user.service';

@Component({
  selector: 'app-product-card',
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
})
export class ProductCardComponent {
  @Input({ required: true }) product!: ProductResponse;
  @Input() editable = false;
  @Input() showAddToCart = false;
  @Output() editRequested = new EventEmitter<ProductResponse>();
  @Output() deleteRequested = new EventEmitter<ProductResponse>();
  @Output() addToCartRequested = new EventEmitter<ProductResponse>();
  userService = inject(UserService);

  nextMedia(): void {
    if (this.product.currentMediaIndex === undefined) this.product.currentMediaIndex = 0;
    this.product.currentMediaIndex =
      this.product.currentMediaIndex < this.product.imageUrls.length - 1
        ? this.product.currentMediaIndex + 1
        : 0;
  }

  prevMedia(): void {
    if (this.product.currentMediaIndex === undefined) this.product.currentMediaIndex = 0;
    this.product.currentMediaIndex =
      this.product.currentMediaIndex > 0
        ? this.product.currentMediaIndex - 1
        : this.product.imageUrls.length - 1;
  }

  getMediaUrl(imageUrl: string): string {
    return API_URL + imageUrl;
  }

  toggleMenu(): void {
    this.product.isMenuOpen = !this.product.isMenuOpen;
  }

  requestEdit(): void {
    this.product.isMenuOpen = false;
    this.editRequested.emit(this.product);
  }

  requestDelete(): void {
    this.product.isMenuOpen = false;
    this.deleteRequested.emit(this.product);
  }

  addToCart(): void {
    this.addToCartRequested.emit(this.product);
  }
}

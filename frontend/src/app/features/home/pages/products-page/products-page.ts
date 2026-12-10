import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductSearchFilters, ProductService } from '../../../../core/services/product-service/product.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { PaginatedProductsPage } from '../paginated-products-page';
import { ProductCardComponent } from '../../components/product-card/product-card';
import { CartService } from '../../../../core/services/cart-service/cart.service';
import {
  PRODUCT_CATEGORIES,
  ProductResponse,
} from '../../../../core/shared/interfaces/Product';
import type { ProductCategory } from '../../../../core/shared/interfaces/Product';

@Component({
  imports: [DecimalPipe, FormsModule, ProductCardComponent],
  selector: 'app-products-page',
  styleUrl: './products-page.css',
  templateUrl: './products-page.html',
})
export class ProductsPage extends PaginatedProductsPage {
  productService = inject(ProductService);
  toastService = inject(ToastService);
  private cartService = inject(CartService);
  products = this.productService.allProducts;
  readonly productCategories = PRODUCT_CATEGORIES;
  readonly priceSliderMax = 100_000;
  nameQuery = '';
  selectedCategory: ProductCategory | '' = '';
  minPrice = 0;
  maxPrice = this.priceSliderMax;
  sort = 'createdAt,desc';

  protected requestProducts(page: number, size: number) {
    const filters: ProductSearchFilters = {
      name: this.nameQuery,
      category: this.selectedCategory || undefined,
      minPrice: this.minPrice > 0 ? this.minPrice : undefined,
      maxPrice: this.maxPrice < this.priceSliderMax ? this.maxPrice : undefined,
    };
    return this.productService.getProducts(page, size, this.sort, filters);
  }

  protected showFetchError(message: string): void {
    this.toastService.show(message, 'error', 3500);
  }

  applyFilters(): void {
    this.refreshProducts();
  }

  clearFilters(): void {
    this.nameQuery = '';
    this.selectedCategory = '';
    this.minPrice = 0;
    this.maxPrice = this.priceSliderMax;
    this.sort = 'createdAt,desc';
    this.refreshProducts();
  }

  updateMinPrice(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.minPrice = Math.min(value, this.maxPrice);
  }

  updateMaxPrice(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.maxPrice = Math.max(value, this.minPrice);
  }

  addToCart(product: ProductResponse): void {
    this.cartService.addItem(product.id).subscribe({
      next: () => this.toastService.show(`${product.name} was added to your cart.`, 'success', 3500),
      error: (error) =>
        this.toastService.show(error.error?.message || 'Unable to add this product to your cart.', 'error', 3500),
    });
  }
}

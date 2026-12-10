import { Component, Input, inject, signal } from '@angular/core';
import {
  PRODUCT_CATEGORIES,
  ProductResponse,
} from '../../../../core/shared/interfaces/Product';
import type { ProductCategory } from '../../../../core/shared/interfaces/Product';
import { ProductService } from '../../../../core/services/product-service/product.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { forkJoin, map, of } from 'rxjs';
import { ValidImage } from '../../../../core/utils/utils';
import { Filevalidator } from '../../../../core/utils/getRealMimeType';
import { PaginatedProductsPage } from '../paginated-products-page';
import { ProductCardComponent } from '../../components/product-card/product-card';

@Component({
  imports: [ReactiveFormsModule, CommonModule, ProductCardComponent],
  selector: 'app-dashboard-page',
  styleUrl: './dashboard-page.css',
  templateUrl: './dashboard-page.html',
})
export class DashboardPage extends PaginatedProductsPage {
  @Input() showTitle = true;
  @Input() embedded = false;
  private toastService = inject(ToastService);
  private fb = inject(FormBuilder);
  private getRealMimeType = inject(Filevalidator);
  productService = inject(ProductService);
  products = this.productService.products;
  deletingProduct = signal<ProductResponse | null>(null);
  editingProduct = signal<ProductResponse | null>(null);
  editableMediaUrls = signal<string[]>([]);
  newMediaFiles: File[] = [];
  newMediaPreviews = signal<{ file: File; url: string }[]>([]);
  editProductForm: FormGroup;
  readonly productCategories = PRODUCT_CATEGORIES;
  isUpdating = false;
  isDeleting: boolean = false;
  constructor() {
    super();
    this.editProductForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      description: ['', [Validators.maxLength(2000)]],
      price: [null, [Validators.required, Validators.min(0.01), Validators.max(999999999)]],
      quantity: [0, [Validators.required, Validators.min(0), Validators.max(2147483647)]],
      category: ['', [Validators.required]],
      media: [[] as string[]],
    });
  }
  protected requestProducts(page: number, size: number) {
    return this.productService.getMyProducts(page, size);
  }

  protected showFetchError(message: string): void {
    this.toastService.show(message, 'error', 3500);
  }

  editProduct(product: ProductResponse): void {
    product.isMenuOpen = false;
    this.editingProduct.set(product);
    this.editProductForm.patchValue({
      name: product.name,
      description: product.description,
      price: product.price,
      quantity: product.quantity,
      category: product.category,
      media: [...(product.imageUrls ?? [])],
    });
    this.editableMediaUrls.set([...(product.imageUrls ?? [])]);
  }

  selectCategory(category: ProductCategory): void {
    const control = this.editProductForm.get('category');
    control?.setValue(category);
    control?.markAsTouched();
  }

  cancelEdit(): void {
    this.clearNewMedia();
    this.editingProduct.set(null);
    this.editableMediaUrls.set([]);
    this.editProductForm.reset({
      name: '', description: '', price: null, quantity: 0, category: '', media: [],
    });
  }

  async onNewMediaSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    const availableSlots = 5 - this.editableMediaUrls().length - this.newMediaFiles.length;

    if (files.length > availableSlots) {
      this.toastService.show(
        `You can keep a maximum of 5 images. ${availableSlots} slot(s) remaining.`,
        'error',
        3500,
      );
      input.value = '';
      return;
    }

    for (const file of files) {
      if (file.size > 2 * 1024 * 1024) {
        this.toastService.show(`${file.name} must be an image smaller than 2MB.`, 'error', 3500);
        continue;
      }
      try {
        const realMimeType = await this.getRealMimeType.validateRealMimeType(file);
        if (!ValidImage(realMimeType)) {
          this.toastService.show(`File ${file.name} has an invalid format.`, 'error', 3500);
          continue;
        }

        const url = URL.createObjectURL(file);
        this.newMediaFiles.push(file);
        this.newMediaPreviews.update((previews) => [...previews, { file, url }]);
      } catch (err) {
        this.toastService.show(`Error validating file: ${file.name}`, 'error', 3500);
      }
    }
    input.value = '';
  }

  removeExistingMedia(url: string): void {
    this.editableMediaUrls.update((urls) => urls.filter((item) => item !== url));
    this.editProductForm.patchValue({ media: this.editableMediaUrls() });
  }

  removeNewMedia(index: number): void {
    const preview = this.newMediaPreviews()[index];
    if (!preview) return;
    URL.revokeObjectURL(preview.url);
    this.newMediaFiles.splice(index, 1);
    this.newMediaPreviews.update((previews) =>
      previews.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  private clearNewMedia(): void {
    this.newMediaPreviews().forEach((preview) => URL.revokeObjectURL(preview.url));
    this.newMediaFiles = [];
    this.newMediaPreviews.set([]);
  }

  private mediaIdFromUrl(url: string): string {
    const id = url.split('?')[0].split('/').filter(Boolean).pop();
    if (!id) throw new Error('Invalid media URL');
    return id;
  }

  onUpdateProduct(): void {
    const productToEdit = this.editingProduct();
    if (!productToEdit || this.isUpdating) return;

    if (this.editProductForm.invalid) {
      this.editProductForm.markAllAsTouched();
      return;
    }

    this.isUpdating = true;
    const formValues = this.editProductForm.getRawValue();

    const updatePayload = {
      name: formValues.name,
      description: formValues.description || null,
      price: Number(formValues.price),
      quantity: Number(formValues.quantity),
      category: formValues.category,
    };
    const retainedMedia = this.editableMediaUrls();
    const removedMedia = (productToEdit.imageUrls ?? []).filter(
      (url) => !retainedMedia.includes(url),
    );

    this.productService.updateProduct(productToEdit.id, updatePayload).subscribe({
      next: (updatedProduct) => {
        forkJoin({
          deleted: removedMedia.length
            ? forkJoin(
                removedMedia.map((url) =>
                  this.productService.deleteImage(this.mediaIdFromUrl(url)),
                ),
              )
            : of([]),
          uploaded: this.newMediaFiles.length
            ? this.productService.uploadImages(this.newMediaFiles, productToEdit.id)
            : of([]),
        })
          .pipe(
            map(({ uploaded }) => ({
              ...updatedProduct,
              imageUrls: [...retainedMedia, ...uploaded.map((media) => media.url)],
              currentMediaIndex: 0,
              isMenuOpen: false,
            })),
          )
          .subscribe({
            next: (product) => {
              this.products.update((current) =>
                current.map((item) => (item.id === product.id ? product : item)),
              );
              this.productService.allProducts.update((current) =>
                current.map((item) => (item.id === product.id ? product : item)),
              );
              this.cancelEdit();
              this.isUpdating = false;
              this.toastService.show('Product updated successfully', 'success', 3500);
            },
            error: (err) => {
              this.toastService.show(
                err.error?.message || 'Failed to update product media',
                'error',
                3500,
              );
              this.cancelEdit();
              this.isUpdating = false;
            },
          });
      },
      error: (err) => {
        const msg = err.error?.message || 'Failed to update product';
        this.toastService.show(msg, 'error', 3500);
        this.cancelEdit();
        this.isUpdating = false;
      },
    });
  }

  deleteProduct(product: ProductResponse): void {
    product.isMenuOpen = false;
    this.deletingProduct.set(product);
  }
  executeDelete(): void {
    if (!this.deletingProduct() || this.isDeleting) return;

    this.isDeleting = true;
    const postId = this.deletingProduct()!.id;

    this.productService.deleteProduct(postId).subscribe({
      next: () => {
        this.productService.products.set(
          this.productService.products().filter((p) => p.id !== postId),
        );
        this.deletingProduct.set(null);
        this.isDeleting = false;
        this.toastService.show('Product deleted successfully', 'success', 3500);
      },
      error: (err) => {
        this.toastService.show(err.error?.message || 'Failed to delete product', 'error', 3500);
        this.deletingProduct.set(null);
        this.isDeleting = false;
      },
    });
  }
  cancelDelete(): void {
    this.deletingProduct.set(null);
  }
}

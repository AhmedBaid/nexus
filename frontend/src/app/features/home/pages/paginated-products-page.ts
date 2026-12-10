import { Directive, HostListener, OnInit, WritableSignal } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../../core/const/variables';
import {
  PagedResponse,
  PageMetadata,
  ProductResponse,
} from '../../../core/shared/interfaces/Product';

@Directive()
export abstract class PaginatedProductsPage implements OnInit {
  abstract products: WritableSignal<ProductResponse[]>;

  pageMetadata?: PageMetadata;
  currentPage = 0;
  pageSize = 20;
  isLoading = false;
  hasMoreData = true;
  private requestVersion = 0;

  protected abstract requestProducts(
    page: number,
    size: number,
  ): Observable<PagedResponse<ProductResponse>>;

  protected abstract showFetchError(message: string): void;

  ngOnInit(): void {
    this.products.set([]);
    this.fetchProducts();
  }

  fetchProducts(): void {
    if (this.isLoading || !this.hasMoreData) return;

    this.isLoading = true;
    const requestVersion = this.requestVersion;
    this.requestProducts(this.currentPage, this.pageSize).subscribe({
      next: (response) => {
        if (requestVersion !== this.requestVersion) return;
        this.products.set([...this.products(), ...response.content]);
        this.pageMetadata = response.page;
        this.hasMoreData = this.currentPage < response.page.totalPages - 1;
        this.isLoading = false;
      },
      error: (error) => {
        if (requestVersion !== this.requestVersion) return;
        this.showFetchError(error.error?.message || 'Failed to fetch products');
        this.isLoading = false;
      },
    });
  }

  protected refreshProducts(): void {
    this.requestVersion++;
    this.currentPage = 0;
    this.pageMetadata = undefined;
    this.hasMoreData = true;
    this.products.set([]);
    this.isLoading = false;
    this.fetchProducts();
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const position =
      (document.documentElement.scrollTop || document.body.scrollTop) + window.innerHeight;
    const maximum = document.documentElement.scrollHeight;

    if (position >= maximum - 100 && this.hasMoreData && !this.isLoading) {
      this.currentPage++;
      this.fetchProducts();
    }
  }

  getMediaUrl(imageUrl: string): string {
    return API_URL + imageUrl;
  }
}

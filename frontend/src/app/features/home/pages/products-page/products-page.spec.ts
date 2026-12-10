import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductsPage } from './products-page';
import { ProductService } from '../../../../core/services/product-service/product.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { CartService } from '../../../../core/services/cart-service/cart.service';
import { UserService } from '../../../../core/services/user-service/user.service';

describe('ProductsPage', () => {
  let component: ProductsPage;
  let fixture: ComponentFixture<ProductsPage>;
  let productService: any;
  let cartService: { addItem: ReturnType<typeof vi.fn> };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    productService = {
      allProducts: signal<any[]>([]),
      getProducts: vi.fn().mockReturnValue(of({ content: [], page: { totalPages: 1 } })),
    };
    cartService = { addItem: vi.fn().mockReturnValue(of(undefined)) };
    toast = { show: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        { provide: ProductService, useValue: productService },
        { provide: CartService, useValue: cartService },
        { provide: ToastService, useValue: toast },
        { provide: UserService, useValue: { currentUser: signal({ role: 'CLIENT' }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('fetches public products', () => {
    component.fetchProducts();

    expect(productService.getProducts).toHaveBeenCalledWith(0, 20, 'createdAt,desc', {
      name: '',
      category: undefined,
      minPrice: undefined,
      maxPrice: undefined,
    });
  });

  it('resets paging and requests the combined search filters', () => {
    component.nameQuery = 'keyboard';
    component.selectedCategory = 'Electronics';
    component.minPrice = 100;
    component.maxPrice = 500;
    component.sort = 'price,asc';

    component.applyFilters();

    expect(component.currentPage).toBe(0);
    expect(productService.getProducts).toHaveBeenCalledWith(0, 20, 'price,asc', {
      name: 'keyboard',
      category: 'Electronics',
      minPrice: 100,
      maxPrice: 500,
    });
  });

  it('initializes the list and avoids duplicate or exhausted loads', () => {
    productService.allProducts.set([{ id: 'old' }]);
    component.ngOnInit();
    expect(productService.allProducts()).toEqual([]);

    productService.getProducts.mockClear();
    component.isLoading = true;
    component.fetchProducts();
    component.isLoading = false;
    component.hasMoreData = false;
    component.fetchProducts();
    expect(productService.getProducts).not.toHaveBeenCalled();
  });

  it('handles fetch errors', () => {
    productService.getProducts.mockReturnValue(throwError(() => ({ error: { message: 'down' } })));
    component.isLoading = false;
    component.hasMoreData = true;

    component.fetchProducts();

    expect(toast.show).toHaveBeenCalledWith('down', 'error', 3500);
  });

  it('builds media URLs', () => {
    expect(component.getMediaUrl('/media/images/m-1')).toBe('/api/media/images/m-1');
  });

  it('loads the next page when scrolling near the end', () => {
    const fetch = vi.spyOn(component, 'fetchProducts').mockImplementation(() => undefined);
    component.currentPage = 0;
    component.hasMoreData = true;
    component.isLoading = false;

    component.onWindowScroll();

    expect(component.currentPage).toBe(1);
    expect(fetch).toHaveBeenCalled();
  });

  it('reacts to window scroll events', () => {
    const fetch = vi.spyOn(component, 'fetchProducts').mockImplementation(() => undefined);
    component.currentPage = 0;
    component.hasMoreData = true;
    component.isLoading = false;

    window.dispatchEvent(new Event('scroll'));

    expect(component.currentPage).toBe(1);
    expect(fetch).toHaveBeenCalled();
  });

  it('renders the product grid and the empty/loading states', () => {
    fixture.detectChanges();
    productService.allProducts.set([{
      id: 'product-1',
      name: 'Phone',
      description: 'A phone',
      price: 500,
      quantity: 2,
      category: 'Electronics',
      imageUrls: [],
      currentMediaIndex: 0,
    }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-product-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.no-posts-message')).toBeNull();

    productService.allProducts.set([]);
    component.isLoading = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-spinner')).not.toBeNull();

    component.isLoading = false;
    productService.allProducts.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.no-posts-message').textContent)
      .toContain('No products available.');
  });

  it('adds products to the cart from a card', () => {
    fixture.detectChanges();
    productService.allProducts.set([{
      id: 'product-1',
      name: 'Phone',
      description: 'A phone',
      price: 500,
      quantity: 2,
      category: 'Electronics',
      imageUrls: [],
      currentMediaIndex: 0,
    }]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.add-to-cart') as HTMLButtonElement).click();

    expect(cartService.addItem).toHaveBeenCalledWith('product-1');
    expect(toast.show).toHaveBeenCalledWith('Phone was added to your cart.', 'success', 3500);
  });

  it('reports cart failures with backend and fallback messages', () => {
    const product: any = { id: 'product-1', name: 'Phone' };
    cartService.addItem.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'cart failed' } })),
    );
    component.addToCart(product);
    expect(toast.show).toHaveBeenCalledWith('cart failed', 'error', 3500);

    cartService.addItem.mockReturnValueOnce(throwError(() => ({})));
    component.addToCart(product);
    expect(toast.show).toHaveBeenCalledWith('Unable to add this product to your cart.', 'error', 3500);
  });
});

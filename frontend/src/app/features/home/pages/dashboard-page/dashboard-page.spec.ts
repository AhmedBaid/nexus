import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DashboardPage } from './dashboard-page';
import { ProductService } from '../../../../core/services/product-service/product.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { Filevalidator } from '../../../../core/utils/getRealMimeType';
import { UserService } from '../../../../core/services/user-service/user.service';

describe('DashboardPage', () => {
  let component: DashboardPage;
  let fixture: ComponentFixture<DashboardPage>;
  let productService: any;
  let toast: { show: ReturnType<typeof vi.fn> };
  let validator: { validateRealMimeType: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    productService = {
      products: signal<any[]>([]),
      allProducts: signal<any[]>([]),
      getMyProducts: vi.fn().mockReturnValue(of({ content: [], page: { totalPages: 1 } })),
      updateProduct: vi.fn().mockReturnValue(of({ id: 'p-1', name: 'Updated' })),
      deleteProduct: vi.fn().mockReturnValue(of(void 0)),
      deleteImage: vi.fn().mockReturnValue(of(void 0)),
      uploadImages: vi.fn().mockReturnValue(of([])),
    };
    toast = { show: vi.fn() };
    validator = { validateRealMimeType: vi.fn().mockResolvedValue('image/jpeg') };
    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        { provide: ProductService, useValue: productService },
        { provide: ToastService, useValue: toast },
        { provide: Filevalidator, useValue: validator },
        { provide: UserService, useValue: { currentUser: signal({ role: 'SELLER' }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('fetches products and updates pagination state', () => {
    component.fetchProducts();

    expect(productService.getMyProducts).toHaveBeenCalledWith(0, 20);
    expect(component.pageMetadata).toEqual({ totalPages: 1 });
  });

  it('handles fetch errors', () => {
    productService.getMyProducts.mockReturnValue(throwError(() => ({ error: { message: 'down' } })));
    component.isLoading = false;
    component.hasMoreData = true;

    component.fetchProducts();

    expect(toast.show).toHaveBeenCalledWith('down', 'error', 3500);
  });

  it('opens the product editor with existing media', () => {
    const product: any = { id: 'p-1', name: 'A', imageUrls: ['a.jpg', 'b.jpg'], currentMediaIndex: 0 };

    component.editProduct(product);
    expect(component.editingProduct()).toBe(product);
    expect(product.isMenuOpen).toBe(false);
    expect(component.getMediaUrl('/media/images/a')).toBe('/api/media/images/a');
  });

  it('adds valid new media and removes its preview', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:new-image');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const file = new File(['image'], 'image.jpg', { type: 'image/jpeg' });
    const input = { files: [file], value: 'selected' };

    await component.onNewMediaSelected({ target: input } as unknown as Event);

    expect(component.newMediaFiles).toEqual([file]);
    expect(component.newMediaPreviews()).toEqual([{ file, url: 'blob:new-image' }]);
    expect(input.value).toBe('');

    component.removeNewMedia(0);
    component.removeNewMedia(5);
    expect(component.newMediaFiles).toEqual([]);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:new-image');
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });

  it('rejects excess, oversized, invalid, and unreadable new media', async () => {
    const regular = new File(['image'], 'image.jpg', { type: 'image/jpeg' });
    component.editableMediaUrls.set(['1', '2', '3', '4', '5']);
    await component.onNewMediaSelected({ target: { files: [regular], value: 'x' } } as any);

    component.editableMediaUrls.set([]);
    const oversized = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.jpg');
    await component.onNewMediaSelected({ target: { files: [oversized], value: 'x' } } as any);

    validator.validateRealMimeType.mockResolvedValueOnce('text/plain');
    await component.onNewMediaSelected({ target: { files: [regular], value: 'x' } } as any);

    validator.validateRealMimeType.mockRejectedValueOnce(new Error('read failed'));
    await component.onNewMediaSelected({ target: { files: [regular], value: 'x' } } as any);

    expect(toast.show).toHaveBeenCalledTimes(4);
    expect(component.newMediaFiles).toEqual([]);
  });

  it('updates product data, removes old media, and uploads new media', () => {
    const original: any = {
      id: 'p-1', name: 'Old', description: null, price: 10, quantity: 1,
      category: 'Home', imageUrls: ['/media/images/old-id'],
    };
    const other: any = { id: 'p-2' };
    const newFile = new File(['image'], 'new.jpg');
    productService.products.set([original, other]);
    productService.allProducts.set([original]);
    productService.updateProduct.mockReturnValue(of({ ...original, name: 'New' }));
    productService.uploadImages.mockReturnValue(of([{ url: '/media/images/new-id' }]));

    component.editProduct(original);
    component.editProductForm.patchValue({ name: 'New' });
    component.removeExistingMedia('/media/images/old-id');
    component.newMediaFiles = [newFile];
    component.onUpdateProduct();

    expect(productService.updateProduct).toHaveBeenCalledWith('p-1', {
      name: 'New', description: null, price: 10, quantity: 1, category: 'Home',
    });
    expect(productService.deleteImage).toHaveBeenCalledWith('old-id');
    expect(productService.uploadImages).toHaveBeenCalledWith([newFile], 'p-1');
    expect(productService.products()[0].imageUrls).toEqual(['/media/images/new-id']);
    expect(productService.allProducts()[0].name).toBe('New');
    expect(component.editingProduct()).toBeNull();
    expect(toast.show).toHaveBeenCalledWith('Product updated successfully', 'success', 3500);
  });

  it('does not update without a product, while busy, or with an invalid form', () => {
    component.onUpdateProduct();
    component.editingProduct.set({ id: 'p-1' } as any);
    component.isUpdating = true;
    component.onUpdateProduct();
    component.isUpdating = false;
    component.editProductForm.reset();
    component.onUpdateProduct();

    expect(productService.updateProduct).not.toHaveBeenCalled();
    expect(component.editProductForm.touched).toBe(true);
  });

  it('reports product and media update failures', () => {
    const product: any = {
      id: 'p-1', name: 'Product', description: null, price: 10, quantity: 1,
      category: 'Home', imageUrls: [],
    };
    component.editProduct(product);
    productService.updateProduct.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'update failed' } })),
    );
    component.onUpdateProduct();
    expect(toast.show).toHaveBeenCalledWith('update failed', 'error', 3500);

    component.editProduct(product);
    component.newMediaFiles = [new File(['image'], 'new.jpg')];
    productService.updateProduct.mockReturnValueOnce(of(product));
    productService.uploadImages.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'upload failed' } })),
    );
    component.onUpdateProduct();
    expect(toast.show).toHaveBeenCalledWith('upload failed', 'error', 3500);
    expect(component.isUpdating).toBe(false);
  });

  it('deletes a product', () => {
    const product: any = { id: 'p-1', isMenuOpen: true };
    productService.products.set([product, { id: 'p-2' }]);

    component.deleteProduct(product);
    component.executeDelete();

    expect(productService.deleteProduct).toHaveBeenCalledWith('p-1');
    expect(productService.products()).toEqual([{ id: 'p-2' }]);
    expect(component.deletingProduct()).toBeNull();
    expect(toast.show).toHaveBeenCalledWith('Product deleted successfully', 'success', 3500);
  });

  it('reports delete failures and prevents duplicate deletion', () => {
    const product: any = { id: 'p-1' };
    productService.deleteProduct.mockReturnValue(
      throwError(() => ({ error: { message: 'delete failed' } })),
    );
    component.deleteProduct(product);
    component.executeDelete();

    expect(toast.show).toHaveBeenCalledWith('delete failed', 'error', 3500);
    expect(component.deletingProduct()).toBeNull();

    component.executeDelete();
    component.deletingProduct.set(product);
    component.isDeleting = true;
    component.executeDelete();
    expect(productService.deleteProduct).toHaveBeenCalledTimes(1);
  });

  it('cancels edit and delete state', () => {
    component.cancelEdit();
    component.cancelDelete();

    expect(component.editingProduct()).toBeNull();
    expect(component.deletingProduct()).toBeNull();
  });

  it('renders the product grid and supports embedded/title input toggles', () => {
    fixture.detectChanges();
    productService.products.set([{
      id: 'p-1', name: 'Phone', description: 'A phone', price: 10, quantity: 2,
      category: 'Electronics', imageUrls: [], currentMediaIndex: 0,
    }]);
    fixture.componentRef.setInput('showTitle', false);
    fixture.componentRef.setInput('embedded', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-product-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.page-title')).toBeNull();
    expect(fixture.nativeElement.querySelector('.product-container').classList.contains('embedded')).toBe(true);
    expect(fixture.nativeElement.querySelector('.no-products-message')).toBeNull();
  });

  it('renders loading and empty product states', () => {
    fixture.detectChanges();
    component.isLoading = true;
    productService.products.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-spinner')).not.toBeNull();

    component.isLoading = false;
    productService.products.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.no-products-message').textContent)
      .toContain('No products available.');
  });

  it('renders the edit modal with media and category controls', () => {
    const product: any = {
      id: 'p-1', name: 'Phone', description: 'A phone', price: 10, quantity: 2,
      category: 'Electronics', imageUrls: ['/media/images/old-id'],
    };

    component.editProduct(product);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#edit-product-title').textContent).toContain('Edit Product');
    expect(fixture.nativeElement.querySelectorAll('.media-edit-item')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.category-button')).toHaveLength(8);

    (fixture.nativeElement.querySelector('.category-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.editProductForm.get('category')?.value).toBe(component.productCategories[0]);

    component.editProductForm.patchValue({ name: '' });
    component.editProductForm.get('name')?.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.error-msg').textContent)
      .toContain('A product name is required');

    (fixture.nativeElement.querySelector('.modal-actions button[type="button"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.editingProduct()).toBeNull();
  });

  it('renders and cancels the delete confirmation dialog', () => {
    const product: any = { id: 'p-1', name: 'Phone' };

    component.deleteProduct(product);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirm-dialog').textContent)
      .toContain('Delete Product ?');

    (fixture.nativeElement.querySelector('.btn-cancel') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.deletingProduct()).toBeNull();
    expect(fixture.nativeElement.querySelector('.confirm-overlay')).toBeNull();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header-component';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Router } from '@angular/router';
import { UserService } from '../../../../core/services/user-service/user.service';
import { ProductService } from '../../../../core/services/product-service/product.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { ThemeService } from '../../../../core/services/theme-servicee/theme.service';
import { Filevalidator } from '../../../../core/utils/getRealMimeType';
import { provideRouter } from '@angular/router';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let userService: any;
  let productService: any;
  let toast: { show: ReturnType<typeof vi.fn> };
  let theme: { toggleTheme: ReturnType<typeof vi.fn> };
  let validator: { validateRealMimeType: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    userService = {
      currentUser: signal<any>({ avatar: 'avatar.jpg', role: 'SELLER' }),
      setlocalStorage: vi.fn(),
      SetCurrentUser: vi.fn(),
    };
    productService = {
      products: signal<any[]>([]),
      allProducts: signal<any[]>([]),
      createProduct: vi.fn().mockReturnValue(of({ id: 'p-1', name: 'Created' })),
      uploadImages: vi.fn().mockReturnValue(of([])),
      deleteProduct: vi.fn().mockReturnValue(of(void 0)),
    };
    toast = { show: vi.fn() };
    theme = { currentTheme: signal<'light' | 'dark'>('light'), toggleTheme: vi.fn() } as any;
    validator = { validateRealMimeType: vi.fn().mockResolvedValue('image/jpeg') };
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: UserService, useValue: userService },
        { provide: ProductService, useValue: productService },
        { provide: ToastService, useValue: toast },
        { provide: ThemeService, useValue: theme },
        { provide: Filevalidator, useValue: validator },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('toggles theme, menu, and create modal', () => {
    component.toggleTheme();
    component.toggleMenu();
    component.toggleCreateProduct();

    expect(theme.toggleTheme).toHaveBeenCalled();
    expect(component.isMenuOpen()).toBe(true);
    expect(component.ToggleCreatePostOpen()).toBe(true);
  });

  it('closes menu and create modal', () => {
    component.toggleMenu();
    component.toggleCreateProduct();
    component.closeMenu();
    component.closeCreateProductModal();

    expect(component.isMenuOpen()).toBe(false);
    expect(component.ToggleCreatePostOpen()).toBe(false);
  });

  it('returns avatar URL and route state', () => {
    expect(component.getAvatarUrl()).toBe('/api/media/images/avatar.jpg');

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/profile');
    expect(component.isActive('/profile')).toBe(true);
    expect(component.isActive('/')).toBe(false);

    userService.currentUser.set(null);
    expect(component.getAvatarUrl()).toBe('images/AvatarMaker.png');
  });

  it('logs out the current user', () => {
    component.logout();

    expect(userService.setlocalStorage).toHaveBeenCalledWith('token', null);
    expect(userService.SetCurrentUser).toHaveBeenCalledWith(null);
  });

  it('rejects invalid file counts', async () => {
    const files = Array.from({ length: 6 }, (_, i) =>
      new File(['image'], `image-${i}.png`, { type: 'image/png' }));

    await component.onFileSelected({ target: { files } } as unknown as Event);

    expect(toast.show).toHaveBeenCalled();
  });

  it('ignores empty selections and accepts valid image previews', async () => {
    await component.onFileSelected({ target: { files: [] } });
    expect(validator.validateRealMimeType).not.toHaveBeenCalled();

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:image');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const file = new File(['image'], 'image.jpg', { type: 'image/jpeg' });
    await component.onFileSelected({ target: { files: [file] } });

    expect(component.selectedFiles).toEqual([file]);
    expect(component.previews()).toEqual([{ url: 'blob:image', name: 'image.jpg' }]);
    component.removeFile(0);
    expect(component.selectedFiles).toEqual([]);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:image');
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });

  it('rejects oversized, invalid, and unreadable files', async () => {
    const oversized = new File([new Uint8Array(component.MAX_FILE_SIZE + 1)], 'large.jpg');
    await component.onFileSelected({ target: { files: [oversized] } });

    const regular = new File(['image'], 'image.jpg');
    validator.validateRealMimeType.mockResolvedValueOnce('text/plain');
    await component.onFileSelected({ target: { files: [regular] } });

    validator.validateRealMimeType.mockRejectedValueOnce(new Error('read failed'));
    await component.onFileSelected({ target: { files: [regular] } });

    expect(toast.show).toHaveBeenCalledTimes(3);
    expect(component.selectedFiles).toEqual([]);
  });

  it('creates a product and updates local lists', () => {
    component.createProductForm.setValue({
      name: 'Phone', description: 'A phone', price: 500, quantity: 2, category: 'Electronics',
    });

    component.onSubmit();

    expect(productService.createProduct).toHaveBeenCalled();
    expect(productService.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Electronics' }),
    );
    expect(productService.products()[0].id).toBe('p-1');
    expect(productService.allProducts()[0].id).toBe('p-1');
    expect(toast.show).toHaveBeenCalledWith('Product Created successfully', 'success', 3500);
    expect(component.isSubmitting).toBe(false);
  });

  it('uploads selected images after creating a product', () => {
    const file = new File(['image'], 'image.jpg');
    component.selectedFiles = [file];
    productService.uploadImages.mockReturnValue(of([{ url: '/media/images/m-1' }]));
    component.createProductForm.setValue({
      name: 'Phone', description: '', price: 500, quantity: 2, category: 'Electronics',
    });

    component.onSubmit();

    expect(productService.uploadImages).toHaveBeenCalledWith([file], 'p-1');
    expect(productService.products()[0].imageUrls).toEqual(['/media/images/m-1']);
  });

  it('rolls back a product when image upload fails', () => {
    component.selectedFiles = [new File(['image'], 'image.jpg')];
    productService.uploadImages.mockReturnValue(throwError(() => new Error('upload failed')));
    component.createProductForm.setValue({
      name: 'Phone', description: 'Phone', price: 500, quantity: 2, category: 'Electronics',
    });

    component.onSubmit();

    expect(productService.deleteProduct).toHaveBeenCalledWith('p-1');
    expect(toast.show).toHaveBeenCalledWith(
      'Image upload failed. Product creation rolled back.', 'error', 3500,
    );
    expect(component.isSubmitting).toBe(false);
  });

  it('still reports image failure when rollback also fails', () => {
    component.selectedFiles = [new File(['image'], 'image.jpg')];
    productService.uploadImages.mockReturnValue(throwError(() => new Error('upload failed')));
    productService.deleteProduct.mockReturnValue(throwError(() => new Error('delete failed')));
    component.createProductForm.setValue({
      name: 'Phone', description: null, price: 500, quantity: 2, category: 'Electronics',
    });

    component.onSubmit();

    expect(toast.show).toHaveBeenCalledWith(
      'Image upload failed. Product creation rolled back.', 'error', 3500,
    );
  });

  it('reports product creation errors and ignores duplicate submissions', () => {
    component.createProductForm.setValue({
      name: 'Phone', description: null, price: 500, quantity: 2, category: 'Electronics',
    });
    productService.createProduct.mockReturnValue(throwError(() => new Error('create failed')));
    component.onSubmit();
    expect(toast.show).toHaveBeenCalledWith('create failed', 'error', 3500);

    component.isSubmitting = true;
    component.onSubmit();
    expect(productService.createProduct).toHaveBeenCalledTimes(1);
  });

  it('shows no error for invalid product form', () => {
    component.onSubmit();

    expect(productService.createProduct).not.toHaveBeenCalled();
  });

  it('selects one required category from the supported button options', () => {
    component.toggleCreateProduct();
    fixture.detectChanges();

    const categoryButtons = Array.from(
      fixture.nativeElement.querySelectorAll('.category-button'),
    ) as HTMLButtonElement[];
    expect(categoryButtons.map((button) => button.textContent.trim())).toEqual([
      'Electronics', 'Fashion', 'Home', 'Beauty', 'Sports', 'Books', 'Games', 'Food',
    ]);
    expect(categoryButtons.every((button) => button.type === 'button')).toBe(true);

    component.createProductForm.patchValue({
      name: 'Phone', description: '', price: 500, quantity: 2,
    });
    expect(component.createProductForm.invalid).toBe(true);
    categoryButtons.find((button) => button.textContent.trim() === 'Electronics')!.click();
    fixture.detectChanges();
    expect(component.createProductForm.get('category')?.value).toBe('Electronics');
    expect(categoryButtons.find((button) => button.textContent.trim() === 'Electronics')
      ?.getAttribute('aria-pressed')).toBe('true');
    expect(component.createProductForm.invalid).toBe(false);
  });
});

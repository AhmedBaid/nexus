import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductCardComponent } from './product-card';

describe('ProductCardComponent', () => {
  let component: ProductCardComponent;
  let fixture: ComponentFixture<ProductCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProductCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(ProductCardComponent);
    component = fixture.componentInstance;
    component.product = product();
  });

  it('cycles product images in both directions', () => {
    component.nextMedia();
    expect(component.product.currentMediaIndex).toBe(1);
    component.nextMedia();
    expect(component.product.currentMediaIndex).toBe(0);
    component.prevMedia();
    expect(component.product.currentMediaIndex).toBe(1);
    component.product.currentMediaIndex = undefined as any;
    component.prevMedia();
    expect(component.product.currentMediaIndex).toBe(1);
  });

  it('builds media URLs and toggles its action menu', () => {
    expect(component.getMediaUrl('/media/images/m-1')).toBe('/api/media/images/m-1');
    component.toggleMenu();
    expect(component.product.isMenuOpen).toBe(true);
  });

  it('emits edit and delete requests and closes the menu', () => {
    const edits: any[] = [];
    const deletes: any[] = [];
    component.editRequested.subscribe((value) => edits.push(value));
    component.deleteRequested.subscribe((value) => deletes.push(value));
    component.product.isMenuOpen = true;

    component.requestEdit();
    component.product.isMenuOpen = true;
    component.requestDelete();

    expect(edits).toEqual([component.product]);
    expect(deletes).toEqual([component.product]);
    expect(component.product.isMenuOpen).toBe(false);
  });

  it('emits the selected product when adding it to the cart', () => {
    const added: any[] = [];
    component.addToCartRequested.subscribe((value) => added.push(value));

    component.addToCart();

    expect(added).toEqual([component.product]);
  });

  it('shows the add-to-cart icon only when requested', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.add-to-cart')).toBeNull();

    fixture.componentRef.setInput('showAddToCart', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.add-to-cart')).not.toBeNull();
  });

  it('renders image navigation and editable actions', () => {
    component.editable = true;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.slider-media').src)
      .toContain('/api/media/images/m-1');
    expect(fixture.nativeElement.querySelectorAll('.slide-arrow')).toHaveLength(2);

    fixture.nativeElement.querySelector('.three-dot').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.product-menu')).not.toBeNull();
  });

  it('renders fallback content and out-of-stock state', () => {
    component.product.imageUrls = [];
    component.product.description = '';
    component.product.quantity = 0;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.no-image')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.product-description').textContent)
      .toContain('No description available.');
    expect(fixture.nativeElement.querySelector('.stock').classList.contains('out')).toBe(true);
  });

  it('renders the product category', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.category').textContent.trim()).toBe('Electronics');
  });

  function product(): any {
    return {
      id: 'p-1', name: 'Phone', description: 'A phone', price: 500, quantity: 2,
      category: 'Electronics',
      imageUrls: ['/media/images/m-1', '/media/images/m-2'], currentMediaIndex: 0,
      isMenuOpen: false,
    };
  }
});

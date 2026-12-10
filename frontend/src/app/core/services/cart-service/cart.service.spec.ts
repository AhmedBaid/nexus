import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../const/variables';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CartService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('adds an item to the cart', () => {
    service.addItem('product-1').subscribe();

    const request = httpTesting.expectOne(`${API_URL}/cart/add/item/product-1`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(null);
  });

  it('fetches the current cart', () => {
    service.getMyCart().subscribe();

    const request = httpTesting.expectOne(`${API_URL}/cart/my-cart`);
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('increases and decreases item quantities', () => {
    service.increaseItem('product-1').subscribe();
    const increase = httpTesting.expectOne(`${API_URL}/cart/items/product-1/increase`);
    expect(increase.request.method).toBe('PUT');
    expect(increase.request.body).toEqual({});
    increase.flush(null);

    service.decreaseItem('product-1').subscribe();
    const decrease = httpTesting.expectOne(`${API_URL}/cart/items/product-1/decrease`);
    expect(decrease.request.method).toBe('PUT');
    expect(decrease.request.body).toEqual({});
    decrease.flush(null);
  });

  it('removes an item and clears the cart', () => {
    service.removeItem('product-1').subscribe();
    const remove = httpTesting.expectOne(`${API_URL}/cart/remove/product-1`);
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);

    service.clearCart().subscribe();
    const clear = httpTesting.expectOne(`${API_URL}/cart/clear`);
    expect(clear.request.method).toBe('DELETE');
    clear.flush(null);
  });
});

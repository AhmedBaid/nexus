import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../const/variables';
import { AddressRequest, AddressService } from './address.service';

describe('AddressService', () => {
  let service: AddressService;
  let httpTesting: HttpTestingController;

  const address: AddressRequest = {
    fullName: 'Jane Doe',
    phone: '+212 600 000 000',
    street: '1 Main Street',
    city: 'Casablanca',
    postalCode: 20200,
    country: 'Morocco',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AddressService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('fetches the current user addresses', () => {
    service.getMyAddresses().subscribe();

    const request = httpTesting.expectOne(`${API_URL}/address`);
    expect(request.request.method).toBe('GET');
    request.flush([{ id: 'address-1', ...address }]);
  });

  it('adds a new address', () => {
    service.addAddress(address).subscribe();

    const request = httpTesting.expectOne(`${API_URL}/address/add`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(address);
    request.flush({ id: 'address-1', ...address });
  });

  it('updates an existing address', () => {
    service.updateAddress('address-1', address).subscribe();

    const request = httpTesting.expectOne(`${API_URL}/address/address-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(address);
    request.flush({ id: 'address-1', ...address });
  });

  it('deletes an address', () => {
    service.deleteAddress('address-1').subscribe();

    const request = httpTesting.expectOne(`${API_URL}/address/address-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
  });
});

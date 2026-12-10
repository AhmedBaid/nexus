import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Address, AddressService } from '../../../../core/services/adresse-service/address.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';
import { AddressPanelComponent } from './address-panel';

describe('AddressPanelComponent', () => {
  let component: AddressPanelComponent;
  let fixture: ComponentFixture<AddressPanelComponent>;
  let addressService: {
    getMyAddresses: ReturnType<typeof vi.fn>;
    addAddress: ReturnType<typeof vi.fn>;
    updateAddress: ReturnType<typeof vi.fn>;
    deleteAddress: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  const firstAddress: Address = {
    id: 'address-1',
    fullName: 'Jane Doe',
    phone: '+212 600 000 000',
    street: '1 Main Street',
    city: 'Casablanca',
    postalCode: 20200,
    country: 'Morocco',
  };
  const secondAddress: Address = {
    id: 'address-2',
    fullName: 'John Doe',
    phone: '+212 611 111 111',
    street: '2 Side Street',
    city: 'Rabat',
    postalCode: 10000,
    country: 'Morocco',
  };

  beforeEach(async () => {
    addressService = {
      getMyAddresses: vi.fn().mockReturnValue(of([firstAddress, secondAddress])),
      addAddress: vi.fn().mockReturnValue(of({ ...firstAddress, id: 'address-3' })),
      updateAddress: vi.fn().mockReturnValue(of({ ...firstAddress, fullName: 'Updated Name' })),
      deleteAddress: vi.fn().mockReturnValue(of(undefined)),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [AddressPanelComponent],
      providers: [
        { provide: AddressService, useValue: addressService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddressPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads and renders saved addresses with selection state', () => {
    expect(addressService.getMyAddresses).toHaveBeenCalled();
    expect(component.addresses()).toEqual([firstAddress, secondAddress]);
    expect(component.isLoading()).toBe(false);
    expect(fixture.nativeElement.querySelectorAll('.address-card')).toHaveLength(2);

    fixture.componentRef.setInput('selectable', true);
    fixture.componentRef.setInput('selectedAddressId', 'address-1');
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.address-card');
    expect(cards[0].classList.contains('is-selected')).toBe(true);
    expect(cards[0].textContent).toContain('Selected');
    expect(cards[1].textContent).toContain('Use this address');

    const selected: Address[] = [];
    component.addressSelected.subscribe((address) => selected.push(address!));
    (cards[1].querySelector('.select-address-button') as HTMLButtonElement).click();
    expect(selected).toEqual([secondAddress]);
  });

  it('renders loading and empty states', () => {
    component.isLoading.set(true);
    component.addresses.set([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.state-card').textContent).toContain('Loading your addresses');

    component.isLoading.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-state').textContent).toContain('No saved addresses yet');
  });

  it('shows address details in a dialog', () => {
    (fixture.nativeElement.querySelector('[aria-label="View address details"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('.details-dialog') as HTMLElement;
    expect(dialog.textContent).toContain('Jane Doe');
    expect(dialog.textContent).toContain('1 Main Street');
    expect(dialog.textContent).toContain('Casablanca');
    expect(dialog.textContent).toContain('20200');
    expect(dialog.textContent).toContain('Morocco');
    expect(dialog.textContent).toContain('+212 600 000 000');
  });

  it('validates and saves a new address', () => {
    fixture.componentRef.setInput('selectable', true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.add-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.isFormOpen()).toBe(true);

    component.saveAddress();
    fixture.detectChanges();
    expect(component.addressForm.touched).toBe(true);
    expect(fixture.nativeElement.querySelector('.form-dialog').textContent).toContain('Enter a name');
    expect(addressService.addAddress).not.toHaveBeenCalled();

    component.addressForm.setValue({
      fullName: ' New Person ',
      phone: ' 0612345678 ',
      street: ' 3 New Street ',
      city: ' Fes ',
      postalCode: '30000',
      country: ' Morocco ',
    });
    component.saveAddress();
    fixture.detectChanges();

    expect(addressService.addAddress).toHaveBeenCalledWith({
      fullName: 'New Person',
      phone: '0612345678',
      street: '3 New Street',
      city: 'Fes',
      postalCode: 30000,
      country: 'Morocco',
    });
    expect(component.addresses()).toHaveLength(3);
    expect(component.isFormOpen()).toBe(false);
    expect(toast.show).toHaveBeenCalledWith('Address added.', 'success', 3500);
  });

  it('edits an existing address and emits the selected replacement', () => {
    const selected: (Address | null)[] = [];
    component.addressSelected.subscribe((address) => selected.push(address));
    fixture.componentRef.setInput('selectable', true);
    fixture.componentRef.setInput('selectedAddressId', 'address-1');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Edit address"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.editingAddress()).toEqual(firstAddress);
    expect(fixture.nativeElement.querySelector('.form-dialog').textContent).toContain('Edit address');

    component.addressForm.patchValue({ fullName: 'Updated Name' });
    component.saveAddress();
    fixture.detectChanges();

    expect(addressService.updateAddress).toHaveBeenCalledWith('address-1', expect.objectContaining({
      fullName: 'Updated Name',
    }));
    expect(component.addresses()[0].fullName).toBe('Updated Name');
    expect(selected[0]).toEqual({ ...firstAddress, fullName: 'Updated Name' });
    expect(toast.show).toHaveBeenCalledWith('Address updated.', 'success', 3500);
  });

  it('reports load and save failures with backend or fallback messages', () => {
    addressService.getMyAddresses.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'load failed' } })),
    );
    component.loadAddresses();
    expect(toast.show).toHaveBeenCalledWith('load failed', 'error', 3500);

    addressService.getMyAddresses.mockReturnValueOnce(throwError(() => ({})));
    component.loadAddresses();
    expect(toast.show).toHaveBeenCalledWith('Unable to load your saved addresses.', 'error', 3500);

    component.openAddForm();
    component.addressForm.setValue({
      fullName: 'New Person',
      phone: '0612345678',
      street: '3 New Street',
      city: 'Fes',
      postalCode: '30000',
      country: 'Morocco',
    });
    addressService.addAddress.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'save failed' } })),
    );
    component.saveAddress();
    expect(toast.show).toHaveBeenCalledWith('save failed', 'error', 3500);

    addressService.addAddress.mockReturnValueOnce(throwError(() => ({})));
    component.saveAddress();
    expect(toast.show).toHaveBeenCalledWith('Unable to save the address.', 'error', 3500);
  });

  it('guards form closing while a save is in progress', () => {
    component.openAddForm();
    component.isSaving.set(true);
    component.closeForm();
    expect(component.isFormOpen()).toBe(true);

    component.isSaving.set(false);
    component.closeForm();
    expect(component.isFormOpen()).toBe(false);
    expect(component.editingAddress()).toBeNull();
  });

  it('deletes an address and clears a selected address', () => {
    const selected: (Address | null)[] = [];
    component.addressSelected.subscribe((address) => selected.push(address));
    fixture.componentRef.setInput('selectedAddressId', 'address-1');

    (fixture.nativeElement.querySelector('[aria-label="Delete address"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.deletingAddress()).toEqual(firstAddress);
    expect(fixture.nativeElement.querySelector('.delete-dialog').textContent).toContain('Address 1');

    component.deleteAddress();
    fixture.detectChanges();

    expect(addressService.deleteAddress).toHaveBeenCalledWith('address-1');
    expect(component.addresses()).toEqual([secondAddress]);
    expect(component.deletingAddress()).toBeNull();
    expect(selected).toEqual([null]);
    expect(toast.show).toHaveBeenCalledWith('Address deleted.', 'success', 3500);
  });

  it('keeps the delete dialog open while deleting and reports failures', () => {
    component.confirmDelete(firstAddress);
    component.isDeleting.set(true);
    component.cancelDelete();
    expect(component.deletingAddress()).toEqual(firstAddress);

    component.isDeleting.set(false);
    component.cancelDelete();
    expect(component.deletingAddress()).toBeNull();

    component.confirmDelete(firstAddress);
    addressService.deleteAddress.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'delete failed' } })),
    );
    component.deleteAddress();
    expect(toast.show).toHaveBeenCalledWith('delete failed', 'error', 3500);

    addressService.deleteAddress.mockReturnValueOnce(throwError(() => ({})));
    component.deleteAddress();
    expect(toast.show).toHaveBeenCalledWith('Unable to delete the address.', 'error', 3500);
  });

  it('ignores deletion without a target or while already deleting', () => {
    component.deleteAddress();
    component.confirmDelete(firstAddress);
    component.isDeleting.set(true);
    component.deleteAddress();

    expect(addressService.deleteAddress).not.toHaveBeenCalled();
  });

  it('does not emit selections when the panel is not selectable', () => {
    const selected: Address[] = [];
    component.addressSelected.subscribe((address) => selected.push(address!));

    component.selectAddress(firstAddress);

    expect(selected).toEqual([]);
  });
});

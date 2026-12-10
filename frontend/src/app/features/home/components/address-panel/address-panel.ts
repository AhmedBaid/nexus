import { CommonModule } from '@angular/common';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Address, AddressRequest, AddressService } from '../../../../core/services/adresse-service/address.service';
import { ToastService } from '../../../../core/services/toast-service/toast.service';

@Component({
  selector: 'app-address-panel',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './address-panel.html',
  styleUrl: './address-panel.css',
})
export class AddressPanelComponent implements OnInit {
  private readonly addressService = inject(AddressService);
  private readonly toastService = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);

  readonly addresses = signal<Address[]>([]);
  readonly selectable = input(false);
  readonly selectedAddressId = input<string | null>(null);
  readonly addressSelected = output<Address | null>();
  readonly isLoading = signal(true);
  readonly viewingAddress = signal<Address | null>(null);
  readonly editingAddress = signal<Address | null>(null);
  readonly deletingAddress = signal<Address | null>(null);
  readonly isFormOpen = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);
  readonly addressForm = this.formBuilder.group({
    fullName: ['', [Validators.required, Validators.maxLength(20)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[0-9\s()-]{8,20}$/)]],
    street: ['', [Validators.required, Validators.maxLength(40)]],
    city: ['', [Validators.required, Validators.maxLength(40)]],
    postalCode: ['', [Validators.required, Validators.pattern(/^\d{1,10}$/)]],
    country: ['', [Validators.required, Validators.maxLength(30)]],
  });

  ngOnInit(): void {
    this.loadAddresses();
  }

  loadAddresses(): void {
    this.isLoading.set(true);
    this.addressService
      .getMyAddresses()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (addresses) => this.addresses.set(addresses),
        error: (error) =>
          this.toastService.show(error.error?.message || 'Unable to load your saved addresses.', 'error', 3500),
      });
  }

  openAddForm(): void {
    this.editingAddress.set(null);
    this.addressForm.reset();
    this.isFormOpen.set(true);
  }

  openEditForm(address: Address): void {
    this.editingAddress.set(address);
    this.addressForm.reset({
      fullName: address.fullName,
      phone: address.phone,
      street: address.street,
      city: address.city,
      postalCode: String(address.postalCode),
      country: address.country,
    });
    this.isFormOpen.set(true);
  }

  closeForm(): void {
    if (this.isSaving()) return;
    this.isFormOpen.set(false);
    this.editingAddress.set(null);
    this.addressForm.reset();
  }

  saveAddress(): void {
    if (this.isSaving()) return;
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }

    const values = this.addressForm.getRawValue();
    const payload: AddressRequest = {
      fullName: values.fullName!.trim(),
      phone: values.phone!.trim(),
      street: values.street!.trim(),
      city: values.city!.trim(),
      postalCode: Number(values.postalCode),
      country: values.country!.trim(),
    };
    const editing = this.editingAddress();
    const request = editing
      ? this.addressService.updateAddress(editing.id, payload)
      : this.addressService.addAddress(payload);

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (address) => {
        if (editing) {
          this.addresses.update((addresses) =>
            addresses.map((item) => (item.id === address.id ? address : item)),
          );
          if (this.selectedAddressId() === address.id) {
            this.selectAddress(address);
          }
        } else {
          this.addresses.update((addresses) => [...addresses, address]);
          this.selectAddress(address);
        }
        this.isFormOpen.set(false);
        this.editingAddress.set(null);
        this.addressForm.reset();
        this.toastService.show(editing ? 'Address updated.' : 'Address added.', 'success', 3500);
      },
      error: (error) => {
        console.error(error);
        this.toastService.show(error.error?.message || 'Unable to save the address.', 'error', 3500);
      }
    });
  }

  selectAddress(address: Address): void {
    if (this.selectable()) {
      this.addressSelected.emit(address);
    }
  }

  confirmDelete(address: Address): void {
    this.deletingAddress.set(address);
  }

  cancelDelete(): void {
    if (!this.isDeleting()) this.deletingAddress.set(null);
  }

  deleteAddress(): void {
    const address = this.deletingAddress();
    if (!address || this.isDeleting()) return;

    this.isDeleting.set(true);
    this.addressService
      .deleteAddress(address.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.addresses.update((addresses) => addresses.filter((item) => item.id !== address.id));
          if (this.selectedAddressId() === address.id) {
            this.addressSelected.emit(null);
          }
          this.deletingAddress.set(null);
          this.toastService.show('Address deleted.', 'success', 3500);
        },
        error: (error) =>
          this.toastService.show(error.error?.message || 'Unable to delete the address.', 'error', 3500),
      });
  }
}

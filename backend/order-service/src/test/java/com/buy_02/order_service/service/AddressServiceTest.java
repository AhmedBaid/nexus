package com.buy_02.order_service.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.buy_02.order_service.dto.request.AddressRequestDto;
import com.buy_02.order_service.exception.GlobalException;
import com.buy_02.order_service.models.Address;
import com.buy_02.order_service.repository.AddressRepository;

class AddressServiceTest {
    private final AddressRepository addressRepository = mock(AddressRepository.class);
    private final AddressService addressService = new AddressService(addressRepository);

    @Test
    void addAddressCopiesEveryFieldAndSavesForTheCurrentUser() {
        when(addressRepository.save(any(Address.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Address saved = addressService.addAddress(request(), "user-1");

        assertEquals("user-1", saved.getUserId());
        assertEquals("Jane Doe", saved.getFullName());
        assertEquals("+212 600 000 000", saved.getPhone());
        assertEquals("1 Main Street", saved.getStreet());
        assertEquals("Casablanca", saved.getCity());
        assertEquals(20200L, saved.getPostalCode());
        assertEquals("Morocco", saved.getCountry());
        verify(addressRepository).save(saved);
    }

    @Test
    void getMyAddressesDelegatesToTheRepository() {
        List<Address> addresses = List.of(address("user-1"), address("user-1"));
        when(addressRepository.findAllByUserId("user-1")).thenReturn(addresses);

        assertSame(addresses, addressService.getMyAddresses("user-1"));
    }

    @Test
    void updateAddressUpdatesOwnedAddresses() {
        Address address = address("user-1");
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address));
        when(addressRepository.save(address)).thenReturn(address);

        Address updated = addressService.updateAddress("address-1", request(), "user-1");

        assertEquals("Jane Doe", updated.getFullName());
        assertEquals("+212 600 000 000", updated.getPhone());
        assertEquals("1 Main Street", updated.getStreet());
        assertEquals("Casablanca", updated.getCity());
        assertEquals(20200L, updated.getPostalCode());
        assertEquals("Morocco", updated.getCountry());
        verify(addressRepository).save(address);
    }

    @Test
    void updateAddressRejectsMissingAndForeignAddresses() {
        when(addressRepository.findById("missing")).thenReturn(Optional.empty());
        when(addressRepository.findById("foreign")).thenReturn(Optional.of(address("other-user")));

        assertStatus(HttpStatus.NOT_FOUND,
                () -> addressService.updateAddress("missing", request(), "user-1"));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> addressService.updateAddress("foreign", request(), "user-1"));
        verify(addressRepository, never()).save(any(Address.class));
    }

    @Test
    void deleteAddressDeletesOwnedAddresses() {
        Address address = address("user-1");
        when(addressRepository.findById("address-1")).thenReturn(Optional.of(address));

        addressService.deleteAddress("address-1", "user-1");

        verify(addressRepository).delete(address);
    }

    @Test
    void deleteAddressRejectsMissingAndForeignAddresses() {
        when(addressRepository.findById("missing")).thenReturn(Optional.empty());
        when(addressRepository.findById("foreign")).thenReturn(Optional.of(address("other-user")));

        assertStatus(HttpStatus.NOT_FOUND,
                () -> addressService.deleteAddress("missing", "user-1"));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> addressService.deleteAddress("foreign", "user-1"));
        verify(addressRepository, never()).delete(any(Address.class));
    }

    private AddressRequestDto request() {
        AddressRequestDto request = new AddressRequestDto();
        request.setFullName("Jane Doe");
        request.setPhone("+212 600 000 000");
        request.setStreet("1 Main Street");
        request.setCity("Casablanca");
        request.setPostalCode(20200L);
        request.setCountry("Morocco");
        return request;
    }

    private Address address(String userId) {
        Address address = new Address();
        address.setId("address-1");
        address.setUserId(userId);
        return address;
    }

    private void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable action) {
        GlobalException error = assertThrows(GlobalException.class, action);
        assertEquals(expected, error.getStatus());
    }
}

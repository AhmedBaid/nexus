package com.buy_02.order_service.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.buy_02.order_service.dto.request.AddressRequestDto;
import com.buy_02.order_service.exception.GlobalException;
import com.buy_02.order_service.models.Address;
import com.buy_02.order_service.repository.AddressRepository;

@Service
public class AddressService {
    private final AddressRepository addressRepository;

    public AddressService(AddressRepository addressRepository) {
        this.addressRepository = addressRepository;
    }

    // add an address
    public Address addAddress(AddressRequestDto address, String userId) {
        Address addressToSave = new Address();

        addressToSave.setUserId(userId);
        addressToSave.setFullName(address.getFullName());
        addressToSave.setPhone(address.getPhone());
        addressToSave.setStreet(address.getStreet());
        addressToSave.setCity(address.getCity());
        addressToSave.setPostalCode(address.getPostalCode());
        addressToSave.setCountry(address.getCountry());

        return addressRepository.save(addressToSave);
    }

    // get my addresses
    public List<Address> getMyAddresses(String userId) {
        return addressRepository.findAllByUserId(userId);
    }

    // update an address
    public Address updateAddress(String addressId, AddressRequestDto request, String userId) {
        Address address = addressRepository
                .findById(addressId)
                .orElseThrow(() -> new GlobalException("adrress not found ", HttpStatus.NOT_FOUND));
        if (!address.getUserId().equals(userId)) {
            throw new GlobalException(
                    "You are not authorized to access this address",
                    HttpStatus.BAD_REQUEST);
        }

        address.setFullName(request.getFullName());
        address.setPhone(request.getPhone());
        address.setStreet(request.getStreet());
        address.setCity(request.getCity());
        address.setPostalCode(request.getPostalCode());
        address.setCountry(request.getCountry());

        return addressRepository.save(address);
    }

    // delate an address
    public void deleteAddress(String addressId, String userId) {
        Address address = addressRepository
                .findById(addressId)
                .orElseThrow(() -> new GlobalException("adrress not found ", HttpStatus.NOT_FOUND));
        if (!address.getUserId().equals(userId)) {
            throw new GlobalException(
                    "You are not authorized to access this address",
                    HttpStatus.BAD_REQUEST);
        }

        addressRepository.delete(address);
    }
}

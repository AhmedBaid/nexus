package com.buy_02.order_service.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.buy_02.order_service.dto.request.AddressRequestDto;
import com.buy_02.order_service.models.Address;
import com.buy_02.order_service.service.AddressService;

import jakarta.validation.Valid;

@RestController
@PreAuthorize("hasRole('CLIENT')")
@RequestMapping("/address")
public class AddressController {
    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    @PostMapping("/add")
    public Address addAddress(@Valid @RequestBody AddressRequestDto address, Principal principal) {
        String userId = principal.getName();
        return addressService.addAddress(address, userId);
    }

    @GetMapping
    public List<Address> getMyAddresses(Principal principal) {
        String userId = principal.getName();
        return addressService.getMyAddresses(userId);
    }

    @PutMapping("/{id}")
    public Address updateAddress(@PathVariable String id, @Valid @RequestBody AddressRequestDto address,
            Principal principal) {
        String userId = principal.getName();
        return addressService.updateAddress(id, address, userId);
    }

    @DeleteMapping("/{id}")
    public void deleteAddress(@PathVariable String id, Principal principal) {
        String userId = principal.getName();
        addressService.deleteAddress(id, userId);
    }
}

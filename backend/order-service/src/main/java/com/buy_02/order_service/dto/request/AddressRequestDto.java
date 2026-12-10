package com.buy_02.order_service.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Digits;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AddressRequestDto {

    @NotBlank(message = "Full name is required")
    @Size(max = 20, message = "Full name must not exceed 20 characters")
    private String fullName;

    @NotBlank(message = "Phone number is required")
    @Pattern(regexp = "^\\+?[0-9\\s()-]{8,20}$", message = "Invalid phone number")
    private String phone;

    @NotBlank(message = "Street is required")
    @Size(max = 40, message = "Street must not exceed 40 characters")
    private String street;

    @NotBlank(message = "City is required")
    @Size(max = 40, message = "City must not exceed 40 characters")
    private String city;

    @NotNull(message = "Postal code is required")
    @Digits(integer = 10, fraction = 0, message = "Postal code must not exceed 10 digits")
    private Long postalCode;

    @NotBlank(message = "Country is required")
    @Size(max = 30, message = "Country must not exceed 30 characters")
    private String country;
}

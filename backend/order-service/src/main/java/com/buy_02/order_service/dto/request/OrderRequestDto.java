package com.buy_02.order_service.dto.request;

import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;

@Getter
public class OrderRequestDto {
    @NotBlank(message = "Address ID is required")
    private String addressId;

    @NotEmpty(message = "At least one product must be selected")
    private List<@NotNull @Valid SelectedProductDto> selectedItems;
}

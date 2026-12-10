package com.api.media_service.client;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.api.media_service.exception.ProductNotFoundException;
import com.api.media_service.exception.UpstreamUnavailableException;

import feign.FeignException;

@ExtendWith(MockitoExtension.class)
class ProductClientTest {

    @Mock
    private ProductApi api;

    @InjectMocks
    private ProductClient client;

    @Test
    void acceptsMatchingOwner() {
        when(api.owner("product-1")).thenReturn(new ProductApi.OwnerView("seller-1"));

        assertThatCode(() -> client.assertOwnedBy("product-1", "seller-1"))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsDifferentOwner() {
        when(api.owner("product-1")).thenReturn(new ProductApi.OwnerView("seller-2"));

        assertThatThrownBy(() -> client.assertOwnedBy("product-1", "seller-1"))
                .isInstanceOf(ProductNotFoundException.class);
    }

    @Test
    void rejectsMissingOwnerResponse() {
        when(api.owner("product-1")).thenReturn(null);

        assertThatThrownBy(() -> client.assertOwnedBy("product-1", "seller-1"))
                .isInstanceOf(ProductNotFoundException.class);
    }

    @Test
    void mapsMissingProduct() {
        FeignException.NotFound notFound = mock(FeignException.NotFound.class);
        when(api.owner("missing")).thenThrow(notFound);

        assertThatThrownBy(() -> client.assertOwnedBy("missing", "seller-1"))
                .isInstanceOf(ProductNotFoundException.class);
    }

    @Test
    void mapsUpstreamFailure() {
        FeignException unavailable = mock(FeignException.class);
        when(api.owner("product-1")).thenThrow(unavailable);

        assertThatThrownBy(() -> client.assertOwnedBy("product-1", "seller-1"))
                .isInstanceOf(UpstreamUnavailableException.class);
    }
}

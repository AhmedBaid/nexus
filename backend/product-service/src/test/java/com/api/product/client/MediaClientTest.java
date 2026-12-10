package com.api.product.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import feign.FeignException;

@ExtendWith(MockitoExtension.class)
class MediaClientTest {

    @Mock
    private MediaApi api;

    @Test
    void returnsEmptyMapForNoProductIds() {
        MediaClient client = new MediaClient(api, "X-User-Id", "X-User-Role");

        assertThat(client.imageUrls(List.of())).isEmpty();
    }

    @Test
    void loadsImageUrlsForProducts() {
        MediaClient client = new MediaClient(api, "X-User-Id", "X-User-Role");
        Map<String, List<String>> urls = Map.of("product-1", List.of("image.jpg"));
        when(api.imagesByProducts(List.of("product-1"))).thenReturn(urls);

        assertThat(client.imageUrls(List.of("product-1"))).isEqualTo(urls);
    }

    @Test
    void returnsNullWhenImageServiceFails() {
        MediaClient client = new MediaClient(api, "X-User-Id", "X-User-Role");
        when(api.imagesByProducts(any())).thenThrow(mock(FeignException.class));

        assertThat(client.imageUrls(List.of("product-1"))).isNull();
    }

    @Test
    void sendsDeletionHeadersAndIgnoresMediaFailure() {
        MediaClient client = new MediaClient(api, "X-User-Id", "X-User-Role");

        client.deleteImagesOf("product-1", "seller-1");

        verify(api).deleteByProduct("product-1", Map.of(
                "X-User-Id", "seller-1",
                "X-User-Role", "SELLER"));

        org.mockito.Mockito.doThrow(mock(FeignException.class))
                .when(api).deleteByProduct(eq("product-2"), any());
        client.deleteImagesOf("product-2", "seller-1");
    }
}

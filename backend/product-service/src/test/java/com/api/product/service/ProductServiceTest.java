package com.api.product.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;

import com.api.product.client.MediaClient;
import com.api.product.dto.ProductRequest;
import com.api.product.exception.InsufficientStockException;
import com.api.product.exception.ProductNotFoundException;
import com.api.product.model.Product;
import com.api.product.model.ProductCategory;
import com.api.product.repository.ProductRepository;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository repository;

    @Mock
    private MediaClient mediaClient;

    @Mock
    private MongoTemplate mongoTemplate;

    @InjectMocks
    private ProductService service;

    @Test
    void create_trimsNameAndAssignsSeller() {
        var request = new ProductRequest("  Keyboard  ", "Mechanical keyboard", 99.99, 3L,
                ProductCategory.Electronics);
        when(repository.save(any(Product.class))).thenAnswer(invocation -> {
            Product product = invocation.getArgument(0);
            product.setId("product-1");
            return product;
        });

        var result = service.create(request, "seller-1");

        var saved = ArgumentCaptor.forClass(Product.class);
        verify(repository).save(saved.capture());
        assertEquals("Keyboard", saved.getValue().getName());
        assertEquals("Mechanical keyboard", saved.getValue().getDescription());
        assertEquals(99.99, saved.getValue().getPrice());
        assertEquals(3L, saved.getValue().getQuantity());
        assertEquals(ProductCategory.Electronics, saved.getValue().getCategory());
        assertEquals("seller-1", saved.getValue().getUserId());
        assertEquals("product-1", result.id());
        assertEquals(ProductCategory.Electronics, result.category());
        assertEquals(List.of(), result.imageUrls());
    }

    @Test
    void search_combinesNameCategoryPriceAndPagination() {
        var pageable = PageRequest.of(0, 2, Sort.by(Sort.Direction.ASC, "price"));
        var first = product("product-1", "seller-1");
        var second = product("product-2", "seller-2");
        when(mongoTemplate.count(any(Query.class), eq(Product.class))).thenReturn(2L);
        when(mongoTemplate.find(any(Query.class), eq(Product.class))).thenReturn(List.of(first, second));
        when(mediaClient.imageUrls(List.of("product-1", "product-2")))
                .thenReturn(Map.of("product-1", List.of("https://cdn.example/one.png")));

        var result = service.search(
                pageable, "  keyboard ", ProductCategory.Electronics, 50.0, 120.0);

        assertEquals(2, result.getTotalElements());
        assertEquals(List.of("https://cdn.example/one.png"), result.getContent().get(0).imageUrls());
        assertEquals(List.of(), result.getContent().get(1).imageUrls());
        var queryCaptor = ArgumentCaptor.forClass(Query.class);
        verify(mongoTemplate).find(queryCaptor.capture(), eq(Product.class));
        var query = queryCaptor.getValue();
        assertEquals(ProductCategory.Electronics, query.getQueryObject().get("category"));
        assertEquals(Map.of("$gte", 50.0, "$lte", 120.0), query.getQueryObject().get("price"));
        assertEquals(0, query.getSkip());
        assertEquals(2, query.getLimit());
        assertTrue(query.getQueryObject().get("name").toString().contains("keyboard"));
        verify(mediaClient).imageUrls(List.of("product-1", "product-2"));
    }

    @Test
    void list_usesAnUnfilteredPagedQuery() {
        var pageable = PageRequest.of(1, 5, Sort.by(Sort.Direction.DESC, "createdAt"));
        var product = product("product-1", "seller-1");
        when(mongoTemplate.count(any(Query.class), eq(Product.class))).thenReturn(11L);
        when(mongoTemplate.find(any(Query.class), eq(Product.class))).thenReturn(List.of(product));
        when(mediaClient.imageUrls(List.of("product-1"))).thenReturn(Map.of("product-1", List.of("image-url")));

        var result = service.list(pageable);

        assertEquals(11, result.getTotalElements());
        assertEquals(3, result.getTotalPages());
        assertEquals(pageable, result.getPageable());
        assertEquals(List.of("image-url"), result.getContent().getFirst().imageUrls());
        var countQuery = ArgumentCaptor.forClass(Query.class);
        verify(mongoTemplate).count(countQuery.capture(), eq(Product.class));
        assertEquals(Map.of(), countQuery.getValue().getQueryObject());
    }

    @Test
    void search_supportsEitherPriceBoundAndIgnoresBlankName() {
        when(mongoTemplate.count(any(Query.class), eq(Product.class))).thenReturn(0L, 0L);
        when(mongoTemplate.find(any(Query.class), eq(Product.class)))
                .thenReturn(List.of())
                .thenReturn(List.of());
        when(mediaClient.imageUrls(List.of())).thenReturn(Map.of());

        service.search(PageRequest.of(0, 20), "  ", null, 20.0, null);
        service.search(PageRequest.of(0, 20), null, null, null, 80.0);

        var queries = ArgumentCaptor.forClass(Query.class);
        verify(mongoTemplate, times(2)).find(queries.capture(), eq(Product.class));
        var minimumOnly = queries.getAllValues().getFirst().getQueryObject();
        var maximumOnly = queries.getAllValues().getLast().getQueryObject();
        assertEquals(Map.of("$gte", 20.0), minimumOnly.get("price"));
        assertEquals(Map.of("$lte", 80.0), maximumOnly.get("price"));
        assertFalse(minimumOnly.containsKey("name"));
        assertFalse(minimumOnly.containsKey("category"));
    }

    @Test
    void search_rejectsNegativeNonFiniteAndInvertedPriceRanges() {
        var pageable = PageRequest.of(0, 20);
        for (double invalidPrice : List.of(-1.0, Double.POSITIVE_INFINITY)) {
            assertThrows(IllegalArgumentException.class,
                    () -> service.search(pageable, null, null, invalidPrice, null));
            assertThrows(IllegalArgumentException.class,
                    () -> service.search(pageable, null, null, null, invalidPrice));
        }
        assertThrows(IllegalArgumentException.class,
                () -> service.search(pageable, null, null, 20.0, 10.0));
        verifyNoInteractions(mongoTemplate);
    }

    @Test
    void listMine_queriesOwnerAndKeepsNullImagesWhenMediaIsUnavailable() {
        var pageable = PageRequest.of(0, 20);
        var product = product("product-1", "seller-1");
        when(repository.findByUserId("seller-1", pageable)).thenReturn(new PageImpl<>(List.of(product), pageable, 1));
        when(mediaClient.imageUrls(List.of("product-1"))).thenReturn(null);

        var result = service.listMine("seller-1", pageable);

        assertNull(result.getContent().getFirst().imageUrls());
        verify(repository).findByUserId("seller-1", pageable);
    }

    @Test
    void get_returnsProductWithImages() {
        var product = product("product-1", "seller-1");
        when(repository.findById("product-1")).thenReturn(Optional.of(product));
        when(mediaClient.imageUrls(List.of("product-1"))).thenReturn(Map.of("product-1", List.of("image-url")));

        var result = service.get("product-1");

        assertEquals("product-1", result.id());
        assertEquals(List.of("image-url"), result.imageUrls());
    }

    @Test
    void get_throwsWhenProductDoesNotExist() {
        when(repository.findById("missing")).thenReturn(Optional.empty());

        assertThrows(ProductNotFoundException.class, () -> service.get("missing"));
        verify(mediaClient, never()).imageUrls(any());
    }

    @Test
    void update_changesOwnedProductAndReturnsImages() {
        var product = product("product-1", "seller-1");
        var request = new ProductRequest("  Updated keyboard ", "New description", 129.99, 5L,
                ProductCategory.Games);
        when(repository.findById("product-1")).thenReturn(Optional.of(product));
        when(repository.save(product)).thenReturn(product);
        when(mediaClient.imageUrls(List.of("product-1"))).thenReturn(Map.of());

        var result = service.update("product-1", request, "seller-1");

        assertEquals("Updated keyboard", product.getName());
        assertEquals("New description", product.getDescription());
        assertEquals(129.99, product.getPrice());
        assertEquals(5L, product.getQuantity());
        assertEquals(ProductCategory.Games, product.getCategory());
        assertEquals(List.of(), result.imageUrls());
        verify(repository).save(product);
    }

    @Test
    void update_throwsWhenProductBelongsToAnotherSeller() {
        var product = product("product-1", "seller-1");
        when(repository.findById("product-1")).thenReturn(Optional.of(product));

        assertThrows(ProductNotFoundException.class,
                () -> service.update("product-1",
                        new ProductRequest("Keyboard", null, 1.0, 1L, ProductCategory.Electronics), "seller-2"));
        verify(repository, never()).save(any(Product.class));
    }

    @Test
    void delete_removesOwnedProductAndItsImages() {
        var product = product("product-1", "seller-1");
        when(repository.findById("product-1")).thenReturn(Optional.of(product));

        service.delete("product-1", "seller-1");

        verify(repository).delete(product);
        verify(mediaClient).deleteImagesOf("product-1", "seller-1");
    }

    @Test
    void delete_hidesProductsOwnedByAnotherSeller() {
        var product = product("product-1", "seller-1");
        when(repository.findById("product-1")).thenReturn(Optional.of(product));

        assertThrows(ProductNotFoundException.class,
                () -> service.delete("product-1", "seller-2"));

        verify(repository, never()).delete(any(Product.class));
        verify(mediaClient, never()).deleteImagesOf(any(), any());
    }

    @Test
    void ownerOf_returnsProductOwner() {
        when(repository.findById("product-1")).thenReturn(Optional.of(product("product-1", "seller-1")));

        assertEquals("seller-1", service.ownerOf("product-1"));
    }

    @Test
    void stock_returnsCurrentQuantity() {
        when(repository.findById("product-1")).thenReturn(Optional.of(product("product-1", "seller-1")));

        assertEquals(3L, service.stock("product-1"));
    }

    @Test
    void stock_throwsWhenProductDoesNotExist() {
        when(repository.findById("missing")).thenReturn(Optional.empty());

        assertThrows(ProductNotFoundException.class, () -> service.stock("missing"));
    }

    @Test
    void decreaseStock_subtractsAvailableQuantity() {
        var product = product("product-1", "seller-1");
        product.setQuantity(3L);
        product.setCategory(ProductCategory.Electronics);
        when(repository.findById("product-1")).thenReturn(Optional.of(product));
        when(repository.save(product)).thenReturn(product);

        long remaining = service.decreaseStock("product-1", 2L, "seller-1");

        assertEquals(1L, remaining);
        verify(repository).save(product);
    }

    @Test
    void decreaseStock_rejectsWhenStockIsInsufficient() {
        var product = product("product-1", "seller-1");
        product.setQuantity(1L);
        when(repository.findById("product-1")).thenReturn(Optional.of(product));

        assertThrows(InsufficientStockException.class,
                () -> service.decreaseStock("product-1", 2L, "seller-1"));
    }

    @Test
    void decreaseStock_rejectsNonPositiveQuantitiesBeforeQuerying() {
        assertThrows(IllegalArgumentException.class,
                () -> service.decreaseStock("product-1", 0L, "seller-1"));
        assertThrows(IllegalArgumentException.class,
                () -> service.decreaseStock("product-1", -1L, "seller-1"));
        verifyNoInteractions(repository);
    }

    @Test
    void increaseStock_addsQuantityForTheOwningSeller() {
        var product = product("product-1", "seller-1");
        product.setQuantity(3L);
        when(repository.findById("product-1")).thenReturn(Optional.of(product));
        when(repository.save(product)).thenReturn(product);

        long updated = service.increaseStock("product-1", 2L, "seller-1");

        assertEquals(5L, updated);
        verify(repository).save(product);
    }

    @Test
    void increaseStock_rejectsNonPositiveQuantitiesBeforeQuerying() {
        assertThrows(IllegalArgumentException.class,
                () -> service.increaseStock("product-1", 0L, "seller-1"));
        assertThrows(IllegalArgumentException.class,
                () -> service.increaseStock("product-1", -1L, "seller-1"));
        verifyNoInteractions(repository);
    }

    private static Product product(String id, String userId) {
        var product = new Product();
        product.setId(id);
        product.setName("Keyboard");
        product.setDescription("Mechanical keyboard");
        product.setPrice(99.99);
        product.setQuantity(3L);
        product.setUserId(userId);
        product.setCreatedAt(Instant.EPOCH);
        product.setUpdatedAt(Instant.EPOCH);
        return product;
    }
}

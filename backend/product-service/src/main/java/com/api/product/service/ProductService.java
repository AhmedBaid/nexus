package com.api.product.service;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import com.api.product.client.MediaClient;
import com.api.product.dto.ProductRequest;
import com.api.product.dto.ProductResponse;
import com.api.product.exception.InsufficientStockException;
import com.api.product.exception.ProductNotFoundException;
import com.api.product.model.Product;
import com.api.product.model.ProductCategory;
import com.api.product.repository.ProductRepository;

import lombok.RequiredArgsConstructor;

/**
 * ProductService
 */
@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository repo;
    private final MediaClient mediaClient;
    private final MongoTemplate mongoTemplate;

    public ProductResponse create(ProductRequest req, String sellerId) {
        Product p = new Product();
        p.setUserId(sellerId);
        apply(p, req);
        return ProductResponse.from(repo.save(p), List.of());
    }

    public Page<ProductResponse> list(Pageable pageable) {
        return search(pageable, null, null, null, null);
    }

    public Page<ProductResponse> search(
            Pageable pageable,
            String name,
            ProductCategory category,
            Double minPrice,
            Double maxPrice) {
        if (minPrice != null && (!Double.isFinite(minPrice) || minPrice < 0)
                || maxPrice != null && (!Double.isFinite(maxPrice) || maxPrice < 0)) {
            throw new IllegalArgumentException("Price filters must be finite and non-negative");
        }
        if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
            throw new IllegalArgumentException("Minimum price cannot exceed maximum price");
        }

        Query filterQuery = productFilter(name, category, minPrice, maxPrice);
        long total = mongoTemplate.count(filterQuery, Product.class);
        List<Product> products = mongoTemplate.find(
                productFilter(name, category, minPrice, maxPrice).with(pageable),
                Product.class);
        return withImages(new PageImpl<>(products, pageable, total));
    }

    public Page<ProductResponse> listMine(String userId, Pageable pageable) {
        return withImages(repo.findByUserId(userId, pageable));
    }

    public ProductResponse get(String id) {
        return one(find(id));
    }

    public ProductResponse update(String id, ProductRequest req, String userId) {
        Product p = findOwned(id, userId);
        apply(p, req);
        return one(repo.save(p));
    }

    public void delete(String id, String userId) {
        Product p = findOwned(id, userId);
        repo.delete(p);
        mediaClient.deleteImagesOf(p.getId(), userId);
    }

    public String ownerOf(String id) {
        return find(id).getUserId();
    }

    /** Current available stock of a product. */
    public Long stock(String id) {
        return find(id).getQuantity();
    }

    /** Subtracts stock after confirming the product belongs to the seller. */
    public Long decreaseStock(String id, long requestedQuantity, String sellerId) {
        if (requestedQuantity <= 0) {
            throw new IllegalArgumentException("Stock reduction quantity must be positive");
        }

        Product product = findOwned(id, sellerId);
        if (product.getQuantity() < requestedQuantity) {
            throw new InsufficientStockException(id);
        }

        product.setQuantity(product.getQuantity() - requestedQuantity);
        return repo.save(product).getQuantity();
    }

    /** Adds stock after confirming the product belongs to the seller. */
    public Long increaseStock(String id, long requestedQuantity, String sellerId) {
        if (requestedQuantity <= 0) {
            throw new IllegalArgumentException("Stock increase quantity must be positive");
        }

        Product product = findOwned(id, sellerId);
        product.setQuantity(Math.addExact(product.getQuantity(), requestedQuantity));
        return repo.save(product).getQuantity();
    }

    private Product find(String id) {
        return repo.findById(id).orElseThrow(() -> new ProductNotFoundException(id));
    }

    private Product findOwned(String id, String sellerId) {
        Product p = find(id);
        if (!p.getUserId().equals(sellerId)) {
            throw new ProductNotFoundException(id);
        }
        return p;
    }

    private ProductResponse one(Product p) {
        Map<String, List<String>> images = mediaClient.imageUrls(List.of(p.getId()));
        return ProductResponse.from(p, urlsOf(images, p.getId()));
    }

    private Page<ProductResponse> withImages(Page<Product> page) {
        List<String> ids = page.getContent().stream().map(Product::getId).toList();
        Map<String, List<String>> images = mediaClient.imageUrls(ids);
        return page.map(p -> ProductResponse.from(p, urlsOf(images, p.getId())));
    }

    private static List<String> urlsOf(Map<String, List<String>> images, String productId) {
        return images == null ? null : images.getOrDefault(productId, List.of());
    }

    private static Query productFilter(
            String name,
            ProductCategory category,
            Double minPrice,
            Double maxPrice) {
        Query query = new Query();
        if (name != null && !name.isBlank()) {
            query.addCriteria(Criteria.where("name")
                    .regex(Pattern.compile(Pattern.quote(name.trim()), Pattern.CASE_INSENSITIVE)));
        }
        if (category != null) {
            query.addCriteria(Criteria.where("category").is(category));
        }
        if (minPrice != null || maxPrice != null) {
            Criteria priceCriteria = Criteria.where("price");
            if (minPrice != null) {
                priceCriteria.gte(minPrice);
            }
            if (maxPrice != null) {
                priceCriteria.lte(maxPrice);
            }
            query.addCriteria(priceCriteria);
        }
        return query;
    }

    private void apply(Product p, ProductRequest r) {
        p.setName(r.name().trim());
        p.setDescription(r.description());
        p.setPrice(r.price());
        p.setQuantity(r.quantity());
        p.setCategory(r.category());
    }
}

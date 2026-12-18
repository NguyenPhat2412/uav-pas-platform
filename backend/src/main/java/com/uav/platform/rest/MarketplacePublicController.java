package com.uav.platform.rest;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.response.MarketplaceListingDetailResponse;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MarketplaceStorefrontResponse;
import com.uav.platform.enums.ListingType;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.PricingModel;
import com.uav.platform.service.MarketplaceCatalogService;
import com.uav.platform.service.ProviderDocumentMediaService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.net.URI;

@RestController
@RequestMapping(ApiRoutes.Marketplace.PUBLIC_BASE)
@RequiredArgsConstructor
public class MarketplacePublicController {

    private final MarketplaceCatalogService catalogService;
    private final ProviderDocumentMediaService documentMediaService;

    @GetMapping(ApiRoutes.Marketplace.PUBLIC_LISTINGS)
    public ResponseEntity<PageResponse<MarketplaceListingResponse>> listListings(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) ListingType listingType,
            @RequestParam(required = false) MissionType missionType,
            @RequestParam(required = false) PricingModel pricingModel,
            @RequestParam(required = false) String province,
            @RequestParam(required = false) BigDecimal maxPriceVnd,
            @RequestParam(required = false) Long categoryServiceId,
            @RequestParam(required = false) String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        String effectiveKeyword = (q != null && !q.isBlank()) ? q : keyword;
        return ResponseEntity.ok(
                catalogService.listPublicListings(
                        effectiveKeyword,
                        category,
                        listingType,
                        missionType,
                        pricingModel,
                        province,
                        maxPriceVnd,
                        categoryServiceId,
                        PageRequest.of(
                                Math.max(0, page),
                                Math.min(Math.max(size, 1), 50),
                                resolveListingSort(sortBy))));
    }

    private static Sort resolveListingSort(String sortBy) {
        if (sortBy == null || sortBy.isBlank()) {
            return Sort.unsorted();
        }
        return switch (sortBy.trim().toLowerCase()) {
            case "price_asc" -> Sort.by(Sort.Order.asc("basePriceVnd"), Sort.Order.desc("id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("basePriceVnd"), Sort.Order.desc("id"));
            case "rating" ->
                    Sort.by(
                            Sort.Order.desc("ratingAvg"),
                            Sort.Order.desc("bookingCount"),
                            Sort.Order.desc("id"));
            default -> Sort.unsorted();
        };
    }

    @GetMapping(ApiRoutes.Marketplace.PUBLIC_LISTING_BY_SLUG)
    public ResponseEntity<MarketplaceListingDetailResponse> getListing(@PathVariable String slug) {
        return ResponseEntity.ok(catalogService.getPublicListingBySlug(slug));
    }

    @GetMapping(ApiRoutes.Marketplace.PUBLIC_PROVIDER_BY_SLUG)
    public ResponseEntity<MarketplaceStorefrontResponse> getStorefront(@PathVariable String slug) {
        return ResponseEntity.ok(catalogService.getPublicStorefrontBySlug(slug));
    }

    @GetMapping(ApiRoutes.Marketplace.PUBLIC_COVER_BY_MEDIA_ID)
    public ResponseEntity<Void> getPublicCover(@PathVariable Long mediaId) {
        return ResponseEntity.status(302)
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
                .location(URI.create(documentMediaService.publicCoverSignedUrl(mediaId)))
                .build();
    }
}

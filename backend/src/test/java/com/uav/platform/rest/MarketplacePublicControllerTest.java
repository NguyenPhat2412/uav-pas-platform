package com.uav.platform.rest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dto.response.MarketplaceListingDetailResponse;
import com.uav.platform.dto.response.MarketplaceListingResponse;
import com.uav.platform.dto.response.MarketplaceStorefrontResponse;
import com.uav.platform.enums.ListingType;
import com.uav.platform.enums.MissionType;
import com.uav.platform.enums.PricingModel;
import com.uav.platform.service.MarketplaceCatalogService;
import com.uav.platform.service.ProviderDocumentMediaService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.math.BigDecimal;
import java.net.URI;

class MarketplacePublicControllerTest {

    private MarketplaceCatalogService catalogService;
    private ProviderDocumentMediaService documentMediaService;
    private MarketplacePublicController controller;

    @BeforeEach
    void setUp() {
        catalogService = mock(MarketplaceCatalogService.class);
        documentMediaService = mock(ProviderDocumentMediaService.class);
        controller = new MarketplacePublicController(catalogService, documentMediaService);
    }

    @Test
    void listListingsResolvesKeywordPagingAndAllSortModes() {
        PageResponse<MarketplaceListingResponse> empty = PageResponse.from(null);
        when(catalogService.listPublicListings(
                        any(), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(empty);

        // price_asc + q overrides keyword + negative page / oversized page clamped
        controller.listListings(
                "lidar",
                "ignored",
                "MAPPING",
                ListingType.FLIGHT_SERVICE,
                MissionType.AREA_INSPECTION,
                PricingModel.PER_PACKAGE,
                "Hanoi",
                new BigDecimal("1000000"),
                5L,
                "  PRICE_ASC ",
                -2,
                100);
        ArgumentCaptor<Pageable> pageableCap = ArgumentCaptor.forClass(Pageable.class);
        verify(catalogService)
                .listPublicListings(
                        eq("lidar"),
                        eq("MAPPING"),
                        eq(ListingType.FLIGHT_SERVICE),
                        eq(MissionType.AREA_INSPECTION),
                        eq(PricingModel.PER_PACKAGE),
                        eq("Hanoi"),
                        eq(new BigDecimal("1000000")),
                        eq(5L),
                        pageableCap.capture());
        Pageable p1 = pageableCap.getValue();
        assertEquals(0, p1.getPageNumber());
        assertEquals(50, p1.getPageSize());
        assertEquals(Sort.by(Sort.Order.asc("basePriceVnd"), Sort.Order.desc("id")), p1.getSort());

        // price_desc + blank q falls back to keyword + size < 1 clamped to 1
        reset(catalogService);
        when(catalogService.listPublicListings(
                        any(), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(empty);
        controller.listListings(
                "   ", "drone", null, null, null, null, null, null, null, "price_desc", 1, 0);
        verify(catalogService)
                .listPublicListings(
                        eq("drone"),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        pageableCap.capture());
        Pageable p2 = pageableCap.getValue();
        assertEquals(1, p2.getPageNumber());
        assertEquals(1, p2.getPageSize());
        assertEquals(Sort.by(Sort.Order.desc("basePriceVnd"), Sort.Order.desc("id")), p2.getSort());

        // rating sort
        reset(catalogService);
        when(catalogService.listPublicListings(
                        any(), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(empty);
        controller.listListings(
                null, null, null, null, null, null, null, null, null, "rating", 0, 12);
        verify(catalogService)
                .listPublicListings(
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        isNull(),
                        pageableCap.capture());
        assertEquals(
                Sort.by(
                        Sort.Order.desc("ratingAvg"),
                        Sort.Order.desc("bookingCount"),
                        Sort.Order.desc("id")),
                pageableCap.getValue().getSort());

        // null, blank, and unknown sortBy -> unsorted
        for (String sort : new String[] {null, "  ", "newest"}) {
            reset(catalogService);
            when(catalogService.listPublicListings(
                            any(), any(), any(), any(), any(), any(), any(), any(), any()))
                    .thenReturn(empty);
            ResponseEntity<PageResponse<MarketplaceListingResponse>> res =
                    controller.listListings(
                            null, null, null, null, null, null, null, null, null, sort, 0, 12);
            assertEquals(HttpStatus.OK, res.getStatusCode());
            verify(catalogService)
                    .listPublicListings(
                            isNull(),
                            isNull(),
                            isNull(),
                            isNull(),
                            isNull(),
                            isNull(),
                            isNull(),
                            isNull(),
                            pageableCap.capture());
            assertTrue(pageableCap.getValue().getSort().isUnsorted());
        }
    }

    @Test
    void getListingStorefrontAndPublicCoverDelegateProperly() {
        MarketplaceListingDetailResponse detail = mock(MarketplaceListingDetailResponse.class);
        when(catalogService.getPublicListingBySlug("aerial-survey")).thenReturn(detail);
        ResponseEntity<MarketplaceListingDetailResponse> detailRes =
                controller.getListing("aerial-survey");
        assertEquals(HttpStatus.OK, detailRes.getStatusCode());
        assertSame(detail, detailRes.getBody());

        MarketplaceStorefrontResponse storefront = mock(MarketplaceStorefrontResponse.class);
        when(catalogService.getPublicStorefrontBySlug("sky-team")).thenReturn(storefront);
        ResponseEntity<MarketplaceStorefrontResponse> sfRes = controller.getStorefront("sky-team");
        assertEquals(HttpStatus.OK, sfRes.getStatusCode());
        assertSame(storefront, sfRes.getBody());

        when(documentMediaService.publicCoverSignedUrl(42L))
                .thenReturn("https://cdn.example/cover.jpg");
        ResponseEntity<Void> coverRes = controller.getPublicCover(42L);
        assertEquals(HttpStatus.FOUND, coverRes.getStatusCode());
        assertEquals(
                URI.create("https://cdn.example/cover.jpg"), coverRes.getHeaders().getLocation());
        assertEquals(
                "public, max-age=300", coverRes.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL));
    }
}

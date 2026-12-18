package com.uav.platform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IMarketplaceListingDao;
import com.uav.platform.dao.IMissionReviewDao;
import com.uav.platform.entity.MarketplaceListing;
import com.uav.platform.entity.ProviderProfile;
import com.uav.platform.enums.ListingModerationStatus;
import com.uav.platform.enums.ProviderVerificationStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MarketplaceMapper;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

class MarketplaceCatalogServiceImplTest {

    private final IMarketplaceListingDao listings = mock(IMarketplaceListingDao.class);
    private final IMissionReviewDao reviews = mock(IMissionReviewDao.class);
    private final MarketplaceCatalogServiceImpl service =
            new MarketplaceCatalogServiceImpl(listings, reviews, new MarketplaceMapper());

    @Test
    void publicListingBySlugHiddenUnlessProviderVerifiedOrOfficial() {
        ProviderProfile provider = new ProviderProfile();
        provider.setId(5L);
        MarketplaceListing listing = new MarketplaceListing();
        listing.setId(9L);
        listing.setSlug("survey");
        listing.setTitle("Survey");
        listing.setModerationStatus(ListingModerationStatus.PUBLISHED);
        listing.setProvider(provider);
        when(listings.findBySlug("survey")).thenReturn(Optional.of(listing));
        when(reviews.findTop20ByMissionListingIdOrderByUpdatedAtDescIdDesc(9L))
                .thenReturn(List.of());

        for (ProviderVerificationStatus status :
                List.of(
                        ProviderVerificationStatus.PENDING_REVIEW,
                        ProviderVerificationStatus.REJECTED,
                        ProviderVerificationStatus.SUSPENDED)) {
            provider.setVerificationStatus(status);
            SystemException ex =
                    assertThrows(
                            SystemException.class, () -> service.getPublicListingBySlug("survey"));
            assertEquals("LISTING_NOT_FOUND", ex.getCode());
        }

        provider.setVerificationStatus(ProviderVerificationStatus.VERIFIED);
        assertNotNull(service.getPublicListingBySlug("survey"));

        listing.setProvider(null); // official platform listing
        assertNotNull(service.getPublicListingBySlug("survey"));
    }
}

package com.uav.platform.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IUiTranslationDao;
import com.uav.platform.entity.UiTranslation;
import com.uav.platform.service.UiTranslationService;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.DefaultApplicationArguments;

import java.util.List;

class ConfigInitializersUnitTest {

    @Test
    @SuppressWarnings("unchecked")
    void uiTranslationInitializerSeedsMissingKeysAndInvalidatesCacheIdempotently() {
        IUiTranslationDao dao = mock(IUiTranslationDao.class);
        UiTranslationService service = mock(UiTranslationService.class);
        UiTranslationDataInitializer initializer = new UiTranslationDataInitializer(dao, service);

        when(dao.findByLocaleOrderByTranslationKeyAsc(anyString())).thenReturn(List.of());
        initializer.run(new DefaultApplicationArguments());

        ArgumentCaptor<List<UiTranslation>> savedBatches = ArgumentCaptor.forClass(List.class);
        verify(dao, atLeastOnce()).saveAll(savedBatches.capture());
        verify(service, times(1)).invalidateCache();

        List<UiTranslation> allSaved =
                savedBatches.getAllValues().stream().flatMap(List::stream).toList();
        assertFalse(allSaved.isEmpty());
        assertTrue(allSaved.stream().allMatch(t -> "SYSTEM".equals(t.getUpdatedBy())));

        // Re-running when all keys already exist inserts nothing and does not invalidate cache
        reset(dao, service);
        when(dao.findByLocaleOrderByTranslationKeyAsc("vi"))
                .thenReturn(allSaved.stream().filter(t -> "vi".equals(t.getLocale())).toList());
        when(dao.findByLocaleOrderByTranslationKeyAsc("en"))
                .thenReturn(allSaved.stream().filter(t -> "en".equals(t.getLocale())).toList());
        when(dao.findByLocaleOrderByTranslationKeyAsc("ja"))
                .thenReturn(allSaved.stream().filter(t -> "ja".equals(t.getLocale())).toList());

        initializer.run(new DefaultApplicationArguments());
        verify(dao, never()).saveAll(anyList());
        verify(service, never()).invalidateCache();

        // Repository exception is caught and logged gracefully without aborting startup
        reset(dao, service);
        when(dao.findByLocaleOrderByTranslationKeyAsc(anyString()))
                .thenThrow(new IllegalStateException("db unavailable"));
        assertDoesNotThrow(() -> initializer.run(new DefaultApplicationArguments()));
        verify(service, never()).invalidateCache();
    }
}

'use client';

import {useCallback} from 'react';
import {displayLabel} from '@/lib/presentation';
import {useI18n} from '@/providers/I18nContext';
import type {PlatformAlert} from '@/types/alerts.types';

/** Renders an alert's message key with its params; translates component/source/status names in params. */
export function useAlertMessage() {
    const {t} = useI18n();
    return useCallback((alert: PlatformAlert) => {
        const params: Record<string, string | number> = {...alert.params};
        if (typeof params.component === 'string') {
            const key = `admin.health.component.${params.component}`;
            const name = t(key);
            params.component = name === key ? params.component : name;
        }
        if (typeof params.source === 'string') params.source = t(`adminPlatform.alerts.sources.${params.source}`);
        if (typeof params.status === 'string') params.status = displayLabel(params.status);
        const text = t(alert.messageKey, params);
        return text === alert.messageKey ? alert.code : text;
    }, [t]);
}

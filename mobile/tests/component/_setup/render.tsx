import React, {type ReactElement, type ReactNode} from 'react';
import {render} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nProvider} from '@/providers/I18nContext';
import {TextSizeProvider} from '@/providers/TextSizeContext';

/** Renders with the real i18n catalog (vi) and a fresh retry-free query client. */
export function renderWithProviders(ui: ReactElement) {
    const client = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    const Wrapper = ({children}: {children: ReactNode}) => (
        <QueryClientProvider client={client}>
            <I18nProvider><TextSizeProvider>{children}</TextSizeProvider></I18nProvider>
        </QueryClientProvider>
    );
    return {client, ...render(ui, {wrapper: Wrapper})};
}

'use client';

import {useContext} from 'react';
import {QueryClientContext} from '@tanstack/react-query';

/** Returns true when mounted inside a React Query provider (used by optional embedded strips). */
export function useQueryClientAvailable(): boolean {
    return Boolean(useContext(QueryClientContext));
}

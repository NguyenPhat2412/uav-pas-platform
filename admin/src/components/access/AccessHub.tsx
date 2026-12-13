'use client';

import {RoleMatrix} from '@/components/access/RoleMatrix';
import type {AccessTab} from '@/types/access.types';

export type {AccessTab};

/** Unified interactive Permission Matrix — removes redundant 4-tab split while keeping legacy URLs working. */
export function AccessHub({tab}: { tab: AccessTab }) {
    return <RoleMatrix initialView={tab === 'templates' ? 'byRole' : 'matrix'}/>;
}

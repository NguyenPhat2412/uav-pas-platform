import {vi} from 'vitest';
import {parseSiteInfo} from '@/utils/site-info-parser';

/** For `vi.mock('@/hooks/useSiteInfo', () => import('../_setup/site-info-mock'))`: parser defaults, already loaded. */
export const SITE_INFO_QUERY_KEY = ['public', 'site-info'] as const;
export const useSiteInfo = () => ({...parseSiteInfo(undefined), loaded: true, refetch: vi.fn()});

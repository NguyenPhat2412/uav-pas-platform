import {vi} from 'vitest';

/** For `vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'))`. */
export const toast = {show: vi.fn(), hide: vi.fn()};
export const useToast = () => toast;
export const ToastProvider = ({children}: {children: unknown}) => children;

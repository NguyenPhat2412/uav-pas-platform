'use client';

import {useId, useRef, type ReactNode} from 'react';
import {X} from 'lucide-react';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';
import {cn} from '@/lib/utils';

const MAX_WIDTH_CLASS = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
} as const;

export interface ModalDialogProps {
    open: boolean;
    onClose: () => void;
    title: string;
    badge?: ReactNode;
    closeLabel?: string;
    maxWidth?: keyof typeof MAX_WIDTH_CLASS;
    bodyClassName?: string;
    footer?: ReactNode;
    children: ReactNode;
}

export function ModalDialog({
    open,
    onClose,
    title,
    badge,
    closeLabel = 'Đóng',
    maxWidth = 'lg',
    bodyClassName,
    footer,
    children,
}: ModalDialogProps) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    useDialogFocusTrap(dialogRef, open, onClose);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={e => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className={cn(
                    'flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-overlay border border-slate-200 bg-white shadow-2xl sm:rounded-panel',
                    MAX_WIDTH_CLASS[maxWidth],
                )}
            >
                <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
                    <div className="flex min-w-0 items-center gap-2">
                        <h2 id={titleId} className="m-0 truncate text-base font-bold text-slate-900">
                            {title}
                        </h2>
                        {badge}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={closeLabel}
                        className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-control text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                        <X size={18} aria-hidden="true"/>
                    </button>
                </header>
                <div className={cn('min-h-0 flex-1 overflow-y-auto p-4 sm:p-5', bodyClassName)}>
                    {children}
                </div>
                {footer && (
                    <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3 sm:px-5">
                        {footer}
                    </footer>
                )}
            </div>
        </div>
    );
}

'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Check, ChevronDown} from 'lucide-react';
import {cn} from '@/lib/utils';

export interface LanguageSelectOption<T extends string> {
    value: T;
    label: string;
    shortLabel?: string;
    flag?: ReactNode;
}

/**
 * Custom single-language dropdown showing only the active flag + short code.
 * Clicking opens a styled popover list with SVG flags and native language names.
 */
export function LanguageSelect<T extends string>({
    value,
    onChange,
    options,
    className = '',
    ariaLabel = 'Ngôn ngữ / Language',
    placement = 'down',
}: {
    value: T;
    onChange: (value: T) => void;
    options: readonly LanguageSelectOption<T>[];
    className?: string;
    ariaLabel?: string;
    placement?: 'down' | 'up';
}) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const current = options.find(option => option.value === value) ?? options[0];
    const codeText = current?.shortLabel ?? current?.value.toUpperCase() ?? '';

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <div ref={rootRef} className={cn('relative inline-flex shrink-0', className)}>
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={ariaLabel}
                title={current?.label}
                onClick={() => setOpen(prev => !prev)}
                className={cn(
                    'inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-control border bg-white px-2.5 text-xs font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary',
                    open ? 'border-primary/40 bg-slate-50 text-primary' : 'border-slate-200',
                )}
            >
                {current?.flag ? (
                    <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                        {current.flag}
                    </span>
                ) : null}
                <span className="uppercase tracking-wide">{codeText}</span>
                <ChevronDown
                    size={13}
                    aria-hidden="true"
                    className={cn('shrink-0 text-slate-400 transition-transform', open && 'rotate-180 text-primary')}
                />
            </button>

            {open ? (
                <div
                    role="listbox"
                    aria-label={ariaLabel}
                    className={cn(
                        'absolute right-0 z-50 min-w-44 rounded-panel border border-slate-200 bg-white p-1.5 shadow-lg',
                        placement === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
                    )}
                >
                    {options.map(option => {
                        const selected = option.value === value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                onClick={() => {
                                    setOpen(false);
                                    if (option.value !== value) onChange(option.value);
                                }}
                                className={cn(
                                    'flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-control px-2.5 py-2 text-left text-xs transition-colors',
                                    selected
                                        ? 'bg-primary/8 font-semibold text-primary'
                                        : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900',
                                )}
                            >
                                {option.flag ? (
                                    <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                                        {option.flag}
                                    </span>
                                ) : null}
                                <span className="flex-1">{option.label}</span>
                                {selected ? (
                                    <Check size={14} aria-hidden="true" className="shrink-0 text-primary"/>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
            ) : null}
        </div>
    );
}

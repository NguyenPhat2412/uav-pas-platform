'use client';
import {type ReactNode, useEffect, useId, useRef} from 'react';
import {X} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';

export function Drawer({title, onClose, children, wide = false}: {
    title: string;
    onClose: () => void;
    children: ReactNode;
    wide?: boolean
}) {
    const {t} = useI18n();
    const ref = useRef<HTMLDialogElement>(null);
    const label = useId();
    useEffect(() => {
        const dialog = ref.current;
        const previous = document.activeElement as HTMLElement | null;
        const overflow = document.body.style.overflow;
        dialog?.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            dialog?.close();
            document.body.style.overflow = overflow;
            previous?.focus();
        };
    }, []);
    return (
        <dialog
            ref={ref}
            aria-labelledby={label}
            onCancel={event => {
                event.preventDefault();
                onClose();
            }}
            onMouseDown={e => e.target === e.currentTarget && onClose()}
            className={`fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full border-l border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs ${
                wide ? 'max-w-3xl' : 'max-w-xl'
            }`}
        >
            <div className="flex h-full flex-col">
                <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-background/95 px-6 py-3.5 backdrop-blur-md">
                    <h2 id={label} className="m-0 text-base font-bold tracking-tight text-foreground">{title}</h2>
                    <button
                        type="button"
                        aria-label={t('opsShared.state.close')}
                        onClick={onClose}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900 cursor-pointer"
                    >
                        <X size={16}/>
                    </button>
                </header>
                <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 sm:p-6 max-h-[calc(100dvh-4rem)] [&>*]:shrink-0">{children}</div>
            </div>
        </dialog>
    );
}

export function Tabs({items, value, onChange}: {
    items: { id: string; label: string }[];
    value: string;
    onChange: (id: string) => void
}) {
    const {t} = useI18n();
    const id = useId();
    return (
        <div role="tablist" aria-label={t('opsShared.state.detailTabs')} className="flex flex-wrap gap-1.5 rounded-panel bg-slate-100 p-1">
            {items.map((item, index) => {
                const selected = value === item.id;
                return (
                    <button
                        type="button"
                        key={item.id}
                        id={`${id}-${item.id}`}
                        role="tab"
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className={`rounded-control px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                            selected ? 'bg-card text-primary' : 'text-slate-600 hover:text-slate-900'
                        }`}
                        onClick={() => onChange(item.id)}
                        onKeyDown={event => {
                            const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                            const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : offset ? (index + offset + items.length) % items.length : -1;
                            if (next >= 0) {
                                event.preventDefault();
                                onChange(items[next].id);
                                document.getElementById(`${id}-${items[next].id}`)?.focus();
                            }
                        }}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}

export function Metadata({items}: { items: [string, ReactNode][] }) {
    return (
        <dl className="m-0 grid grid-cols-2 content-start self-start gap-x-5 gap-y-3 border-y border-border/70 py-3.5 sm:grid-cols-3">
            {items.map(([label, value]) => (
                <div key={label} className="min-w-0">
                    <dt className="text-[0.6875rem] font-medium text-slate-500">{label}</dt>
                    <dd className="m-0 mt-0.5 break-words text-[0.8125rem] font-semibold text-slate-900">{value ?? '—'}</dd>
                </div>
            ))}
        </dl>
    );
}

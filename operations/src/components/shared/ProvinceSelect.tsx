'use client';

import {VIETNAM_PROVINCES} from '@/lib/vietnam-provinces';

export function ProvinceSelect({
    value,
    onChange,
    id,
    required,
    ariaLabel,
    placeholder = 'Chọn tỉnh / thành phố',
    className = 'h-11 w-full rounded-control border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-primary',
}: {
    value: string;
    onChange: (next: string) => void;
    id?: string;
    required?: boolean;
    ariaLabel?: string;
    placeholder?: string;
    className?: string;
}) {
    const trimmed = value.trim();
    const hasCustomValue =
        Boolean(trimmed) && !VIETNAM_PROVINCES.some(item => item.name === trimmed);

    return (
        <select
            id={id}
            required={required}
            aria-label={ariaLabel}
            value={value}
            onChange={e => onChange(e.target.value)}
            className={className}
        >
            <option value="">{placeholder}</option>
            {hasCustomValue && <option value={value}>{value}</option>}
            {VIETNAM_PROVINCES.map(item => (
                <option key={item.name} value={item.name}>
                    {item.name}
                </option>
            ))}
        </select>
    );
}

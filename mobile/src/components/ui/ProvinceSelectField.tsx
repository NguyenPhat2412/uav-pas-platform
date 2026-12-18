import React, {useMemo} from 'react';
import {MapPin} from 'lucide-react-native';
import {VIETNAM_PROVINCES} from '@/shared/lib/vietnam-provinces';
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';

interface ProvinceSelectFieldProps {
    label?: string;
    required?: boolean;
    optional?: boolean;
    value: string;
    onChange: (next: string) => void;
    placeholder?: string;
    allLabel?: string;
    error?: string | null;
    disabled?: boolean;
}

/**
 * Canonical 63-province Vietnam selector backed by `@/shared/lib/vietnam-provinces`,
 * keeping mobile province filters and provider/project/listing forms synchronized with web.
 */
export function ProvinceSelectField({
    label,
    required,
    optional,
    value,
    onChange,
    placeholder,
    allLabel,
    error,
    disabled,
}: ProvinceSelectFieldProps) {
    const options = useMemo<GlassOption<string>[]>(() => {
        const list: GlassOption<string>[] = [];
        if (allLabel) {
            list.push({value: '', label: allLabel, icon: MapPin});
        }
        const trimmed = value.trim();
        if (trimmed && !VIETNAM_PROVINCES.some(province => province.name === trimmed)) {
            list.push({value: trimmed, label: trimmed, icon: MapPin});
        }
        for (const province of VIETNAM_PROVINCES) {
            list.push({value: province.name, label: province.name, icon: MapPin});
        }
        return list;
    }, [allLabel, value]);

    return (
        <GlassSelectField<string>
            label={label}
            required={required}
            optional={optional}
            value={value}
            options={options}
            onChange={onChange}
            placeholder={placeholder}
            sheetTitle={label || placeholder}
            error={error}
            disabled={disabled}
        />
    );
}

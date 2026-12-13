import React, {forwardRef, useId} from 'react';
import {cn} from '@/lib/utils';
import {FieldLabelMark, OptionalMark, RequiredMark, stripFieldLabelMarker} from '@/components/shared/RequiredMark';
import type {FormFieldProps, SelectProps, TextareaProps} from '@/types/ui';

export {FieldLabelMark, OptionalMark, RequiredMark};
export type {FormFieldProps, SelectProps, TextareaProps};

export function FormField({
    id,
    label,
    required,
    optional,
    optionalLabel,
    error,
    helperText,
    className,
    labelClassName,
    children,
}: FormFieldProps) {
    return (
        <div className={cn('flex min-w-0 flex-col gap-1.5 w-full', className)}>
            {label && (
                <label
                    htmlFor={id}
                    className={cn('block text-xs font-medium text-foreground', labelClassName)}
                >
                    <span>
                        {stripFieldLabelMarker(label)}
                        <FieldLabelMark
                            required={required}
                            optional={optional ?? !required}
                            optionalLabel={optionalLabel}
                        />
                    </span>
                </label>
            )}
            {children}
            {error ? (
                <p className="text-xs font-normal text-danger mt-0.5" id={id ? `${id}-error` : undefined}>
                    {error}
                </p>
            ) : helperText ? (
                <p className="text-xs font-normal text-muted mt-0.5" id={id ? `${id}-helper` : undefined}>
                    {helperText}
                </p>
            ) : null}
        </div>
    );
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
    ({className, label, error, helperText, id, required, optional, optionalLabel, children, ...props}, ref) => {
        const generatedId = useId();
        const fieldId = id ?? generatedId;
        const describedBy = error ? `${fieldId}-error` : helperText ? `${fieldId}-helper` : undefined;
        return (
            <div className="flex min-w-0 flex-col w-full">
                {label && (
                    <label
                        htmlFor={fieldId}
                        className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                        {stripFieldLabelMarker(label)}
                        <FieldLabelMark
                            required={required}
                            optional={optional ?? !required}
                            optionalLabel={optionalLabel}
                        />
                    </label>
                )}
                <select
                    id={fieldId}
                    ref={ref}
                    aria-required={required}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={cn(
                        'h-[2.25rem] min-w-0 w-full appearance-none rounded-control border border-border-input bg-card pl-3 pr-8 text-[0.8125rem] text-foreground transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-ring/20 disabled:bg-slate-100 disabled:text-slate-500',
                        error && 'border-danger focus:border-danger focus:ring-danger/20',
                        className
                    )}
                    {...props}
                >
                    {children}
                </select>
                {error ? (
                    <p className="text-xs font-normal text-danger mt-1.5" id={`${fieldId}-error`}>{error}</p>
                ) : helperText ? (
                    <p className="text-xs font-normal text-muted mt-1.5" id={`${fieldId}-helper`}>{helperText}</p>
                ) : null}
            </div>
        );
    }
);

Select.displayName = 'Select';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
    ({className, label, error, helperText, id, required, optional, optionalLabel, rows = 3, ...props}, ref) => {
        const generatedId = useId();
        const fieldId = id ?? generatedId;
        const describedBy = error ? `${fieldId}-error` : helperText ? `${fieldId}-helper` : undefined;
        return (
            <div className="flex min-w-0 flex-col w-full">
                {label && (
                    <label
                        htmlFor={fieldId}
                        className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                        {stripFieldLabelMarker(label)}
                        <FieldLabelMark
                            required={required}
                            optional={optional ?? !required}
                            optionalLabel={optionalLabel}
                        />
                    </label>
                )}
                <textarea
                    id={fieldId}
                    ref={ref}
                    rows={rows}
                    aria-required={required}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={cn(
                        'min-w-0 w-full rounded-control border border-border-input bg-card px-3 py-2 text-[0.8125rem] text-foreground placeholder:text-outline transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-ring/20 disabled:bg-slate-100 disabled:text-slate-500',
                        error && 'border-danger focus:border-danger focus:ring-danger/20',
                        className
                    )}
                    {...props}
                />
                {error ? (
                    <p className="text-xs font-normal text-danger mt-1.5" id={`${fieldId}-error`}>{error}</p>
                ) : helperText ? (
                    <p className="text-xs font-normal text-muted mt-1.5" id={`${fieldId}-helper`}>{helperText}</p>
                ) : null}
            </div>
        );
    }
);

Textarea.displayName = 'Textarea';

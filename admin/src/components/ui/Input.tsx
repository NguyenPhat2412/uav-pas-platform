import React, {forwardRef, useId} from 'react';
import {cn} from '@/lib/utils';
import {FieldLabelMark, stripFieldLabelMarker} from "@/components/shared/RequiredMark";
import type {InputProps} from '@/types/ui';

export type {InputProps};

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({className, label, error, helperText, id, leftIcon, rightIcon, optional, optionalLabel, ...props}, ref) => {
        const generatedId = useId();
        const fieldId = id ?? generatedId;
        const describedBy = error ? `${fieldId}-error` : helperText ? `${fieldId}-helper` : undefined;
        return (
            <div className="flex min-w-0 flex-col w-full">
                {label && (
                    <label
                        htmlFor={fieldId}
                        className="mb-[0.375rem] block text-[0.75rem] font-semibold text-foreground"
                    >
                        {stripFieldLabelMarker(label)}
                        <FieldLabelMark
                            required={props.required}
                            optional={optional ?? !props.required}
                            optionalLabel={optionalLabel}
                        />
                    </label>
                )}
                <div className="relative min-w-0 w-full flex items-center">
                    {leftIcon && (
                        <div
                            className="pointer-events-none absolute left-[0.75rem] flex items-center text-outline select-none">
                            {leftIcon}
                        </div>
                    )}
                    <input
                        id={fieldId}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        ref={ref}
                        className={cn(
                            'h-[2.25rem] min-w-0 w-full rounded-control border border-border-input bg-card px-[0.75rem] text-[0.8125rem] text-foreground placeholder:text-outline transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-ring/20',
                            leftIcon && 'pl-[2.25rem]',
                            rightIcon && 'pr-[2.25rem]',
                            error && 'border-danger focus:border-danger focus:ring-danger/20',
                            className
                        )}
                        {...props}
                    />
                    {rightIcon && (
                        <div
                            className="pointer-events-none absolute right-[0.75rem] flex items-center text-outline select-none">
                            {rightIcon}
                        </div>
                    )}
                </div>
                {error ? (
                    <p className="text-xs font-normal text-danger mt-1.5" id={`${fieldId}-error`}>{error}</p>
                ) : helperText ? (
                    <p className="text-xs font-normal text-muted mt-1.5" id={`${fieldId}-helper`}>{helperText}</p>
                ) : null}
            </div>
        );
    }
);

Input.displayName = 'Input';

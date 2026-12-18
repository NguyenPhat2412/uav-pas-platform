'use client';

import React, {forwardRef, useState} from 'react';
import {Eye, EyeOff} from 'lucide-react';
import {cn} from '@/lib/utils';
import {FieldLabelMark, stripFieldLabelMarker} from "@/components/shared/RequiredMark";
import {useI18n} from '@/providers/I18nContext';
import type {PasswordInputProps} from '@/types/ui';

export type {PasswordInputProps};

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
    ({className, label, error, helperText, id, leftIcon, optional, optionalLabel, ...props}, ref) => {
        const [showPassword, setShowPassword] = useState(false);
        const {t} = useI18n();
        const describedBy = error && id ? `${id}-error` : helperText && id ? `${id}-helper` : undefined;

        return (
            <div className="flex flex-col w-full">
                {label && (
                    <div className="mb-1.5 flex items-center justify-between">
                        <label
                            htmlFor={id}
                            className="block text-xs font-medium text-foreground"
                        >
                            {stripFieldLabelMarker(label)}
                            <FieldLabelMark
                                required={props.required}
                                optional={optional ?? !props.required}
                                optionalLabel={optionalLabel}
                            />
                        </label>
                    </div>
                )}
                <div className="relative flex w-full items-center">
                    {leftIcon && (
                        <div
                            className="pointer-events-none absolute left-3 flex items-center text-outline select-none">
                            {leftIcon}
                        </div>
                    )}
                    <input
                        id={id}
                        ref={ref}
                        type={showPassword ? 'text' : 'password'}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        className={cn(
                            'h-[2.25rem] w-full rounded-control border border-border-input bg-card pl-3 pr-9 text-[0.8125rem] text-foreground placeholder:text-outline transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-ring/20',
                            leftIcon && 'pl-9',
                            error && 'border-danger focus:border-danger focus:ring-danger/20',
                            className
                        )}
                        {...props}
                    />
                    <button
                        type="button"
                        aria-label={showPassword ? t('authShared.hidePassword') : t('authShared.showPassword')}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-0 top-0 flex h-9 w-9 cursor-pointer items-center justify-center rounded-r-control text-outline transition-colors hover:text-foreground select-none focus:outline-none"
                    >
                        {showPassword ? (
                            <EyeOff size={15} className="select-none"/>
                        ) : (
                            <Eye size={15} className="select-none"/>
                        )}
                    </button>
                </div>
                {error ? (
                    <p className="text-xs font-normal text-danger mt-1.5" id={id ? `${id}-error` : undefined}>{error}</p>
                ) : helperText ? (
                    <p className="text-xs font-normal text-muted mt-1.5" id={id ? `${id}-helper` : undefined}>{helperText}</p>
                ) : null}
            </div>
        );
    }
);

PasswordInput.displayName = 'PasswordInput';

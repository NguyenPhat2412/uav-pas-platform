import React from 'react';
import {cn} from '@/lib/utils';
import type {BadgeProps} from '@/types/ui';

export type {BadgeProps};

export const Badge: React.FC<BadgeProps> = ({
                                                className,
                                                variant = 'default',
                                                size = 'md',
                                                icon,
                                                pulse = false,
                                                children,
                                                ...props
                                            }) => {
    const baseStyles =
        'inline-flex shrink-0 items-center whitespace-nowrap font-medium rounded-badge select-none transition-colors';

    const sizes = {
        sm: 'text-[0.6875rem] px-[0.4375rem] py-[0.125rem] gap-[0.25rem]',
        md: 'text-[0.75rem] px-[0.5rem] py-[0.1875rem] gap-[0.375rem]',
    };

    const variants = {
        default: 'bg-slate-100 text-slate-700',
        primary: 'bg-primary/10 text-primary',
        secondary: 'bg-slate-100 text-slate-700',
        success: 'bg-slate-900 text-white',
        warning: 'bg-amber-50 text-amber-800',
        error: 'bg-red-50 text-red-700',
        outline: 'bg-transparent border border-border text-muted',
        telemetry:
            'bg-inverse-surface/60 backdrop-blur-xl text-inverse-primary shadow-[0_1px_8px_rgba(0,0,0,0.04)]',
    };

    return (
        <div className={cn(baseStyles, sizes[size], variants[variant], className)} {...props}>
            {pulse && (
                <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"/>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"/>
        </span>
            )}
            {icon && <span className="shrink-0 flex items-center">{icon}</span>}
            <span>{children}</span>
        </div>
    );
};

Badge.displayName = 'Badge';

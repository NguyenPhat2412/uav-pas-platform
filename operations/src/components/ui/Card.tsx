import React, {HTMLAttributes} from 'react';
import {cn} from '@/lib/utils';
import type {CardProps} from '@/types/ui';

export type {CardProps};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
    ({className, innerClassName, variant = 'default', children, ...props}, ref) => {
        if (variant === 'machined') {
            return (
                <div
                    ref={ref}
                    data-bezel="machined"
                    className={cn('uav-bezel overflow-hidden', className)}
                    {...props}
                >
                    <div className={cn('uav-bezel-core h-full w-full text-card-foreground overflow-hidden', innerClassName)}>
                        {children}
                    </div>
                </div>
            );
        }

        const variants = {
            default:
                'bg-card text-card-foreground border border-border rounded-panel shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden',
            surface:
                'bg-surface-container-low border border-border/80 rounded-panel overflow-hidden',
            glass:
                'bg-card/90 backdrop-blur-md border border-border/80 rounded-panel shadow-[0_4px_16px_rgba(15,23,42,0.06)] overflow-hidden',
        };

        return (
            <div ref={ref} className={cn(variants[variant], className)} {...props}>
                {children}
            </div>
        );
    }
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
    ({className, ...props}, ref) => (
        <div ref={ref} className={cn('flex flex-col gap-[0.25rem] border-b border-border/80 px-[1rem] py-[0.75rem]', className)} {...props} />
    )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
    ({className, ...props}, ref) => (
        <h3
            ref={ref}
            className={cn('text-[0.875rem] font-semibold tracking-tight text-foreground', className)}
            {...props}
        />
    )
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = React.forwardRef<
    HTMLParagraphElement,
    HTMLAttributes<HTMLParagraphElement>
>(({className, ...props}, ref) => (
    <p ref={ref} className={cn('text-[0.8125rem] text-muted', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

export const CardContent = React.forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
    ({className, ...props}, ref) => <div ref={ref} className={cn('p-[1rem]', className)} {...props} />
);
CardContent.displayName = 'CardContent';

export const CardFooter = React.forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
    ({className, ...props}, ref) => (
        <div
            ref={ref}
            className={cn('flex items-center justify-between border-t border-border/80 px-[1rem] py-[0.625rem]', className)}
            {...props}
        />
    )
);
CardFooter.displayName = 'CardFooter';

'use client';
import {keepVietnamesePhrases} from "@/lib/typography";

export function SectionHeading({title, meta, action}: { title: string; meta?: string; action?: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-[0.75rem]">
            <div>
                <h2 className="m-0 text-[0.9375rem] font-semibold tracking-tight text-foreground">{keepVietnamesePhrases(title)}</h2>
                {meta && <span className="text-[0.75rem] text-muted">{meta}</span>}
            </div>
            {action}
        </div>
    );
}

'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function ScrollToTopButton() {
    const [visible, setVisible] = useState(false);
    const [supportOpen, setSupportOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setVisible(window.scrollY > 320);
        };
        const handleSupportVisibility = (event: Event) => {
            const detail = (event as CustomEvent<{ open?: boolean }>).detail;
            setSupportOpen(Boolean(detail?.open));
        };

        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('uav-pas:support-panel-visibility', handleSupportVisibility);
        return () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('uav-pas:support-panel-visibility', handleSupportVisibility);
        };
    }, []);

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <button
            type="button"
            onClick={scrollToTop}
            aria-label="Cuộn lên đầu trang"
            title="Lên đầu trang"
            className={`fixed bottom-[5.25rem] right-5 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-xs transition-[opacity,transform,background-color,color,border-color] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-primary hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 sm:right-6 ${
                visible && !supportOpen
                    ? 'translate-y-0 opacity-100 pointer-events-auto hover:-translate-y-0.5'
                    : 'translate-y-3 opacity-0 pointer-events-none'
            }`}
        >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
    );
}

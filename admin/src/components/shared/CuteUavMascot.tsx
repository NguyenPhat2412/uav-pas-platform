/** The friendly UAV shown while the system is being upgraded (hard hat, wrench) or the device lost its network. */
export function CuteUavMascot({mood, className}: { mood: 'upgrading' | 'lost'; className?: string }) {
    const upgrading = mood === 'upgrading';
    return (
        <svg viewBox="0 0 240 176" className={className} aria-hidden="true" data-mood={mood}>
            <style>{`
                @keyframes uav-mascot-float{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-7px) rotate(1.5deg)}}
                @keyframes uav-mascot-spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.35)}}
                @keyframes uav-mascot-blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
                @keyframes uav-mascot-shadow{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.82)}}
                .uav-mascot-part{transform-box:fill-box;transform-origin:center}
                @media (prefers-reduced-motion:no-preference){
                    .uav-mascot-float{animation:uav-mascot-float 3.2s ease-in-out infinite}
                    .uav-mascot-spin{animation:uav-mascot-spin .32s linear infinite}
                    .uav-mascot-blink{animation:uav-mascot-blink 4s ease-in-out infinite}
                    .uav-mascot-shadow{animation:uav-mascot-shadow 3.2s ease-in-out infinite}
                }
            `}</style>
            <path d="M28 120a16 16 0 0 1 6-31 22 22 0 0 1 42-6 18 18 0 0 1 10 34z" fill="#e0f2fe"/>
            <path d="M164 132a13 13 0 0 1 4-25 18 18 0 0 1 34-5 15 15 0 0 1 9 28z" fill="#e0f2fe"/>
            <ellipse className="uav-mascot-part uav-mascot-shadow" cx="120" cy="164" rx="42" ry="6" fill="#0f172a" opacity=".1"/>

            <g className="uav-mascot-part uav-mascot-float">
                <path d="M84 84 48 64M156 84l36-20" stroke="#334155" strokeWidth="7" strokeLinecap="round"/>
                <path d="M48 64V54M192 64V54" stroke="#334155" strokeWidth="5" strokeLinecap="round"/>
                <ellipse className="uav-mascot-part uav-mascot-spin" cx="48" cy="52" rx="30" ry="5" fill="#94a3b8"/>
                <ellipse className="uav-mascot-part uav-mascot-spin" cx="192" cy="52" rx="30" ry="5" fill="#94a3b8"/>
                <path d="M96 132l-8 18h18M144 132l8 18h-18" fill="none" stroke="#334155" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>

                <rect x="72" y="58" width="96" height="78" rx="34" fill="#ffffff" stroke="#c43a4a" strokeWidth="5"/>
                <rect x="84" y="76" width="72" height="42" rx="20" fill="#0f172a"/>
                <g className="uav-mascot-part uav-mascot-blink">
                    <ellipse cx="105" cy="94" rx="7" ry="9" fill="#ffffff"/>
                    <ellipse cx="135" cy="94" rx="7" ry="9" fill="#ffffff"/>
                    <circle cx="107" cy="91" r="2.6" fill="#0f172a"/>
                    <circle cx="137" cy="91" r="2.6" fill="#0f172a"/>
                </g>
                <circle cx="93" cy="106" r="4.5" fill="#fda4af"/>
                <circle cx="147" cy="106" r="4.5" fill="#fda4af"/>
                <path d={upgrading ? 'M113 105q7 8 14 0' : 'M113 110q7-7 14 0'} fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round"/>

                {upgrading ? (
                    <>
                        <path d="M90 60a30 27 0 0 1 60 0z" fill="#fbbf24"/>
                        <rect x="82" y="57" width="76" height="8" rx="4" fill="#f59e0b"/>
                        <rect x="115" y="32" width="10" height="26" rx="5" fill="#f59e0b"/>
                        <g transform="rotate(28 176 116)">
                            <rect x="172" y="104" width="8" height="34" rx="4" fill="#64748b"/>
                            <path d="M176 88a11 11 0 0 1 11 11 11 11 0 0 1-22 0 11 11 0 0 1 6-10v9h10v-9z" fill="#64748b"/>
                        </g>
                    </>
                ) : (
                    <>
                        <path d="M120 58V42" stroke="#334155" strokeWidth="4" strokeLinecap="round"/>
                        <circle cx="120" cy="38" r="5" fill="#94a3b8"/>
                        <path d="M106 28q14-13 28 0" fill="none" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" strokeDasharray="5 7"/>
                    </>
                )}
            </g>
        </svg>
    );
}

'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw, ShieldCheck, WifiOff, Wrench} from 'lucide-react';
import {probeApiHealth, TRANSPORT_EVENT, type TransportState} from '@/lib/api';
import {CuteUavMascot} from '@/components/shared/CuteUavMascot';
import {useDialogFocusTrap} from '@/hooks/useDialogFocusTrap';

type SupportedLang = 'vi' | 'en' | 'ja';
/** The visitor's own network is down, or our server is (being updated, restarting, not answering). */
type OverlayMode = 'offline' | 'upgrading';

interface ModeText {
    title: string;
    detail: string;
    pill: string;
}

interface LocaleCopy {
    modes: Record<OverlayMode, ModeText>;
    countdown: (seconds: number) => string;
    checking: string;
    safe: string;
    retry: string;
    later: string;
}

const RETRY_SECONDS = 30;

// Rendered outside the i18n provider so it still works when the texts could not be loaded.
const COPY: Record<SupportedLang, LocaleCopy> = {
    vi: {
        modes: {
            offline: {
                title: 'Máy của bạn đang mất mạng',
                detail: 'Chú UAV chưa bắt được tín hiệu. Bạn kiểm tra Wi-Fi hoặc mạng di động rồi thử lại nha.',
                pill: 'Đang mất mạng · Nhấn để kiểm tra',
            },
            upgrading: {
                title: 'Hệ thống đang nâng cấp một chút',
                detail: 'Chú UAV đang được thay cánh mới để bay khoẻ hơn. Bạn thử lại sau 30 giây nha!',
                pill: 'Hệ thống đang nâng cấp',
            },
        },
        countdown: seconds => `Tự thử lại sau ${seconds} giây`,
        checking: 'Đang thử lại…',
        safe: 'Phiên đăng nhập và nội dung đang mở vẫn được giữ nguyên.',
        retry: 'Thử lại ngay',
        later: 'Để sau',
    },
    en: {
        modes: {
            offline: {
                title: 'Your device is offline',
                detail: 'Our little UAV cannot find a signal. Check your Wi-Fi or mobile data, then try again.',
                pill: 'Offline · Click to check',
            },
            upgrading: {
                title: 'We are upgrading the system',
                detail: 'Our little UAV is getting new propellers. Please try again in 30 seconds!',
                pill: 'System upgrade in progress',
            },
        },
        countdown: seconds => `Trying again in ${seconds}s`,
        checking: 'Trying again…',
        safe: 'You stay signed in and this page is kept as it is.',
        retry: 'Try again now',
        later: 'Later',
    },
    ja: {
        modes: {
            offline: {
                title: '端末がオフラインです',
                detail: 'UAV くんが電波を見つけられません。Wi-Fi またはモバイル通信を確認して、もう一度お試しください。',
                pill: 'オフライン · クリックして確認',
            },
            upgrading: {
                title: 'システムをアップグレード中です',
                detail: 'UAV くんが新しいプロペラに交換中です。30秒後にもう一度お試しください！',
                pill: 'システムをアップグレード中',
            },
        },
        countdown: seconds => `${seconds}秒後に自動で再試行します`,
        checking: '再試行しています…',
        safe: 'ログイン状態と表示中の内容はそのまま保持されます。',
        retry: '今すぐ再試行',
        later: 'あとで',
    },
};

function readLang(): SupportedLang {
    if (typeof window === 'undefined') return 'vi';
    try {
        const stored = window.localStorage.getItem('uav_locale') ?? document.documentElement.lang;
        if (stored === 'en' || stored === 'ja') return stored;
    } catch { /* ignore storage restrictions */ }
    return 'vi';
}

/** Popup shown on all three portals when the server cannot be reached; it retries by itself every 30 seconds. */
export function OfflineConnectionOverlay() {
    const [browserOffline, setBrowserOffline] = useState(false);
    const [transportState, setTransportState] = useState<TransportState>('online');
    const [dismissed, setDismissed] = useState(false);
    const [checking, setChecking] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(RETRY_SECONDS);
    const [lang, setLang] = useState<SupportedLang>('vi');
    const dialogRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let active = true;
        const syncNetwork = () => {
            const navigatorOffline = !window.navigator.onLine;
            void probeApiHealth().then((state) => {
                if (!active) return;
                setLang(readLang());
                setTransportState(state);
                setBrowserOffline(navigatorOffline && state !== 'online');
                if (state === 'online') setDismissed(false);
            });
        };
        const onTransport = (event: Event) => {
            setLang(readLang());
            const detail = (event as CustomEvent<{ state?: TransportState }>).detail;
            if (!detail?.state) return;
            setTransportState(detail.state);
            if (detail.state === 'online') {
                setBrowserOffline(false);
                setDismissed(false);
            }
        };
        if (!window.navigator.onLine) syncNetwork();
        window.addEventListener('offline', syncNetwork);
        window.addEventListener('online', syncNetwork);
        window.addEventListener(TRANSPORT_EVENT, onTransport);
        return () => {
            active = false;
            window.removeEventListener('offline', syncNetwork);
            window.removeEventListener('online', syncNetwork);
            window.removeEventListener(TRANSPORT_EVENT, onTransport);
        };
    }, []);

    const handleRetry = useCallback(async () => {
        setChecking(true);
        setLang(readLang());
        const state = await probeApiHealth();
        setTransportState(state);
        setBrowserOffline(!window.navigator.onLine && state !== 'online');
        if (state === 'online') {
            setDismissed(false);
            window.dispatchEvent(new Event('online'));
        }
        setChecking(false);
    }, []);

    const activeMode: OverlayMode | null = browserOffline
        ? 'offline'
        : transportState === 'online' ? null : 'upgrading';
    // Offline needs no countdown: the browser announces when the network is back.
    const counting = activeMode === 'upgrading' && !checking;

    useEffect(() => {
        if (!counting) return;
        let endsAt = Date.now() + RETRY_SECONDS * 1000;
        const timer = setInterval(() => {
            if (Date.now() >= endsAt) {
                endsAt = Date.now() + RETRY_SECONDS * 1000;
                void handleRetry();
            }
            setSecondsLeft(Math.ceil((endsAt - Date.now()) / 1000));
        }, 1000);
        return () => {
            clearInterval(timer);
            setSecondsLeft(RETRY_SECONDS);
        };
    }, [counting, handleRetry]);

    const dismiss = useCallback(() => setDismissed(true), []);
    useDialogFocusTrap(dialogRef, activeMode !== null && !dismissed, dismiss);

    if (!activeMode) return null;

    const copy = COPY[lang];
    const modeCopy = copy.modes[activeMode];
    const progress = checking ? copy.checking : copy.countdown(secondsLeft);

    if (dismissed) {
        const PillIcon = activeMode === 'offline' ? WifiOff : Wrench;
        return (
            <button
                type="button"
                onClick={() => setDismissed(false)}
                className="fixed bottom-4 left-1/2 z-[120] inline-flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-950 shadow-sm transition hover:bg-amber-100">
                <PillIcon size={14} className="shrink-0" aria-hidden="true"/>
                <span>{modeCopy.pill}{activeMode === 'upgrading' && ` · ${progress}`}</span>
            </button>
        );
    }

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-900/45 p-4 backdrop-blur-[2px]">
            <div
                ref={dialogRef}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="connection-popup-title"
                aria-describedby="connection-popup-detail"
                tabIndex={-1}
                className="m-auto w-full max-w-sm rounded-panel border border-slate-200 bg-white p-6 text-center text-slate-900 shadow-xl outline-none">
                <CuteUavMascot mood={activeMode === 'offline' ? 'lost' : 'upgrading'} className="mx-auto h-auto w-52"/>
                <h2 id="connection-popup-title" className="m-0 mt-3 text-lg font-bold tracking-tight">{modeCopy.title}</h2>
                <p id="connection-popup-detail" className="m-0 mt-2 text-sm leading-6 text-slate-600">{modeCopy.detail}</p>

                {activeMode === 'upgrading' && (
                    <div className="mt-4" role="timer">
                        <p className="m-0 text-xs font-semibold tabular-nums text-slate-700">{progress}</p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                            <div
                                className="h-full rounded-full bg-amber-400 transition-[width] duration-1000 ease-linear"
                                style={{width: `${((RETRY_SECONDS - secondsLeft) / RETRY_SECONDS) * 100}%`}}/>
                        </div>
                    </div>
                )}

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                    <button
                        type="button"
                        data-autofocus="true"
                        disabled={checking}
                        onClick={() => void handleRetry()}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60">
                        <RotateCcw size={14} className={checking ? 'motion-safe:animate-spin' : undefined} aria-hidden="true"/>
                        {copy.retry}
                    </button>
                    <button
                        type="button"
                        onClick={dismiss}
                        className="inline-flex h-10 items-center justify-center rounded-control border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                        {copy.later}
                    </button>
                </div>

                <p className="m-0 mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck size={14} className="shrink-0" aria-hidden="true"/>
                    <span>{copy.safe}</span>
                </p>
            </div>
        </div>
    );
}

'use client';

import {useEffect, useRef, useState} from 'react';
import type {PDFDocumentProxy, RenderTask} from 'pdfjs-dist';
import {AlertCircle, Download} from 'lucide-react';
import {Button, Spinner} from '@/components/ui';
import {loadPdfjs, MAX_CANVAS_PIXELS} from '@/components/training/player/training-pdf-helpers';

interface ProviderDocumentPdfCanvasProps {
    blob: Blob;
    title: string;
    zoom: number;
    rotation: number;
    onDownload: () => void;
    loadingLabel: string;
    downloadLabel: string;
    errorLabel: string;
}

/**
 * Renders a fetched PDF Blob directly via pdf.js onto high-DPI canvases so KYC PDF previews
 * work reliably in every browser/webview without relying on Chrome's blocked blob: PDF iframe plugin.
 */
export function ProviderDocumentPdfCanvas({
    blob,
    title,
    zoom,
    rotation,
    onDownload,
    loadingLabel,
    downloadLabel,
    errorLabel,
}: ProviderDocumentPdfCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
    const [pageCount, setPageCount] = useState(0);
    const [containerWidth, setContainerWidth] = useState(820);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const measure = () => {
            const width = el.clientWidth;
            if (width > 120) setContainerWidth(width);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        let cancelled = false;
        let loadingTask: ReturnType<Awaited<ReturnType<typeof loadPdfjs>>['getDocument']> | null = null;
        setPdfDoc(null);
        setPageCount(0);
        setFailed(false);

        void (async () => {
            try {
                const [pdfjs, buffer] = await Promise.all([loadPdfjs(), blob.arrayBuffer()]);
                if (cancelled) return;
                const task = pdfjs.getDocument({data: new Uint8Array(buffer)});
                loadingTask = task;
                const doc = await task.promise;
                if (cancelled) {
                    void task.destroy();
                    return;
                }
                setPdfDoc(doc);
                setPageCount(doc.numPages);
            } catch {
                if (!cancelled) setFailed(true);
            }
        })();

        return () => {
            cancelled = true;
            if (loadingTask) void loadingTask.destroy();
        };
    }, [blob]);

    if (failed) {
        return (
            <div role="alert" className="flex max-w-md flex-col items-center gap-3 p-6 text-center">
                <AlertCircle size={28} className="text-danger" aria-hidden="true"/>
                <p className="m-0 text-sm text-foreground">{errorLabel}</p>
                <Button type="button" size="sm" leftIcon={<Download size={14} aria-hidden="true"/>} onClick={onDownload}>
                    {downloadLabel}
                </Button>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            aria-label={title}
            className="flex h-full w-full flex-col items-center gap-4 overflow-auto px-4 py-5"
        >
            {!pdfDoc ? (
                <div className="flex flex-1 items-center justify-center">
                    <Spinner size="lg" label={loadingLabel} className="text-muted"/>
                </div>
            ) : (
                Array.from({length: pageCount}, (_, idx) => (
                    <PdfPageCanvas
                        key={idx + 1}
                        doc={pdfDoc}
                        pageNumber={idx + 1}
                        totalPages={pageCount}
                        maxWidth={Math.max(280, Math.min(containerWidth - 48, 960))}
                        zoom={zoom}
                        rotation={rotation}
                    />
                ))
            )}
        </div>
    );
}

function PdfPageCanvas({
    doc,
    pageNumber,
    totalPages,
    maxWidth,
    zoom,
    rotation,
}: {
    doc: PDFDocumentProxy;
    pageNumber: number;
    totalPages: number;
    maxWidth: number;
    zoom: number;
    rotation: number;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        let cancelled = false;
        let renderTask: RenderTask | null = null;

        void (async () => {
            try {
                const page = await doc.getPage(pageNumber);
                if (cancelled) return;
                const canvas = canvasRef.current;
                if (!canvas) return;
                const base = page.getViewport({scale: 1, rotation});
                const fitScale = maxWidth / Math.max(base.width, 1);
                const viewport = page.getViewport({scale: fitScale * zoom, rotation});
                const dpr = Math.min(
                    window.devicePixelRatio || 1,
                    Math.sqrt(MAX_CANVAS_PIXELS / Math.max(viewport.width * viewport.height, 1)),
                );
                canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
                canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
                canvas.style.width = `${Math.floor(viewport.width)}px`;
                canvas.style.height = `${Math.floor(viewport.height)}px`;

                renderTask = page.render({
                    canvas,
                    viewport,
                    transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
                });
                await renderTask.promise;
            } catch {
                // Ignore cancellation or partial unmount errors.
            }
        })();

        return () => {
            cancelled = true;
            try {
                renderTask?.cancel();
            } catch {
                // Render already settled.
            }
        };
    }, [doc, pageNumber, maxWidth, zoom, rotation]);

    return (
        <figure className="m-0 flex shrink-0 flex-col items-center gap-1.5">
            <canvas
                ref={canvasRef}
                className="block rounded-control bg-white shadow-sm ring-1 ring-border/80"
            />
            {totalPages > 1 && (
                <figcaption className="text-[0.6875rem] font-medium text-muted tabular-nums">
                    Trang {pageNumber} / {totalPages}
                </figcaption>
            )}
        </figure>
    );
}

import React, {act, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

class FakeNode {
    readonly nodeType: number;
    readonly nodeName: string;
    readonly tagName: string;
    childNodes: FakeNode[] = [];
    parentNode: FakeNode | null = null;
    ownerDocument: FakeDocument | null = null;
    nodeValue: string | null = null;
    style: Record<string, string> = {};
    private attrs = new Map<string, string>();
    private listeners = new Map<string, (...args: unknown[]) => void>();

    constructor(nodeType: number, tagName = '') {
        this.nodeType = nodeType;
        this.nodeName = tagName;
        this.tagName = tagName;
    }

    get firstChild(): FakeNode | null {
        return this.childNodes[0] ?? null;
    }

    get lastChild(): FakeNode | null {
        return this.childNodes[this.childNodes.length - 1] ?? null;
    }

    setAttribute(key: string, value: string): void {
        this.attrs.set(key, String(value));
    }

    getAttribute(key: string): string | null {
        return this.attrs.get(key) ?? null;
    }

    removeAttribute(key: string): void {
        this.attrs.delete(key);
    }

    contains(node: FakeNode | null): boolean {
        if (!node) return false;
        return node === this || this.childNodes.some(child => child.contains(node));
    }

    appendChild(child: FakeNode): FakeNode {
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.childNodes.push(child);
        return child;
    }

    removeChild(child: FakeNode): FakeNode {
        const index = this.childNodes.indexOf(child);
        if (index >= 0) this.childNodes.splice(index, 1);
        child.parentNode = null;
        return child;
    }

    insertBefore(child: FakeNode, ref: FakeNode | null): FakeNode {
        if (!ref) return this.appendChild(child);
        if (child.parentNode) child.parentNode.removeChild(child);
        const index = this.childNodes.indexOf(ref);
        child.parentNode = this;
        if (index >= 0) this.childNodes.splice(index, 0, child);
        else this.childNodes.push(child);
        return child;
    }

    addEventListener(type: string, listener: (...args: unknown[]) => void): void {
        this.listeners.set(type, listener);
    }

    removeEventListener(type: string): void {
        this.listeners.delete(type);
    }

    dispatchEvent(): boolean {
        return true;
    }
}

class FakeIFrameElement extends FakeNode {
    constructor() {
        super(1, 'IFRAME');
    }
}

class FakeDocument extends FakeNode {
    documentElement: FakeNode;
    body: FakeNode;
    activeElement: FakeNode | null = null;
    defaultView: typeof globalThis = globalThis;

    constructor() {
        super(9, '#document');
        this.documentElement = new FakeNode(1, 'HTML');
        this.documentElement.ownerDocument = this;
        this.body = new FakeNode(1, 'BODY');
        this.body.ownerDocument = this;
    }

    createElement(tag: string): FakeNode {
        const node = new FakeNode(1, String(tag).toUpperCase());
        node.ownerDocument = this;
        return node;
    }

    createTextNode(text: string): FakeNode {
        const node = new FakeNode(3, '#text');
        node.nodeValue = String(text);
        node.ownerDocument = this;
        return node;
    }

    createComment(text: string): FakeNode {
        const node = new FakeNode(8, '#comment');
        node.nodeValue = String(text);
        node.ownerDocument = this;
        return node;
    }
}

let cachedDocument: FakeDocument | null = null;

export function ensureDomShim(): FakeDocument {
    const g = globalThis as Record<string, unknown>;
    g.IS_REACT_ACT_ENVIRONMENT = true;
    if (!cachedDocument) {
        cachedDocument = new FakeDocument();
    }
    g.document = cachedDocument;
    g.window = globalThis;
    g.HTMLElement = FakeNode;
    g.HTMLIFrameElement = FakeIFrameElement;
    g.Node = FakeNode;
    g.Element = FakeNode;
    if (typeof g.addEventListener !== 'function') {
        g.addEventListener = () => undefined;
    }
    if (typeof g.removeEventListener !== 'function') {
        g.removeEventListener = () => undefined;
    }
    return cachedDocument;
}

export function createTestQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, gcTime: Infinity, staleTime: 0},
            mutations: {retry: false, gcTime: Infinity},
        },
    });
}

export interface RenderHookOptions<P> {
    initialProps?: P;
    queryClient?: QueryClient;
    wrapper?: (props: {children: ReactNode}) => ReactNode;
}

export interface RenderHookResult<T, P> {
    result: {current: T};
    queryClient: QueryClient;
    rerender: (...args: [] | [P]) => Promise<void>;
    unmount: () => Promise<void>;
}

const activeRoots = new Set<{root: Root; queryClient: QueryClient}>();

export async function cleanupHooks(): Promise<void> {
    const entries = [...activeRoots];
    activeRoots.clear();
    for (const entry of entries) {
        await act(async () => {
            entry.root.unmount();
        });
        entry.queryClient.clear();
    }
}

export async function renderHook<T, P = undefined>(
    useHook: (props: P) => T,
    options: RenderHookOptions<P> = {},
): Promise<RenderHookResult<T, P>> {
    const doc = ensureDomShim();
    const queryClient = options.queryClient ?? createTestQueryClient();
    const container = doc.createElement('div');
    const root = createRoot(container as unknown as HTMLElement);
    const result = {current: undefined as T};
    let currentProps = options.initialProps as P;

    function HookHost({hookProps}: {hookProps: P}) {
        result.current = useHook(hookProps);
        return null;
    }

    const wrap = (node: ReactNode): ReactNode => {
        const inner = options.wrapper ? options.wrapper({children: node}) : node;
        return React.createElement(QueryClientProvider, {client: queryClient}, inner);
    };

    const entry = {root, queryClient};
    activeRoots.add(entry);

    await act(async () => {
        root.render(wrap(React.createElement(HookHost, {hookProps: currentProps})));
    });

    return {
        result,
        queryClient,
        rerender: async (...args: [] | [P]) => {
            if (args.length > 0) {
                currentProps = args[0] as P;
            }
            await act(async () => {
                root.render(wrap(React.createElement(HookHost, {hookProps: currentProps})));
            });
        },
        unmount: async () => {
            activeRoots.delete(entry);
            await act(async () => {
                root.unmount();
            });
            queryClient.clear();
        },
    };
}

export async function waitFor(assertion: () => void | Promise<void>, timeoutMs = 1500): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    let lastError: unknown;
    while (Date.now() < deadline) {
        try {
            await act(async () => {
                await Promise.resolve();
            });
            await assertion();
            return;
        } catch (err) {
            lastError = err;
            await act(async () => {
                await new Promise(resolve => setTimeout(resolve, 10));
            });
        }
    }
    throw lastError ?? new Error('waitFor timed out');
}

export {act};

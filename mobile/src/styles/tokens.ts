// Strict 60-30-10 color hierarchy for UAV PAS Marketplace & Operations:
// - 60% Dominant: Clean neutral surfaces (#f8fafc canvas, #ffffff cards)
// - 30% Secondary: Structural slate & charcoal (#0f172a, #334155, #475569, #f1f5f9, #e2e8f0)
// - 10% Accent: Brand crimson (#ab2523, #fdf2f2) reserved for primary CTAs, prices, and official badges
export const colors = {
    primary: '#ab2523',
    googleBlue: '#4285F4',
    googleGreen: '#34A853',
    googleYellow: '#FBBC05',
    googleRed: '#EA4335',
    primaryHover: '#8f1c1a',
    primaryLight: '#fdf2f2',
    primarySoftBorder: '#f5c2c1',
    slate900: '#0f172a',
    slate: '#475569',
    slateDark: '#334155',
    slateLight: '#f3f4f6',
    surface: '#ffffff',
    surfaceSubtle: '#f3f4f6',
    canvas: '#f8fafc',
    customerCanvas: '#f8fafc',
    text: '#111827',
    textSecondary: '#4b5563',
    muted: '#6b7280',
    border: '#e8eaef',
    inputBorder: '#d1d5db',
    danger: '#b42318',
    dangerLight: '#fef3f2',
    warning: '#b54708',
    warningLight: '#fffaeb',
    white: '#ffffff',
    mascotHat: '#fbbf24',
    mascotHatBrim: '#f59e0b',
    mascotCloud: '#e0f2fe',
    mascotCheek: '#fda4af',
    glassSurface: 'rgba(255, 255, 255, 0.92)',
    glassSurfaceSelected: 'rgba(253, 242, 242, 0.96)',
    glassBorder: 'rgba(226, 232, 240, 0.88)',
    glassBorderSelected: 'rgba(171, 37, 35, 0.45)',
    glassSheetSurface: 'rgba(248, 250, 252, 0.98)',
    sheetBackdrop: 'rgba(15, 23, 42, 0.42)',
    brandDeep: '#8c1715',
    brandBright: '#cf352e',
    brandSoftBg: '#fff5f5',
    amberText: '#c2410c',
    amberLight: '#fff7ed',
    amberBorder: '#fed7aa',
    emerald: '#047857',
    emeraldLight: '#ecfdf5',
    emeraldBorder: '#a7f3d0',
    blue: '#1d4ed8',
    blueLight: '#eff6ff',
    violet: '#6d28d9',
    violetLight: '#f5f3ff',
    teal: '#0f766e',
    tealLight: '#f0fdfa',
    overlayDark: 'rgba(15, 23, 42, 0.56)',
    overlayPill: 'rgba(15, 23, 42, 0.68)',
    overlayLight: 'rgba(255, 255, 255, 0.22)',
    headerBorderWhite: 'rgba(255, 255, 255, 0.30)',
    headerSubWhite: 'rgba(255, 255, 255, 0.88)',
} as const;

/** Shopee-inspired crimson commerce gradient for Customer Home & Me headers. */
export const brandGradient = ['#8c1715', '#ab2523', '#cf352e'] as const;

/** Calm hairline-first elevation shadow so cards feel layered, never heavy. */
export const cardShadow = {
    shadowColor: '#0f172a',
    shadowOpacity: 0.025,
    shadowRadius: 4,
    shadowOffset: {width: 0, height: 1},
    elevation: 1,
} as const;

/** Strict 3-color 60-30-10 category accents (brand crimson tint & structural slate). */
export const categoryPalette = {
    AREA_INSPECTION: {bg: '#fdf2f2', fg: '#ab2523'},
    DATA_COLLECTION: {bg: '#f1f5f9', fg: '#334155'},
    AERIAL_RECORDING: {bg: '#fdf2f2', fg: '#ab2523'},
    UAV_RENTAL: {bg: '#f1f5f9', fg: '#334155'},
    WET_LEASE: {bg: '#fdf2f2', fg: '#ab2523'},
    DRY_LEASE: {bg: '#f1f5f9', fg: '#334155'},
} as const;

/** App background, top to bottom: a clear brand red tint under the header, warm ivory, then cool slate by the tab bar. */
export const backgroundGradient = ['#f8e1e1', '#f9f3f2', '#e9eef4'] as const;

/**
 * The UAV artwork drawn over that gradient (AppBackground): survey-map contour lines, a dotted map grid, radar rings
 * around the flight base and a dashed flight route with waypoints. Opacities live in the component.
 */
export const backgroundArt = {
    contour: '#64748b',
    grid: '#94a3b8',
    radar: '#ab2523',
    route: '#334155',
} as const;

/** 1:1 parity with Web rem unit (1rem = 16pt) for scalable, uniform spacing & type. */
export const rem = (units: number) => Math.round(units * 16);

/** Uniform thin Lucide icon stroke & size hierarchy (Claude Duet / Linear rhythm). */
export const iconStroke = 1.5 as const;
export const iconSize = {xs: 12, sm: 14, md: 16, lg: 18, xl: 20} as const;

export const radius = {control: 8, card: 12, sheet: 16} as const;

/** 1:1 parity with Web rem scale (1rem = 16pt): xxs=0.125rem .. xxl=2rem. */
export const spacing = {xxs: 2, xs: 4, xs6: 6, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32} as const;

/** Compact, calm desktop-grade typography band (0.72rem .. 1.625rem). */
export const font = {
    caption: 11.5,
    small: 12.5,
    body: 14,
    title: 15.5,
    heading: 19,
    display: 26,
} as const;

/** Take-off verdict tones, matching CLEARANCE_TONE on the web (GO slate, CAUTION amber, NO_GO red). */
export const clearanceTone = {
    GO: {background: colors.slateLight, text: colors.slateDark},
    CAUTION: {background: colors.warningLight, text: colors.warning},
    NO_GO: {background: colors.dangerLight, text: colors.danger},
    UNAVAILABLE: {background: colors.slateLight, text: colors.textSecondary},
} as const;

/** Apple MapView polygon/circle/marker tones for airspace zones and flight corridors (no hex literals in components). */
export const airspaceMapTone = {
    PROHIBITED: {stroke: '#b42318', fill: 'rgba(180, 35, 24, 0.22)'},
    RESTRICTED: {stroke: '#b54708', fill: 'rgba(181, 71, 8, 0.18)'},
    WARNING: {stroke: '#475569', fill: 'rgba(71, 85, 105, 0.14)'},
    CORRIDOR: {stroke: '#ab2523', fill: 'rgba(171, 37, 35, 0.14)'},
} as const;

/** Apple MapView pins and search rings for the SAR field cockpit. */
export const sarMapTone = {
    lkpPin: '#ab2523',
    driftStroke: '#b54708',
    driftFill: 'rgba(181, 71, 8, 0.14)',
    searchStroke: '#334155',
    searchFill: 'rgba(51, 65, 85, 0.12)',
    stationPin: '#334155',
    uavPin: '#ab2523',
    detectionVerifiedPin: '#ab2523',
    detectionPendingPin: '#b54708',
} as const;

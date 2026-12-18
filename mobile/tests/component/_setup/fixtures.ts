import type {Mission, MissionEvent, MissionMedia} from '@/shared/types/mission.types';
import type {FlightPlan} from '@/shared/types/flight-plan.types';

export const flightPlan = (over: Partial<FlightPlan> = {}): FlightPlan => ({
    areaType: 'POLYGON',
    vertices: [[21.03, 105.85], [21.031, 105.852], [21.029, 105.853]],
    altitudeAglMeters: 80, targetGsdCm: 3, forwardOverlap: 80, sideOverlap: 70,
    sensors: ['RGB_4K', 'THERMAL'], permitSupport: true, obstacles: 'Cột điện cao thế',
    centerLatitude: 21.03, centerLongitude: 105.851, areaSquareMeters: 52000, perimeterMeters: 980,
    ...over,
});

export const mission = (over: Partial<Mission> = {}): Mission => ({
    id: 42, version: 3, code: 'MS-0042', customerId: 5, customerName: 'Công ty Điện lực',
    missionType: 'AREA_INSPECTION', title: 'Khảo sát tuyến điện', description: 'Kiểm tra sứ cách điện',
    requestedDate: '2026-12-10', startTime: '08:00', expectedEndTime: '10:00',
    locationName: 'Hoà Lạc, Hà Nội', latitude: 21.03, longitude: 105.85,
    stationId: 2, uavId: 9, operatorId: 7, priority: 'HIGH', status: 'CONFIRMED',
    createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-02T08:00:00Z',
    flightPlan: flightPlan(),
    permit: {status: 'SUBMITTED', permitNumber: 'GP-01', permitAuthority: 'Cục Tác chiến', validFrom: '2026-12-09',
        validUntil: '2026-12-12', maxAltitudeMeters: 120, permitMediaId: 77},
    providerDisplayName: 'Đội bay Sao Mai', quotedSubtotalVnd: 12_500_000, listingTitle: 'Khảo sát lưới điện',
    ...over,
});

export const media = (over: Partial<MissionMedia> = {}): MissionMedia => ({
    id: 1, missionId: 42, mediaRole: 'OUTPUT', uploadedBy: 'pilot', createdAt: '2026-12-10T09:00:00Z',
    media: {id: 77, originalName: 'orthomosaic.tif', contentType: 'image/tiff', size: 2_048_000, type: 'IMAGE'},
    ...over,
});

export const events = (): MissionEvent[] => [
    {id: 1, eventType: 'STATUS_CHANGE', actor: 'admin', oldStatus: 'PENDING_CONFIRMATION', newStatus: 'CONFIRMED',
        description: 'Đã xác nhận', createdAt: '2026-12-02T08:00:00Z'},
    {id: 2, eventType: 'NOTE', actor: 'pilot', description: 'Đã kiểm tra pin', createdAt: '2026-12-03T08:00:00Z'},
];

export const authUser = {id: 7, username: 'pilot7', fullName: 'Nguyễn Văn Bay', email: 'pilot@example.com', roles: ['OPERATOR']};

export const zones = (): import('@/shared/types/airspace.types').AirspaceZone[] => [
    {id: 1, code: 'VVNB', name: 'Sân bay Nội Bài', zoneType: 'PROHIBITED', geometryType: 'CIRCLE', centerLat: 21.22,
        centerLng: 105.81, radiusMeters: 5000, authority: 'CAAV', active: true},
    {id: 2, code: 'R-12', name: 'Khu quân sự', zoneType: 'RESTRICTED', geometryType: 'POLYGON', centerLat: 21.05,
        centerLng: 105.86, vertices: [[21.05, 105.86], [21.051, 105.861], [21.049, 105.862]], authority: 'BQP', active: true},
];

export const telemetry = (over: Partial<import('@/shared/types/telemetry.types').UavTelemetry> = {}): import('@/shared/types/telemetry.types').UavTelemetry => ({
    uavId: 9, missionId: 42, recordedAt: '2026-12-10T08:30:00Z', latitude: 21.031, longitude: 105.851,
    altitudeAglMeters: 80, groundSpeedMs: 9.4, headingDeg: 120, batteryPct: 71.6, rtkStatus: 'FIXED',
    satellites: 18, ageSeconds: 2, stale: false, ...over,
});

export const simState = (over: Partial<import('@/shared/types/simulation.types').SimulationState> = {}): import('@/shared/types/simulation.types').SimulationState => ({
    runLogId: 3, uavId: 9, uavCode: 'UAV-009', missionId: 42, missionCode: 'MS-0042', mode: 'MISSION',
    finished: false, startedAt: '2026-12-09T06:00:00Z', elapsedSeconds: 125, latitude: 21.03, longitude: 105.85,
    altitudeMeters: 80, groundSpeedMs: 10.5, headingDeg: 90, batteryPct: 82, rtkStatus: 'FIXED', satelliteCount: 17,
    airspaceBreaches: 0, gpsDegraded: false, nextWaypoint: 2, waypointCount: 6, distanceFlownMeters: 860,
    distanceToHomeMeters: 240, home: [21.03, 105.85],
    waypoints: [[21.03, 105.85], [21.031, 105.852]],
    track: [[21.03, 105.85]],
    settings: {altitudeMeters: 80, cruiseSpeedMs: 10, packetLossPct: 1, latencyMs: 80, jitterMs: 10,
        geofenceRadiusMeters: 1500, windSpeedMs: 3, windDirectionDeg: 45, timeScale: 1},
    link: {sent: 100, delivered: 98, lost: 2, lossPct: 2, averageLatencyMs: 85, maxLatencyMs: 140},
    events: [{at: '2026-12-09T06:01:00Z', level: 'INFO', message: 'Cất cánh'}],
    ...over,
});

export const review = (over: Partial<import('@/shared/types/mission.types').MissionReview> = {}): import('@/shared/types/mission.types').MissionReview => ({
    reviewed: true, id: 1, missionId: 42, customerFullName: 'Trần Thị Khách', overallRating: 5, dataQualityRating: 4,
    timelinessRating: 5, deliverablesAccepted: true, comment: 'Bay rất tốt', createdAt: '2026-12-11T08:00:00Z',
    ...over,
});

export const preflight = (over: Partial<import('@/shared/types/mission.types').MissionPreflight> = {}): import('@/shared/types/mission.types').MissionPreflight => ({
    recorded: true, id: 5, missionId: 42, signedByUsername: 'pilot7', signedAt: '2026-12-09T07:00:00Z',
    airframeAndPropellersSafe: true, batteryHealthy: true, gnssRtkLocked: true, weatherWithinLimits: false,
    airspaceAndPermitCleared: true, measuredBatteryPct: 88, satelliteCount: 14, measuredWindMs: 4.2,
    clearedForTakeoff: false, ...over,
});

type MarketplaceListing = import('@/shared/types/marketplace.types').MarketplaceListing;
export const listing = (over: Partial<MarketplaceListing> = {}): MarketplaceListing => ({
    id: 11, providerId: 3, providerSlug: 'sao-mai', providerDisplayName: 'Đội bay Sao Mai', officialPlatformListing: false,
    categoryServiceId: 1, categoryServiceCode: 'INSPECTION', categoryServiceName: 'Khảo sát', slug: 'khao-sat-luoi-dien',
    title: 'Khảo sát lưới điện', summary: 'Bay kiểm tra tuyến điện cao thế', description: 'Mô tả chi tiết',
    listingType: 'FLIGHT_SERVICE', missionType: 'AREA_INSPECTION',
    pricingModel: 'PER_HECTARE', basePriceVnd: 450_000, minBookingUnits: 5,
    securityDepositVnd: 1_000_000, province: 'Hà Nội', serviceRadiusKm: 50, equipmentSpecs: 'Matrice 350 RTK',
    deliverablesSummary: 'Ảnh trực giao, báo cáo PDF', coverImageUrl: null, onSiteSlaHours: 24, deliverySlaHours: 72,
    moderationStatus: 'PUBLISHED', ratingAvg: 4.8, reviewCount: 12,
    bookingCount: 30, featured: true, createdAt: '2026-11-01T00:00:00Z', ...over,
});

export const service = (over: Partial<import('@/shared/types/service-offering.types').ServiceOffering> = {}): import('@/shared/types/service-offering.types').ServiceOffering => ({
    id: 1, code: 'INSPECTION', name: 'Khảo sát hạ tầng', description: 'Kiểm tra công trình bằng UAV', active: true,
    defaultDurationMinutes: 120, sensors: ['RGB_4K'], bestGsdCm: 1.5, maxAreaHectares: 200, maxWindMs: 10,
    onSiteHours: 24, deliveryHours: 72, ...over,
});

type Invoice = import('@/shared/types').Invoice;
export const invoice = (over: Partial<Invoice> = {}): Invoice => ({
    id: 31, code: 'INV-0031', userId: 5, username: 'khach', missionId: 42, missionTitle: 'Khảo sát tuyến điện',
    planName: 'Gói Pro', providerId: 3, providerDisplayName: 'Đội bay Sao Mai', escrowStatus: 'HELD',
    amount: 12_500_000, status: 'PENDING', dueDate: '2099-12-31', createdAt: '2026-12-01T00:00:00Z',
    lastEmailedTo: 'khach@example.com', ...over,
});

export const plan = (over: Partial<import('@/shared/types').ServicePlan> = {}): import('@/shared/types').ServicePlan => ({
    id: 1, code: 'PRO', name: 'Gói Pro', price: 4_900_000, billingCycle: 'MONTHLY', maxMonthlyFlightHours: 40,
    maxConcurrentUavs: 3, allowSarAi: true, description: 'Cho doanh nghiệp', active: true, ...over,
});

export const quota = (over: Partial<import('@/shared/types').UserQuota> = {}): import('@/shared/types').UserQuota => ({
    id: 1, userId: 5, username: 'khach', planCode: 'PRO', planName: 'Gói Pro', flightHoursUsed: 37, flightHoursLimit: 40,
    flightHoursRemaining: 3, concurrentUavsUsed: 1, concurrentUavsLimit: 3, cycleStart: '2026-12-01', cycleEnd: '2026-12-31', ...over,
});

export const bankTransfer = (over: Partial<import('@/shared/types/billing.types').BankTransferInstructions> = {}): import('@/shared/types/billing.types').BankTransferInstructions => ({
    invoiceId: 31, invoiceCode: 'INV-0031', status: 'PENDING', bankBin: '970436', bankName: 'Vietcombank',
    accountNumber: '0123456789', accountName: 'CONG TY UAV PAS', transferContent: 'UAVPAS INV0031',
    qrPayload: '00020101021238570010A000000727', subtotal: 11_363_636, vatRate: 0.1, vat: 1_136_364, total: 12_500_000,
    itemName: 'Khảo sát tuyến điện', flightHours: 2, dueDate: '2099-12-31', issuedAt: '2026-12-01T00:00:00Z',
    lastEmailedTo: null, kind: 'MISSION', ...over,
});

/** A Spring page of items. */
export const page = <T,>(content: T[]) => ({
    content, page: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true, hasNext: false, hasPrevious: false,
});

export const providerProfile = (over: Partial<import('@/shared/types/marketplace.types').ProviderProfile> = {}): import('@/shared/types/marketplace.types').ProviderProfile => ({
    id: 3, userId: 7, username: 'saomai', slug: 'sao-mai', displayName: 'Đội bay Sao Mai', providerType: 'COMPANY',
    taxOrIdNumber: '0101234567', flightLicenseNumber: 'FL-01', bio: 'Đội bay chuyên nghiệp', province: 'Hà Nội',
    serviceRadiusKm: 80, contactPhone: '0900000000', bankName: 'Vietcombank', bankAccountNumber: '0123456789',
    bankAccountHolder: 'CONG TY SAO MAI', verificationStatus: 'VERIFIED', ratingAvg: 4.7, reviewCount: 20,
    completedMissionsCount: 42, documents: [], ...over,
});

export const providerFleet = (): import('@/shared/types/marketplace.types').ProviderFleetSummary => ({
    uavs: [
        {id: 9, model: 'Matrice 350', serialNumber: 'UAV-009', manufacturer: 'DJI', status: 'AVAILABLE'},
        {id: 10, model: 'Mavic 3E', serialNumber: 'UAV-010', manufacturer: 'DJI', status: 'MAINTENANCE'},
    ],
    equipment: [
        {id: 1, name: 'Pin TB65', type: 'BATTERY', serialNumber: 'B-1', quantity: 8, availableQuantity: 6, status: 'AVAILABLE'},
        {id: 2, name: 'Camera nhiệt H30T', type: 'CAMERA', quantity: 1, availableQuantity: 0, status: 'IN_USE'},
    ],
});

export const providerPilots = (): import('@/api/marketplace.api').ProviderPilot[] => [
    {id: 1, userId: 7, pilotUserId: 7, fullName: 'Nguyễn Văn Bay', email: 'bay@example.com', phone: '0911111111',
        licenseNumber: 'LIC-1', specialization: 'Khảo sát', status: 'AVAILABLE', assignedUavId: 9, assignedUavModel: 'Matrice 350', completedMissionsCount: 12},
    {id: 2, fullName: 'Trần Thị Lái', status: 'IN_FLIGHT'},
    {id: 3, fullName: 'Lê Văn Nghỉ', status: 'OFF_DUTY'},
];

export const providerWallet = (over: Partial<import('@/shared/types/marketplace.types').ProviderWallet> = {}): import('@/shared/types/marketplace.types').ProviderWallet => ({
    providerId: 3, providerDisplayName: 'Đội bay Sao Mai', platformFeeRate: 0.1, escrowHeldVnd: 5_000_000,
    availableBalanceVnd: 18_000_000, pendingPayoutVnd: 2_000_000, totalEarnedVnd: 60_000_000, totalWithdrawnVnd: 40_000_000,
    bankName: 'Vietcombank', bankAccountNumber: '0123456789', bankAccountHolder: 'CONG TY SAO MAI',
    recentTransactions: [
        {id: 1, invoiceId: 31, transactionType: 'ESCROW_RELEASE', grossAmountVnd: 10_000_000, feeAmountVnd: 1_000_000,
            netAmountVnd: 9_000_000, balanceAfterVnd: 18_000_000, description: 'Giải ngân MS-0042', createdAt: '2026-12-02T00:00:00Z'},
        {id: 2, payoutId: 4, transactionType: 'PAYOUT_REQUEST', grossAmountVnd: 2_000_000, feeAmountVnd: 0,
            netAmountVnd: -2_000_000, balanceAfterVnd: 16_000_000, createdAt: '2026-12-03T00:00:00Z'},
    ],
    payouts: [
        {id: 4, code: 'PO-0004', providerId: 3, providerDisplayName: 'Đội bay Sao Mai', amountVnd: 2_000_000, bankName: 'Vietcombank',
            bankAccountNumber: '0123456789', bankAccountHolder: 'CONG TY SAO MAI', status: 'PENDING', createdAt: '2026-12-03T00:00:00Z'},
        {id: 5, code: 'PO-0005', providerId: 3, providerDisplayName: 'Đội bay Sao Mai', amountVnd: 1_000_000, bankName: 'Vietcombank',
            bankAccountNumber: '0123456789', bankAccountHolder: 'CONG TY SAO MAI', status: 'REJECTED', adminNote: 'Sai STK', createdAt: '2026-11-03T00:00:00Z'},
    ],
    ...over,
});

export const assessment = (over: Partial<import('@/shared/types/weather.types').WeatherAssessment> = {}): import('@/shared/types/weather.types').WeatherAssessment => ({
    clearance: 'CAUTION', safetyScore: 68, reasonCodes: ['WIND_GUSTS', 'RAIN_PROBABILITY'], effectiveMaxWindMs: 12,
    evaluatedTime: '2026-12-10T09:00:00', forecast: true, provider: 'open-meteo', fromCache: false, temperatureC: 24.5,
    humidityPct: 78, windSpeed10mMs: 4.2, windSpeed80mMs: 7.8, windSpeed120mMs: 9.1, windGustsMs: 11.5, windDirectionDeg: 135,
    visibilityMeters: 9000, precipitationMm: 0.4, precipitationProbabilityPct: 45, cloudCoverPct: 70, weatherCode: 61,
    kpIndex: 3, batteryDrainMultiplier: 1.15,
    recommendedWindows: [{startTime: '2026-12-10T07:00:00', clearance: 'GO', windSpeed80mMs: 3, windGustsMs: 5, precipitationProbabilityPct: 5, safetyScore: 92}],
    ...over,
});

export const fleetUavs = (): import('@/shared/types/fleet-map.types').FleetUav[] => [
    {id: 9, model: 'Matrice 350', serialNumber: 'UAV-009', manufacturer: 'DJI', status: 'IN_USE', stationId: 2, stationName: 'Trạm Hoà Lạc',
        lastMaintenanceAt: '2026-11-01', positionSource: 'TELEMETRY', latitude: 21.03, longitude: 105.85,
        activeMission: {id: 42, code: 'MS-0042', title: 'Khảo sát tuyến điện', status: 'IN_PROGRESS', locationName: 'Hoà Lạc', startTime: '2026-12-10T08:00:00'}},
    {id: 10, model: 'Mavic 3E', serialNumber: 'UAV-010', manufacturer: null, status: 'MAINTENANCE', stationId: null, stationName: null,
        lastMaintenanceAt: null, positionSource: 'NONE', latitude: null, longitude: null, activeMission: null},
];

export const repairOrder = (over: Partial<import('@/shared/types/maintenance.types').RepairOrder> = {}): import('@/shared/types/maintenance.types').RepairOrder => ({
    id: 1, uavId: 10, uavSerialNumber: 'UAV-010', scheduleId: null, title: 'Thay cánh quạt', description: 'Cánh nứt',
    plannedDate: '2026-12-12', technicianName: 'Kỹ thuật viên A', status: 'OPEN', version: 1, createdAt: '2026-12-01T00:00:00Z',
    startedAt: null, completedAt: null, cancelledAt: null, inspectionNotes: null, cancelReason: null,
    materials: [{id: 1, name: 'Cánh quạt', unit: 'cái', quantity: '4', unitPrice: '250000', lineTotal: '1000000'}],
    totalMaterialCost: '1000000', currency: 'VND', ...over,
});

export const simRun = (over: Partial<import('@/shared/types/simulation.types').SimulationRunLog> = {}): import('@/shared/types/simulation.types').SimulationRunLog => ({
    id: 3, uavId: 9, uavCode: 'UAV-009', missionId: 42, missionCode: 'MS-0042', startedBy: 'pilot7', status: 'COMPLETED',
    altitudeMeters: 80, cruiseSpeedMs: 10, windSpeedMs: 3, windDirectionDeg: 45, timeScale: 1, packetLossPct: 1, latencyMs: 80,
    startBatteryPct: 100, endBatteryPct: 62, waypointCount: 6, waypointsReached: 6, distanceFlownMeters: 2400, elapsedSeconds: 600,
    samplesSent: 600, samplesDelivered: 594, samplesLost: 6, airspaceBreaches: 0, gpsDegraded: false, outcomeSummary: 'Hoàn tất',
    startedAt: '2026-12-09T06:00:00Z', endedAt: '2026-12-09T06:10:00Z', ...over,
});

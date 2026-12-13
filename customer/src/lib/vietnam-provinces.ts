export interface VietnamProvince {
    name: string;
    lat: number;
    lng: number;
}

/** Major cities first, followed by all remaining Vietnam provinces/cities with map center coordinates. */
export const VIETNAM_PROVINCES: readonly VietnamProvince[] = [
    {name: 'TP. Hồ Chí Minh', lat: 10.7769, lng: 106.7009},
    {name: 'Hà Nội', lat: 21.0285, lng: 105.8542},
    {name: 'Đà Nẵng', lat: 16.0544, lng: 108.2022},
    {name: 'Hải Phòng', lat: 20.8449, lng: 106.6881},
    {name: 'Cần Thơ', lat: 10.0452, lng: 105.7469},
    {name: 'Bắc Ninh', lat: 21.1861, lng: 106.0763},
    {name: 'Bình Dương', lat: 11.1604, lng: 106.677},
    {name: 'Đồng Nai', lat: 10.9574, lng: 106.8427},
    {name: 'Bà Rịa - Vũng Tàu', lat: 10.4114, lng: 107.1362},
    {name: 'An Giang', lat: 10.3864, lng: 105.4352},
    {name: 'Bắc Giang', lat: 21.2731, lng: 106.1946},
    {name: 'Bắc Kạn', lat: 22.147, lng: 105.8348},
    {name: 'Bạc Liêu', lat: 9.2941, lng: 105.7278},
    {name: 'Bến Tre', lat: 10.2434, lng: 106.3756},
    {name: 'Bình Định', lat: 13.7829, lng: 109.2197},
    {name: 'Bình Phước', lat: 11.7512, lng: 106.7235},
    {name: 'Bình Thuận', lat: 10.9289, lng: 108.1021},
    {name: 'Cà Mau', lat: 9.1768, lng: 105.1524},
    {name: 'Cao Bằng', lat: 22.6666, lng: 106.2639},
    {name: 'Đắk Lắk', lat: 12.6667, lng: 108.05},
    {name: 'Đắk Nông', lat: 12.0033, lng: 107.6876},
    {name: 'Điện Biên', lat: 21.386, lng: 103.023},
    {name: 'Đồng Tháp', lat: 10.4563, lng: 105.6329},
    {name: 'Gia Lai', lat: 13.9833, lng: 108.0},
    {name: 'Hà Giang', lat: 22.8233, lng: 104.9836},
    {name: 'Hà Nam', lat: 20.5411, lng: 105.9139},
    {name: 'Hà Tĩnh', lat: 18.3428, lng: 105.9057},
    {name: 'Hải Dương', lat: 20.9373, lng: 106.3146},
    {name: 'Hậu Giang', lat: 9.7845, lng: 105.4701},
    {name: 'Hòa Bình', lat: 20.8172, lng: 105.3376},
    {name: 'Hưng Yên', lat: 20.6464, lng: 106.0511},
    {name: 'Khánh Hòa', lat: 12.2388, lng: 109.1967},
    {name: 'Kiên Giang', lat: 10.0125, lng: 105.0809},
    {name: 'Kon Tum', lat: 14.3497, lng: 108.0005},
    {name: 'Lai Châu', lat: 22.3964, lng: 103.4582},
    {name: 'Lâm Đồng', lat: 11.9404, lng: 108.4583},
    {name: 'Lạng Sơn', lat: 21.8537, lng: 106.7615},
    {name: 'Lào Cai', lat: 22.4856, lng: 103.9707},
    {name: 'Long An', lat: 10.5359, lng: 106.4137},
    {name: 'Nam Định', lat: 20.4388, lng: 106.1621},
    {name: 'Nghệ An', lat: 18.6796, lng: 105.6813},
    {name: 'Ninh Bình', lat: 20.2506, lng: 105.9745},
    {name: 'Ninh Thuận', lat: 11.5752, lng: 108.989},
    {name: 'Phú Thọ', lat: 21.3227, lng: 105.402},
    {name: 'Phú Yên', lat: 13.0955, lng: 109.3209},
    {name: 'Quảng Bình', lat: 17.4689, lng: 106.6223},
    {name: 'Quảng Nam', lat: 15.5736, lng: 108.474},
    {name: 'Quảng Ngãi', lat: 15.1214, lng: 108.8044},
    {name: 'Quảng Ninh', lat: 20.951, lng: 107.0748},
    {name: 'Quảng Trị', lat: 16.8163, lng: 107.1003},
    {name: 'Sóc Trăng', lat: 9.6037, lng: 105.98},
    {name: 'Sơn La', lat: 21.3256, lng: 103.9188},
    {name: 'Tây Ninh', lat: 11.3107, lng: 106.0983},
    {name: 'Thái Bình', lat: 20.4463, lng: 106.3366},
    {name: 'Thái Nguyên', lat: 21.5942, lng: 105.8482},
    {name: 'Thanh Hóa', lat: 19.8067, lng: 105.7852},
    {name: 'Thừa Thiên Huế', lat: 16.4637, lng: 107.5909},
    {name: 'Tiền Giang', lat: 10.3601, lng: 106.36},
    {name: 'Trà Vinh', lat: 9.9347, lng: 106.3453},
    {name: 'Tuyên Quang', lat: 21.8236, lng: 105.2142},
    {name: 'Vĩnh Long', lat: 10.2537, lng: 105.9722},
    {name: 'Vĩnh Phúc', lat: 21.3089, lng: 105.6049},
    {name: 'Yên Bái', lat: 21.7168, lng: 104.8986},
] as const;

function normalizeProvince(raw: string): string {
    return raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .replace(/^tp\.?\s*/i, '')
        .replace(/^tinh\s*/i, '')
        .trim()
        .toLowerCase();
}

export function findProvinceCoords(province?: string | null): [number, number] | null {
    if (!province?.trim()) return null;
    const key = normalizeProvince(province);
    const match = VIETNAM_PROVINCES.find(item => {
        const normalized = normalizeProvince(item.name);
        return normalized === key || normalized.includes(key) || key.includes(normalized);
    });
    return match ? [match.lat, match.lng] : null;
}

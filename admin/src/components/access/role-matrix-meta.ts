import type {Permission, RoleTemplate, UserRole} from '@/types/admin';

export interface RoleMeta {
    order: number;
    label: string;
    scope: string;
    locked?: boolean;
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
    ROLE_ADMIN: {order: 0, label: 'Quản trị hệ thống', scope: 'Toàn hệ thống', locked: true},
    ROLE_COMMANDER: {order: 1, label: 'Chỉ huy vận hành', scope: 'Cổng Vận hành'},
    ROLE_OPERATOR: {order: 2, label: 'Kỹ sư vận hành', scope: 'Cổng Vận hành'},
    ROLE_PILOT: {order: 3, label: 'Khách hàng / Phi công', scope: 'Cổng Khách hàng'},
};

export interface PermissionGroupMeta {
    key: string;
    title: string;
    scope: string;
    order: number;
}

const GROUP_BY_PREFIX: Record<string, PermissionGroupMeta> = {
    MISSION: {key: 'MISSION', title: 'Nhiệm vụ & điều phối bay', scope: 'Vận hành', order: 1},
    UAV: {key: 'UAV', title: 'Đội bay UAV & bảo trì', scope: 'Đội bay', order: 2},
    STATION: {key: 'STATION', title: 'Trạm bay & khu vực', scope: 'Hạ tầng', order: 3},
    INVENTORY: {key: 'INVENTORY', title: 'Kho thiết bị & linh kiện', scope: 'Kho thiết bị', order: 4},
    MEDIA: {key: 'MEDIA', title: 'Thư viện tệp & dữ liệu bay', scope: 'Dữ liệu', order: 5},
    DASHBOARD: {key: 'DASHBOARD', title: 'Tổng quan & thống kê', scope: 'Tổng quan', order: 6},
    MARKETPLACE: {key: 'COMMERCE', title: 'Sàn dịch vụ & đối soát', scope: 'Thương mại', order: 7},
    PAYOUT: {key: 'COMMERCE', title: 'Sàn dịch vụ & đối soát', scope: 'Thương mại', order: 7},
    USER: {key: 'USER', title: 'Người dùng & phân quyền', scope: 'Hệ thống', order: 8},
    SUPPORT: {key: 'SYSTEM', title: 'Hỗ trợ & nhật ký hệ thống', scope: 'Hệ thống', order: 9},
    AUDIT: {key: 'SYSTEM', title: 'Hỗ trợ & nhật ký hệ thống', scope: 'Hệ thống', order: 9},
};

export const PERMISSION_DESCRIPTIONS_VI: Record<string, string> = {
    MISSION_VIEW: 'Xem danh sách và chi tiết nhiệm vụ trong phạm vi được giao',
    MISSION_VIEW_ALL: 'Xem toàn bộ nhiệm vụ của mọi khách hàng và đội bay',
    MISSION_CREATE: 'Tạo yêu cầu bay và nhiệm vụ mới',
    MISSION_UPDATE: 'Chỉnh sửa thông tin, lịch bay và vùng bay của nhiệm vụ',
    MISSION_CANCEL: 'Hủy nhiệm vụ đang chờ duyệt hoặc chưa thực hiện',
    MISSION_CONFIRM: 'Phê duyệt và xác nhận tiếp nhận nhiệm vụ bay',
    MISSION_REJECT: 'Từ chối yêu cầu nhiệm vụ không đủ điều kiện',
    MISSION_ASSIGN_STATION: 'Phân bổ trạm điều phối cho nhiệm vụ',
    MISSION_ASSIGN_UAV: 'Chỉ định thiết bị UAV thực hiện nhiệm vụ',
    MISSION_ASSIGN_OPERATOR: 'Phân công kỹ sư / phi công điều khiển nhiệm vụ',
    MISSION_RESERVE_EQUIPMENT: 'Giữ trước thiết bị, pin và phụ kiện cho nhiệm vụ',
    MISSION_START: 'Khởi chạy và giám sát trực tiếp chuyến bay',
    MISSION_COMPLETE: 'Xác nhận hoàn tất nhiệm vụ và bàn giao kết quả',
    MISSION_STATUS_UPDATE: 'Chuyển đổi trạng thái xử lý của nhiệm vụ',
    MISSION_TIMELINE_VIEW: 'Xem lịch sử tiến trình và mốc thời gian nhiệm vụ',
    MISSION_MEDIA_VIEW: 'Xem ảnh, video và sản phẩm bay của nhiệm vụ',
    MISSION_MEDIA_UPLOAD: 'Tải lên dữ liệu khảo sát và sản phẩm bàn giao',
    UAV_VIEW: 'Xem danh sách thiết bị UAV và thông số kỹ thuật',
    UAV_CREATE: 'Thêm thiết bị UAV mới vào hệ thống',
    UAV_UPDATE: 'Cập nhật cấu hình và thông tin thiết bị UAV',
    UAV_STATUS_UPDATE: 'Chuyển trạng thái sẵn sàng, đang bay hoặc tạm ngưng',
    UAV_MAINTENANCE_VIEW: 'Xem lịch bảo trì và nhật ký kiểm tra UAV',
    UAV_MAINTENANCE_CREATE: 'Tạo phiếu bảo dưỡng định kỳ hoặc sửa chữa UAV',
    UAV_MAINTENANCE_UPDATE: 'Cập nhật tiến độ và nghiệm thu bảo trì UAV',
    STATION_VIEW: 'Xem danh sách trạm bay và phạm vi phục vụ',
    STATION_CREATE: 'Đăng ký trạm bay mới trên bản đồ vận hành',
    STATION_UPDATE: 'Cập nhật địa chỉ, bán kính và năng lực trạm bay',
    STATION_STATUS_UPDATE: 'Bật, tắt hoặc chuyển trạng thái bảo trì trạm bay',
    INVENTORY_VIEW: 'Xem tồn kho thiết bị, pin và phụ kiện',
    INVENTORY_ITEM_CREATE: 'Thêm mã thiết bị hoặc vật tư mới vào kho',
    INVENTORY_ITEM_UPDATE: 'Cập nhật thông tin và định mức tồn kho',
    INVENTORY_STOCK_IN: 'Ghi nhận phiếu nhập kho thiết bị mới',
    INVENTORY_STOCK_OUT: 'Ghi nhận phiếu xuất kho sử dụng hoặc thanh lý',
    INVENTORY_RESERVE: 'Tạm giữ thiết bị trong kho cho lịch bay sắp tới',
    INVENTORY_RELEASE: 'Giải phóng thiết bị đã tạm giữ về tồn kho khả dụng',
    INVENTORY_TRANSFER: 'Điều chuyển thiết bị giữa các trạm bay',
    INVENTORY_HISTORY_VIEW: 'Tra cứu lịch sử biến động nhập, xuất và điều chuyển',
    MEDIA_VIEW: 'Xem thư viện tệp, ảnh chụp và báo cáo lưu trữ',
    MEDIA_UPLOAD: 'Tải tệp dữ liệu mới lên hệ thống lưu trữ',
    MEDIA_DOWNLOAD: 'Tải xuống tệp gốc và hồ sơ bàn giao',
    MEDIA_DELETE: 'Xóa tệp không còn sử dụng khỏi kho lưu trữ',
    DASHBOARD_VIEW: 'Truy cập màn hình tổng quan và chỉ số chính',
    DASHBOARD_MISSION: 'Xem thống kê tiến độ và tỷ lệ hoàn thành nhiệm vụ',
    DASHBOARD_UAV: 'Xem thống kê đội bay và mức độ khai thác UAV',
    DASHBOARD_STATION: 'Xem thống kê tải hoạt động theo từng trạm',
    DASHBOARD_INVENTORY: 'Xem cảnh báo tồn kho và vật tư cần bổ sung',
    DASHBOARD_USER: 'Xem thống kê tăng trưởng tài khoản và gói cước',
    MARKETPLACE_MODERATE: 'Duyệt hồ sơ đối tác UAV, dịch vụ niêm yết và đơn sàn',
    PAYOUT_MANAGE: 'Đối soát giao dịch, xử lý giải ngân và quyết toán đối tác',
    USER_VIEW: 'Xem danh sách và hồ sơ tài khoản người dùng',
    USER_CREATE: 'Tạo mới tài khoản nhân sự hoặc khách hàng',
    USER_UPDATE: 'Cập nhật thông tin cơ bản và vai trò tài khoản',
    USER_LOCK: 'Tạm khóa quyền đăng nhập của tài khoản vi phạm',
    USER_UNLOCK: 'Mở khóa khôi phục truy cập cho tài khoản',
    USER_MANAGE: 'Quản lý cấu hình hệ thống, gói cước và thanh toán',
    USER_PERMISSION_MANAGE: 'Cấu hình ma trận quyền vai trò và quyền riêng',
    SUPPORT_MANAGE: 'Tiếp nhận và phản hồi hội thoại hỗ trợ khách hàng',
    AUDIT_VIEW: 'Tra cứu nhật ký kiểm toán thao tác toàn hệ thống',
};

export function groupMetaForPermission(code: string): PermissionGroupMeta {
    const prefix = code.split('_')[0] ?? 'OTHER';
    return GROUP_BY_PREFIX[prefix] ?? {key: prefix, title: prefix, scope: 'Hệ thống', order: 99};
}

export function permissionDescription(permission: Permission): string {
    const mapped = PERMISSION_DESCRIPTIONS_VI[permission.code];
    if (mapped) return mapped;
    if (permission.description && permission.description.trim() !== permission.code) {
        return permission.description.trim();
    }
    return '';
}

export function sortRoles(roles: RoleTemplate[]): RoleTemplate[] {
    return [...roles].sort((a, b) => (ROLE_META[a.role]?.order ?? 99) - (ROLE_META[b.role]?.order ?? 99));
}

export function groupPermissions(permissions: Permission[]): Array<{meta: PermissionGroupMeta; items: Permission[]}> {
    const map = new Map<string, {meta: PermissionGroupMeta; items: Permission[]}>();
    for (const permission of permissions) {
        const meta = groupMetaForPermission(permission.code);
        const bucket = map.get(meta.key);
        if (bucket) {
            bucket.items.push(permission);
        } else {
            map.set(meta.key, {meta, items: [permission]});
        }
    }
    return [...map.values()]
        .sort((a, b) => a.meta.order - b.meta.order)
        .map(g => ({...g, items: [...g.items].sort((x, y) => x.code.localeCompare(y.code))}));
}

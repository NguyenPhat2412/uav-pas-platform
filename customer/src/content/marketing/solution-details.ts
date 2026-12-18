import type {SolutionDetailEntry} from '@/types/marketing.types';

export type {SolutionDetailEntry};

export const solutionDetails: Record<string, SolutionDetailEntry> = {
    'managed-uav-operations': {
        useCase: 'Tổ chức chiến dịch bay UAV trọn gói có điều phối tập trung: từ khâu lập vùng bay GIS, kiểm tra điều kiện thời tiết, phân bổ UAV – trạm mặt đất – phi công cho đến khi bàn giao dữ liệu.',
        workflow: 'Khách hàng khởi tạo bản nháp nhiệm vụ với vùng bay đa giác/bán kính và thông số kỹ thuật. Trung tâm điều phối xác nhận nguồn lực, giữ chỗ thiết bị, kỹ sư nhận lệnh và thực thi chuyến bay với thông số hành trình cập nhật trực tuyến.',
        limitation: 'Mọi nhiệm vụ bay đều tuân thủ kiểm tra an toàn tiền bay, giới hạn sức gió của từng dòng UAV và quy định cấp phép không phận hiện hành.',
        techStack: ['Bản đồ lập kế hoạch GIS', 'Quản lý vòng đời đơn bay', 'Định vị GNSS đa vệ tinh', 'Kho lưu trữ dữ liệu bảo mật'],
        algorithms: ['Kiểm tra vùng cấm bay tự động', 'Tính toán khoảng cách địa trắc chính xác', 'Đánh giá an toàn pin quay về điểm xuất phát'],
        deliverables: ['Nhật ký chuyến bay & thông số hành trình', 'Bộ ảnh/video gắn tọa độ địa lý', 'Biên bản hoàn thành nhiệm vụ trên cổng'],
    },
    'infrastructure-inspection': {
        useCase: 'Kiểm tra định kỳ hoặc đột xuất hệ thống công trình hạ tầng (cầu cảng, trạm biến áp, đường dây tải điện, trang trại điện mặt trời, đê điều) từ trên cao mà không cần dừng vận hành.',
        workflow: 'Xác định ranh giới công trình và mục tiêu kiểm tra, lựa chọn cảm biến RGB 4K kết hợp Camera Nhiệt hồng ngoại, thiết lập GSD 1,5–3,0 cm/px. Sau khi hoàn tất chuyến bay, khách hàng tra cứu trực tiếp ảnh chụp kèm tọa độ EXIF và báo cáo kiểm tra trên cổng.',
        limitation: 'Hình ảnh và báo cáo khảo sát từ UAV cung cấp dữ liệu trực quan độ phân giải cao hỗ trợ kỹ sư đánh giá hiện trạng, kết hợp cùng quy trình nghiệm thu kỹ thuật chuyên ngành.',
        techStack: ['Camera RGB 4K & Thermal IR', 'Trình xem thông số EXIF & Bản đồ tọa độ ảnh', 'Báo cáo kiểm tra PDF'],
        algorithms: ['Lập lưới quét song song phủ kín bề mặt', 'Kiểm soát độ chồng phủ ảnh (Overlap 60–90%)', 'Đối chiếu tọa độ GPS/GNSS từng khung hình'],
        deliverables: ['Bộ ảnh Geotagged độ phân giải cao', 'Ảnh nhiệt phát hiện điểm nóng bất thường', 'Báo cáo tổng hợp kiểm tra hiện trạng (PDF)'],
    },
    'uav-rental': {
        useCase: 'Tổ chức chiến dịch bay UAV trọn gói có điều phối tập trung: từ khâu lập vùng bay GIS, kiểm tra điều kiện thời tiết, phân bổ UAV – trạm mặt đất – phi công cho đến khi bàn giao dữ liệu.',
        workflow: 'Khách hàng khởi tạo bản nháp nhiệm vụ với vùng bay đa giác/bán kính và thông số kỹ thuật. Trung tâm điều phối xác nhận nguồn lực, giữ chỗ thiết bị, kỹ sư nhận lệnh và thực thi chuyến bay với thông số hành trình cập nhật trực tuyến.',
        limitation: 'Mọi nhiệm vụ bay đều tuân thủ kiểm tra an toàn tiền bay, giới hạn sức gió của từng dòng UAV và quy định cấp phép không phận hiện hành.',
        techStack: ['Bản đồ lập kế hoạch GIS', 'Quản lý vòng đời đơn bay', 'Định vị GNSS đa vệ tinh', 'Kho lưu trữ dữ liệu bảo mật'],
        algorithms: ['Kiểm tra vùng cấm bay tự động', 'Tính toán khoảng cách địa trắc chính xác', 'Đánh giá an toàn pin quay về điểm xuất phát'],
        deliverables: ['Nhật ký chuyến bay & thông số hành trình', 'Bộ ảnh/video gắn tọa độ địa lý', 'Biên bản hoàn thành nhiệm vụ trên cổng'],
    },
    'aerial-inspection': {
        useCase: 'Kiểm tra định kỳ hoặc đột xuất hệ thống công trình hạ tầng (cầu cảng, trạm biến áp, đường dây tải điện, trang trại điện mặt trời, đê điều) từ trên cao mà không cần dừng vận hành.',
        workflow: 'Xác định ranh giới công trình và mục tiêu kiểm tra, lựa chọn cảm biến RGB 4K kết hợp Camera Nhiệt hồng ngoại, thiết lập GSD 1,5–3,0 cm/px. Sau khi hoàn tất chuyến bay, khách hàng tra cứu trực tiếp ảnh chụp kèm tọa độ EXIF và báo cáo kiểm tra trên cổng.',
        limitation: 'Hình ảnh và báo cáo khảo sát từ UAV cung cấp dữ liệu trực quan độ phân giải cao hỗ trợ kỹ sư đánh giá hiện trạng, kết hợp cùng quy trình nghiệm thu kỹ thuật chuyên ngành.',
        techStack: ['Camera RGB 4K & Thermal IR', 'Trình xem thông số EXIF & Bản đồ tọa độ ảnh', 'Báo cáo kiểm tra PDF'],
        algorithms: ['Lập lưới quét song song phủ kín bề mặt', 'Kiểm soát độ chồng phủ ảnh (Overlap 60–90%)', 'Đối chiếu tọa độ GPS/GNSS từng khung hình'],
        deliverables: ['Bộ ảnh Geotagged độ phân giải cao', 'Ảnh nhiệt phát hiện điểm nóng bất thường', 'Báo cáo tổng hợp kiểm tra hiện trạng (PDF)'],
    },
    'ai-detection': {
        useCase: 'Hỗ trợ đội vận hành và chỉ huy nhận diện nhanh đối tượng (người, phương tiện, dấu hiệu bất thường) trên luồng hình ảnh thu từ UAV (mô-đun thử nghiệm, chưa vận hành trên UAV thật).',
        workflow: 'Hướng thử nghiệm: bo mạch biên đặt tại mặt đất chạy mô hình thị giác máy tính trên ảnh/video mẫu và gửi các khung phát hiện (Bounding Boxes kèm điểm tin cậy) về màn hình duyệt để con người kiểm tra và xác minh.',
        limitation: 'Mọi phát hiện từ mô hình AI đều đóng vai trò gợi ý kỹ thuật và bắt buộc phải được điều phối viên hoặc chỉ huy xác minh trước khi đưa ra quyết định điều hành.',
        techStack: ['Phần cứng biên (thử nghiệm tại mặt đất)', 'Mô hình thị giác máy tính thử nghiệm', 'Khung duyệt AI có con người xác minh'],
        algorithms: ['Lọc ngưỡng độ tin cậy động (Confidence Thresholding)', 'Ánh xạ tọa độ phát hiện lên bản đồ điều hành', 'Cơ chế xác minh mục tiêu hai chiều (Human-Verified AI)'],
        deliverables: ['Danh sách phát hiện AI đã xác minh kèm nhãn thời gian', 'Tọa độ mục tiêu trên bản đồ điều hành', 'Thống kê hiệu năng suy luận phần cứng biên KV260'],
    },
    'search-and-rescue': {
        useCase: 'Hỗ trợ ban chỉ huy và đội ứng phó được cấp phép tổ chức tìm kiếm mục tiêu mất dấu trên địa hình phức tạp bằng đường bay theo mẫu IAMSAR kết hợp cảm biến nhiệt và AI.',
        workflow: 'Từ tọa độ vị trí nhìn thấy cuối cùng (LKP), hệ thống tự động tính toán lộ trình bay xoắn ốc mở rộng theo chuẩn cứu nạn, giám sát hành trình UAV trực tuyến trên bản đồ điều hành và gửi cảnh báo cứu nạn khẩn cấp ngay khi mục tiêu được xác nhận.',
        limitation: 'Giải pháp phục vụ điều phối chuyên môn cho các đơn vị được cấp phép. Trong tình huống khẩn cấp dân sự, luôn liên hệ trực tiếp tổng đài cứu hộ địa phương.',
        techStack: ['Màn hình chỉ huy tìm kiếm cứu nạn', 'Bản đồ điều hành cứu nạn', 'Bảng theo dõi thông số bay trực tuyến', 'Hệ thống cảnh báo khẩn cấp tức thời'],
        algorithms: ['Sinh đường bay xoắn ốc mở rộng theo chuẩn tìm kiếm cứu nạn', 'Tính toán khoảng cách & phương vị chính xác', 'Kiểm tra an toàn pin quay về & vùng cấm bay'],
        deliverables: ['Kế hoạch đường bay tìm kiếm theo từng điểm mốc', 'Bản đồ vùng tìm kiếm & vị trí mục tiêu đã xác minh', 'Báo cáo kích hoạt điều phối cứu nạn khẩn cấp'],
    },
};

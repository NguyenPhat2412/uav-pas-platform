-- The seeded courses named things the system does not have and never mentioned the flight permit,
-- drone registration or pilot licence that V83 made mandatory. Each REPLACE only touches the original
-- wording and each appended section is skipped where the text already covers it, so edits made by
-- administrators stay.

-- 1. Stray foreign letters.
UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(content_markdown, 'ан-ten', 'ăng-ten'), 'bảo류', 'bảo lưu'),
    updated_at = NOW()
WHERE content_markdown LIKE '%ан-ten%' OR content_markdown LIKE '%bảo류%';

-- 2. Names and limits that differ from the running system.
UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(content_markdown,
        'Hồ sơ Doanh nghiệp -> Liên hệ khẩn cấp', 'Tài khoản -> Liên hệ khẩn cấp'),
        'vào mục **Ghi chú vận hành**', 'vào mục **Chướng ngại vật tại hiện trường**'),
    updated_at = NOW()
WHERE code = 'TRN-CUST-01';

UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(content_markdown,
        'tab **Bàn giao kết quả**', 'tab **Bàn giao dữ liệu**'),
        'Kiểm tra **Ghi chú bàn giao (`Completion Note`)**', 'Kiểm tra **Ghi chú kết quả**'),
    checklist_json = REPLACE(checklist_json, 'tab Bàn giao kết quả', 'tab Bàn giao dữ liệu'),
    updated_at = NOW()
WHERE code = 'TRN-CUST-03';

UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(REPLACE(REPLACE(content_markdown,
        'tab **Thời tiết khu vực**', 'tab **Thời tiết**'),
        '(thông thường `≤ 10.5 m/s` hoặc `≤ 38 km/h`)', '(mức chung của hệ thống là `≤ 12 m/s`, tức khoảng `43 km/h`)'),
        'Không vượt quá `12.0 m/s`.', 'Không vượt quá `15 m/s`.'),
        'Không có mưa tại hiện trường; tầm nhìn ngang tối thiểu `> 3 km`.',
        'Mưa không quá `0,5 mm/giờ`; tầm nhìn ngang tối thiểu `3 km`; chỉ số bão từ Kp không quá `5`.'),
    checklist_json = REPLACE(REPLACE(checklist_json,
        'ngưỡng gió an toàn tối đa (10.5 m/s) và điều kiện tầm nhìn > 3 km',
        'ngưỡng gió an toàn tối đa (12 m/s) và điều kiện tầm nhìn từ 3 km'),
        'bảo lưu 100% hạn mức', 'bảo lưu hạn mức'),
    updated_at = NOW()
WHERE code = 'TRN-CUST-04';

UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(content_markdown,
        '| **2. Cảnh báo AI** | `AI_CANDIDATE` |', '| **2. Cảnh báo AI** | `SEARCHING` |'),
        '| **4. Cứu nạn** | `RESCUE_DISPATCHED` |', '| **4. Cứu nạn** | `RESCUED` khi đã cứu xong |'),
    updated_at = NOW()
WHERE code = 'TRN-OPS-02';

UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(REPLACE(content_markdown,
        'Hệ thống tự động cộng dồn số giờ bay thực tế của từng UAV để cảnh báo bảo trì tại `/operations/maintenance`:',
        'Lịch bảo trì tại `/operations/maintenance` nhắc theo số ngày. Đội kỹ thuật tự theo dõi giờ bay và lập phiếu sớm hơn khi đạt mốc giờ trước:'),
        '## 1. Chu kỳ bảo dưỡng phòng ngừa theo giờ bay', '## 1. Chu kỳ bảo dưỡng phòng ngừa'),
        'loại biên Pin', 'loại bỏ Pin'),
    updated_at = NOW()
WHERE code = 'TRN-OPS-05';

UPDATE training_documents
SET content_markdown = REPLACE(REPLACE(content_markdown,
        '(`SUPER_ADMIN`, `SYSTEM_ADMIN`, `OPERATOR`, `CUSTOMER`)',
        '(`ADMIN`, `COMMANDER`, `OPERATOR`, `PILOT`, `CUSTOMER`)'),
        'thuộc nhóm `SUPER_ADMIN`, `SYSTEM_ADMIN` và `OPERATOR` bắt buộc kích hoạt',
        'thuộc nhóm `ADMIN`, `COMMANDER` và `OPERATOR` cần tự bật'),
    updated_at = NOW()
WHERE code = 'TRN-ADM-01';

UPDATE training_documents
SET content_markdown = REPLACE(content_markdown, '`X-UAV-Signature`', '`X-Signature-SHA256`'),
    updated_at = NOW()
WHERE code = 'TRN-ADM-03';

-- 3. Permit, registration and licence.
UPDATE training_documents
SET content_markdown = content_markdown || E'\n\n## 5. Giấy phép bay\n- Mọi chuyến bay dịch vụ đều cần giấy phép bay, trừ nhiệm vụ cứu nạn khẩn cấp.\n- Hồ sơ xin phép phải nộp trước ngày bay ít nhất `7 ngày`, vì vậy hãy đặt lịch sớm.\n- Khi có giấy phép, bạn hoặc đội bay nhập số giấy phép và thời hạn trong chi tiết đơn. Điều phối viên xác minh xong thì chuyến bay mới cất cánh được.',
    checklist_json = (checklist_json::jsonb || '["Đã đặt lịch đủ sớm để nộp hồ sơ xin giấy phép bay trước ngày bay ít nhất 7 ngày"]'::jsonb)::text,
    updated_at = NOW()
WHERE code = 'TRN-CUST-01' AND content_markdown NOT ILIKE '%giấy phép bay%';

UPDATE training_documents
SET content_markdown = content_markdown || E'\n\n## 3. Giấy tờ bắt buộc trước khi cất cánh\n| Giấy tờ | Ai lo | Thiếu thì sao |\n| :--- | :--- | :--- |\n| Giấy phép bay của chuyến bay | Khách hàng hoặc đội bay nộp, điều phối viên xác minh | Không cất cánh được |\n| Số đăng ký và khối lượng cất cánh của thiết bị | Chủ đội bay, mục **Đội bay & Thiết bị** | Không giao thiết bị cho đơn được |\n| Hạng giấy phép và ngày hết hạn của người điều khiển | Chủ đội bay, mục **Đội bay & Thiết bị** | Không giao người điều khiển cho đơn được |\n\n- Hạng `A` điều khiển thiết bị dưới `2 kg`. Thiết bị từ `2 kg` trở lên cần hạng `B`.\n- Bảo hiểm, chứng chỉ và giấy phép khai thác của đối tác đều có ngày hết hạn. Hãy nộp bản mới trước khi hết hạn.',
    updated_at = NOW()
WHERE code = 'TRN-CUST-04' AND content_markdown NOT ILIKE '%giấy phép bay%';

UPDATE training_documents
SET content_markdown = content_markdown || E'\n\n## 4. Giấy tờ phải đủ trước khi bấm Bắt đầu bay\n- Giấy phép bay của nhiệm vụ đã ở trạng thái **Đã xác minh** và còn hiệu lực trong giờ bay.\n- UAV đã khai số đăng ký và khối lượng cất cánh.\n- Giấy phép của người điều khiển còn hạn và đúng hạng: hạng `A` cho thiết bị dưới `2 kg`, hạng `B` cho thiết bị từ `2 kg` trở lên.',
    checklist_json = (checklist_json::jsonb || '["Đã kiểm tra giấy phép bay còn hiệu lực, UAV có số đăng ký và người điều khiển đúng hạng giấy phép"]'::jsonb)::text,
    updated_at = NOW()
WHERE code = 'TRN-OPS-01' AND content_markdown NOT ILIKE '%giấy phép bay%';

UPDATE training_documents
SET content_markdown = content_markdown || E'\n\n## 3. Thẩm định giấy phép bay\n- Mọi nhiệm vụ đều cần giấy phép bay, trừ nhiệm vụ cứu nạn do trung tâm đăng ký.\n- Khi khách hàng hoặc đội bay đã nộp, mở chi tiết nhiệm vụ và đối chiếu số giấy phép, cơ quan cấp, thời hạn và trần bay với kế hoạch bay, rồi bấm **Xác minh hợp lệ** hoặc **Từ chối hồ sơ** kèm lý do.\n- Nếu chưa có giấy phép mà ngày bay còn dưới `7 ngày`, hãy báo khách dời lịch.',
    checklist_json = (checklist_json::jsonb || '["Đã biết cách đối chiếu và xác minh giấy phép bay trước khi nhiệm vụ cất cánh"]'::jsonb)::text,
    updated_at = NOW()
WHERE code = 'TRN-OPS-03' AND content_markdown NOT ILIKE '%giấy phép bay%';

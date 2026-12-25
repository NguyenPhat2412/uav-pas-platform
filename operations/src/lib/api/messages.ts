import type {PresentationLocale} from '@/types';

// Platform-neutral (no DOM): the iPhone app syncs this file (mobile/scripts/sync-shared.mjs) so both clients word
// backend errors the same way.
// Backend auth and account errors are English constants; show them in the portal language.
export const apiMessages: Record<PresentationLocale, Record<string, string>> = {
    vi: {
        'Service plan code already exists': "Mã gói cước này đã tồn tại.",
        'The default BASIC plan cannot be deactivated': "Không thể tắt gói mặc định BASIC.",
        'Service plan not found': "Không tìm thấy gói cước.",
        'Current password is incorrect': 'Mật khẩu hiện tại không đúng.',
        'New password must differ from the current password': 'Mật khẩu mới phải khác mật khẩu hiện tại.',
        'Service code already exists': 'Mã dịch vụ này đã tồn tại.',
        'Service not found': 'Không tìm thấy dịch vụ.',
        'Invalid username/email or password': 'Tên đăng nhập, email hoặc mật khẩu không đúng.',
        'Account is not active': 'Tài khoản chưa được kích hoạt hoặc đã bị khóa.',
        'User not found': 'Không tìm thấy tài khoản.',
        'Invalid request': 'Dữ liệu gửi lên không hợp lệ.',
        'An internal server error occurred. Please try again later': 'Hệ thống đang bận một chút. Bạn thử lại sau 30 giây nha.',
        'You do not have permission to access this resource': 'Bạn không có quyền truy cập nội dung này.',
        'The requested endpoint or resource does not exist.': 'Không tìm thấy tài nguyên yêu cầu.',
        'The requested resource was not found': 'Không tìm thấy tài nguyên yêu cầu.',
        'The resource changed while you were editing it. Reload and try again.': 'Dữ liệu vừa được cập nhật ở nơi khác. Vui lòng tải lại trang và thử lại.',
        'Malformed or unreadable request payload.': 'Dữ liệu gửi lên không đúng định dạng.',
        'Authentication required': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        'Media upload is not confirmed': 'Tệp tải lên chưa được xác nhận hoàn tất. Vui lòng tải lên lại.',
        'Media asset not found': 'Không tìm thấy tệp đính kèm.',
        'Media object is not present in storage': 'Tệp chưa có trên kho lưu trữ. Vui lòng tải lên lại.',
        'Storage object metadata differs from registered upload': 'Thông tin tệp không khớp bản đăng ký tải lên. Vui lòng thử lại.',
        'DOCUMENT_NOT_FOUND': 'Không tìm thấy giấy tờ yêu cầu.',
        'DOCUMENT_FILE_NOT_FOUND': 'Giấy tờ này chưa có tệp đính kèm. Vui lòng tải tệp lên lại.',
        'MEDIA_NOT_FOUND': 'Không tìm thấy tệp đính kèm.',
        'INTERNAL_SERVER_ERROR': 'Hệ thống đang bận một chút. Bạn thử lại sau 30 giây nha.',
        'Email already exists in the system': 'Email này đã được sử dụng.',
        'Username already exists in the system': 'Tên đăng nhập này đã được sử dụng.',
        'Phone number already exists in the system': 'Số điện thoại này đã được sử dụng.',
        'Station code already exists': 'Mã trạm này đã tồn tại.',
        'UAV serial number already exists': 'Số serial UAV này đã tồn tại.',
        'Webhook URL must target a public HTTP(S) endpoint without credentials or fragments': 'Địa chỉ webhook phải là HTTP(S) công khai, không chứa thông tin đăng nhập hoặc dấu #.',
        'INVOICE_AMOUNT_WHOLE_DONG_REQUIRED': 'Số tiền hóa đơn phải là số đồng nguyên dương (không có phần thập phân).',
        'AIRSPACE_PROHIBITED_ZONE': 'Khu vực bay giao cắt vùng cấm bay. Vui lòng điều chỉnh lộ trình hoặc độ cao ra ngoài vùng cấm.',
        'AIRSPACE_ZONE_CODE_EXISTS': 'Mã vùng không phận này đã tồn tại.',
        'AIRSPACE_ZONE_NOT_FOUND': 'Không tìm thấy vùng không phận.',
        'AIRSPACE_CIRCLE_CENTER_REQUIRED': 'Vui lòng nhập tọa độ tâm của vùng tròn.',
        'AIRSPACE_CIRCLE_RADIUS_REQUIRED': 'Bán kính vùng tròn phải tối thiểu 10 m.',
        'AIRSPACE_POLYGON_VERTICES_REQUIRED': 'Đa giác không phận phải có ít nhất 3 đỉnh hợp lệ.',
        'AIRSPACE_POLYGON_TOO_SMALL': 'Diện tích đa giác không phận quá nhỏ hoặc các đỉnh thẳng hàng.',
        'MISSION_PERMIT_REQUIRED': 'Chuyến bay phải có giấy phép bay đã được xác minh trước khi sẵn sàng hoặc cất cánh.',
        'MISSION_PERMIT_EXPIRED': 'Giấy phép bay không còn hiệu lực cho khung giờ thực hiện nhiệm vụ.',
        'MISSION_PERMIT_ALTITUDE_EXCEEDED': 'Độ cao kế hoạch bay vượt quá trần bay được cấp trong giấy phép hoặc giới hạn không phận.',
        'MISSION_PERMIT_NOT_SUBMITTED': 'Chưa có hồ sơ giấy phép bay được nộp để xác minh.',
        'PERMIT_VALIDITY_RANGE_INVALID': 'Thời điểm hết hạn giấy phép bay phải sau thời điểm bắt đầu hiệu lực.',
        'PERMIT_MEDIA_NOT_FOUND': 'Không tìm thấy tệp đính kèm giấy phép bay.',
        'PERMIT_MEDIA_NOT_CONFIRMED': 'Tệp đính kèm giấy phép bay chưa hoàn tất tải lên.',
        'MISSION_WEATHER_UNSAFE': 'Thời tiết hiện tại ở mức KHÔNG ĐẠT (NO-GO), chưa đủ điều kiện an toàn để cất cánh.',
        'MISSION_ACCEPTANCE_REQUIRED': 'Đơn hàng cần được đối tác xác nhận nhận đơn trước khi bắt đầu bay.',
    },
    en: {
        'Service plan code already exists': "This plan code already exists.",
        'The default BASIC plan cannot be deactivated': "The default BASIC plan can't be deactivated.",
        'Service plan not found': "Plan not found.",
        'Current password is incorrect': 'Your current password is incorrect.',
        'New password must differ from the current password': 'Choose a new password that differs from the current one.',
        'Service code already exists': 'This service code already exists.',
        'Service not found': 'Service not found.',
        'Invalid username/email or password': 'Incorrect username, email or password.',
        'Account is not active': 'The account is not active or has been locked.',
        'User not found': 'Account not found.',
        'Invalid request': 'The request is not valid.',
        'An internal server error occurred. Please try again later': 'The system is a little busy. Please try again in 30 seconds.',
        'You do not have permission to access this resource': 'You do not have permission to access this resource.',
        'The requested endpoint or resource does not exist.': 'The requested resource could not be found.',
        'The requested resource was not found': 'The requested resource could not be found.',
        'The resource changed while you were editing it. Reload and try again.': 'This record was updated elsewhere. Reload and try again.',
        'Malformed or unreadable request payload.': 'The submitted data format is invalid.',
        'Authentication required': 'Your session has expired. Please sign in again.',
        'Media upload is not confirmed': 'This upload has not been confirmed yet. Please upload it again.',
        'Media asset not found': 'The attached file could not be found.',
        'Media object is not present in storage': 'The file is missing from storage. Please upload it again.',
        'Storage object metadata differs from registered upload': 'Uploaded file metadata does not match. Please try again.',
        'DOCUMENT_NOT_FOUND': 'The requested document could not be found.',
        'DOCUMENT_FILE_NOT_FOUND': 'This document has no attached file. Please upload it again.',
        'MEDIA_NOT_FOUND': 'The attached file could not be found.',
        'INTERNAL_SERVER_ERROR': 'The system is a little busy. Please try again in 30 seconds.',
        'Email already exists in the system': 'This email is already in use.',
        'Username already exists in the system': 'This username is already taken.',
        'Phone number already exists in the system': 'This phone number is already in use.',
        'Station code already exists': 'This station code already exists.',
        'UAV serial number already exists': 'This UAV serial number already exists.',
        'Webhook URL must target a public HTTP(S) endpoint without credentials or fragments': 'Webhook URL must target a public HTTP(S) endpoint without credentials or fragments.',
        'INVOICE_AMOUNT_WHOLE_DONG_REQUIRED': 'Invoice amount must be a positive whole VND amount.',
        'AIRSPACE_PROHIBITED_ZONE': 'The planned flight area intersects a prohibited no-fly zone. Adjust the boundary or altitude outside the prohibited zone.',
        'AIRSPACE_ZONE_CODE_EXISTS': 'This airspace zone code already exists.',
        'AIRSPACE_ZONE_NOT_FOUND': 'Airspace zone not found.',
        'AIRSPACE_CIRCLE_CENTER_REQUIRED': 'Center coordinates are required for a circular airspace zone.',
        'AIRSPACE_CIRCLE_RADIUS_REQUIRED': 'Circle radius must be at least 10 meters.',
        'AIRSPACE_POLYGON_VERTICES_REQUIRED': 'Polygon airspace zones require at least 3 valid vertices.',
        'AIRSPACE_POLYGON_TOO_SMALL': 'Polygon area is too small or its vertices are collinear.',
        'MISSION_PERMIT_REQUIRED': 'A verified flight permit is required before the flight can be marked ready or take off.',
        'MISSION_PERMIT_EXPIRED': 'The flight permit does not cover the scheduled mission timeframe.',
        'MISSION_PERMIT_ALTITUDE_EXCEEDED': 'Planned flight altitude exceeds the authorized permit ceiling or airspace limit.',
        'MISSION_PERMIT_NOT_SUBMITTED': 'No submitted flight permit is on file to verify.',
        'PERMIT_VALIDITY_RANGE_INVALID': 'Permit expiration time must be after its effective start time.',
        'PERMIT_MEDIA_NOT_FOUND': 'Attached permit document was not found.',
        'PERMIT_MEDIA_NOT_CONFIRMED': 'Attached permit document upload is not yet confirmed.',
        'MISSION_WEATHER_UNSAFE': 'Current preflight weather is NO-GO. Wait for safer conditions before takeoff.',
        'MISSION_ACCEPTANCE_REQUIRED': 'The provider must accept this order before starting flight operations.',
    },
    ja: {
        'Service plan code already exists': "このプランコードは既に存在します。",
        'The default BASIC plan cannot be deactivated': "既定のBASICプランは無効にできません。",
        'Service plan not found': "プランが見つかりません。",
        'Current password is incorrect': '現在のパスワードが正しくありません。', // NOSONAR: UI error message label, not a credential
        'New password must differ from the current password': '新しいパスワードは現在のものと異なる必要があります。', // NOSONAR: UI error message label, not a credential
        'Service code already exists': 'このサービスコードは既に存在します。',
        'Service not found': 'サービスが見つかりません。',
        'Invalid username/email or password': 'ユーザー名、メールアドレス、またはパスワードが正しくありません。', // NOSONAR: UI error message label, not a credential
        'Account is not active': 'アカウントが有効化されていないか、ロックされています。',
        'User not found': 'アカウントが見つかりません。',
        'Invalid request': 'リクエストの内容が正しくありません。',
        'An internal server error occurred. Please try again later': 'システムが少し混み合っています。30秒後にもう一度お試しください。',
        'You do not have permission to access this resource': 'このリソースにアクセスする権限がありません。',
        'The requested endpoint or resource does not exist.': '要求されたリソースが見つかりません。',
        'The requested resource was not found': '要求されたリソースが見つかりません。',
        'The resource changed while you were editing it. Reload and try again.': 'データが他で更新されました。再読み込みしてお試しください。',
        'Malformed or unreadable request payload.': '送信データの形式が正しくありません。',
        'Authentication required': 'セッションの有効期限が切れました。再度ログインしてください。',
        'Media upload is not confirmed': 'アップロードが未確定です。再度アップロードしてください。',
        'Media asset not found': '添付ファイルが見つかりません。',
        'Media object is not present in storage': 'ストレージにファイルが存在しません。再度アップロードしてください。',
        'Storage object metadata differs from registered upload': 'ファイルのメタデータが一致しません。もう一度お試しください。',
        'DOCUMENT_NOT_FOUND': '該当する書類が見つかりません。',
        'DOCUMENT_FILE_NOT_FOUND': 'この書類には添付ファイルがありません。再度アップロードしてください。',
        'MEDIA_NOT_FOUND': '添付ファイルが見つかりません。',
        'INTERNAL_SERVER_ERROR': 'システムが少し混み合っています。30秒後にもう一度お試しください。',
        'Email already exists in the system': 'このメールアドレスは既に使用されています。',
        'Username already exists in the system': 'このユーザー名は既に使用されています。',
        'Phone number already exists in the system': 'この電話番号は既に使用されています。',
        'Station code already exists': 'このステーションコードは既に存在します。',
        'UAV serial number already exists': 'このUAVシリアル番号は既に存在します。',
        'Webhook URL must target a public HTTP(S) endpoint without credentials or fragments': 'Webhook URLは認証情報やフラグメントを含まない公開HTTP(S)エンドポイントである必要があります。',
        'INVOICE_AMOUNT_WHOLE_DONG_REQUIRED': '請求金額は正の整数（ドン）である必要があります。',
        'AIRSPACE_PROHIBITED_ZONE': '飛行計画エリアが飛行禁止空域と交差しています。禁止空域の外側へ経路または高度を調整してください。',
        'AIRSPACE_ZONE_CODE_EXISTS': 'この空域コードは既に存在します。',
        'AIRSPACE_ZONE_NOT_FOUND': '空域ゾーンが見つかりません。',
        'AIRSPACE_CIRCLE_CENTER_REQUIRED': '円形空域ゾーンには中心座標が必要です。',
        'AIRSPACE_CIRCLE_RADIUS_REQUIRED': '円形ゾーンの半径は10メートル以上である必要があります。',
        'AIRSPACE_POLYGON_VERTICES_REQUIRED': '多角形空域ゾーンには3つ以上の有効な頂点が必要です。',
        'AIRSPACE_POLYGON_TOO_SMALL': '多角形の面積が小さすぎるか、頂点が一直線上に並んでいます。',
        'MISSION_PERMIT_REQUIRED': '準備完了または離陸の前に、承認済みの飛行許可証が必要です。',
        'MISSION_PERMIT_EXPIRED': '飛行許可証の有効期間がミッション予定時間帯をカバーしていません。',
        'MISSION_PERMIT_ALTITUDE_EXCEEDED': '計画飛行高度が許可証または空域の上限高度を超えています。',
        'MISSION_PERMIT_NOT_SUBMITTED': '審査対象の飛行許可証が提出されていません。',
        'PERMIT_VALIDITY_RANGE_INVALID': '許可証の有効期限は開始日時より後である必要があります。',
        'PERMIT_MEDIA_NOT_FOUND': '添付された許可証ファイルが見つかりません。',
        'PERMIT_MEDIA_NOT_CONFIRMED': '添付された許可証ファイルのアップロードが未完了です。',
        'MISSION_WEATHER_UNSAFE': '現在の気象条件は飛行不可（NO-GO）のため離陸できません。',
        'MISSION_ACCEPTANCE_REQUIRED': '飛行を開始する前にパートナーによる受注確認が必要です。',
    },
};

type FailedKind = 'network' | 'busy' | 'refused';

const FAILED: Record<PresentationLocale, Record<FailedKind, string>> = {
    vi: {
        network: 'Chưa kết nối được tới hệ thống. Bạn thử lại sau 30 giây nha.',
        busy: 'Hệ thống đang bận một chút. Bạn thử lại sau 30 giây nha.',
        refused: 'Chưa thực hiện được thao tác này. Bạn kiểm tra lại thông tin rồi thử lại nha.',
    },
    en: {
        network: 'We could not reach the system. Please try again in 30 seconds.',
        busy: 'The system is a little busy. Please try again in 30 seconds.',
        refused: 'This action did not go through. Please check the details and try again.',
    },
    ja: {
        network: 'システムに接続できませんでした。30秒後にもう一度お試しください。',
        busy: 'システムが少し混み合っています。30秒後にもう一度お試しください。',
        refused: 'この操作を完了できませんでした。内容を確認してもう一度お試しください。',
    },
};

/** Status 0 means the request never reached the server. */
const failedKind = (status: number): FailedKind => status === 0 ? 'network' : status >= 500 ? 'busy' : 'refused';

export const clientText: Record<PresentationLocale, { sessionExpired: string; forbidden: string; forbiddenTitle: string; tooManyRequests: string; failed: (status: number) => string }> = {
    vi: {sessionExpired: 'Phiên đăng nhập đã hết hạn.', forbidden: 'Bạn không có quyền thực hiện thao tác này.', forbiddenTitle: 'Bạn chưa có quyền', tooManyRequests: 'Bạn thử quá nhiều lần, vui lòng đợi vài phút.', failed: status => FAILED.vi[failedKind(status)]},
    en: {sessionExpired: 'Your session has expired.', forbidden: 'You do not have permission to do this.', forbiddenTitle: 'Access denied', tooManyRequests: 'Too many attempts. Please wait a few minutes and try again.', failed: status => FAILED.en[failedKind(status)]},
    ja: {sessionExpired: 'セッションの有効期限が切れました。', forbidden: 'この操作を行う権限がありません。', forbiddenTitle: 'アクセスできません', tooManyRequests: '試行回数が多すぎます。数分待ってから再度お試しください。', failed: status => FAILED.ja[failedKind(status)]},
};

// Stable codes for those messages, so forms can translate them into the portal language.
export const apiMessageCodes: Record<string, string> = {
    'Invalid username/email or password': 'INVALID_CREDENTIALS', // NOSONAR: UI error message label, not a credential
    'Account is not active': 'ACCOUNT_INACTIVE',
    'User not found': 'USER_NOT_FOUND',
    'Email already exists in the system': 'EMAIL_EXISTS',
    'Username already exists in the system': 'USERNAME_EXISTS',
    'Phone number already exists in the system': 'PHONE_EXISTS',
    'AIRSPACE_PROHIBITED_ZONE': 'AIRSPACE_PROHIBITED_ZONE',
    'AIRSPACE_ZONE_CODE_EXISTS': 'AIRSPACE_ZONE_CODE_EXISTS',
    'AIRSPACE_ZONE_NOT_FOUND': 'AIRSPACE_ZONE_NOT_FOUND',
    'MISSION_PERMIT_REQUIRED': 'MISSION_PERMIT_REQUIRED',
    'MISSION_PERMIT_EXPIRED': 'MISSION_PERMIT_EXPIRED',
    'MISSION_PERMIT_ALTITUDE_EXCEEDED': 'MISSION_PERMIT_ALTITUDE_EXCEEDED',
    'MISSION_PERMIT_NOT_SUBMITTED': 'MISSION_PERMIT_NOT_SUBMITTED',
    'PERMIT_VALIDITY_RANGE_INVALID': 'PERMIT_VALIDITY_RANGE_INVALID',
    'PERMIT_MEDIA_NOT_FOUND': 'PERMIT_MEDIA_NOT_FOUND',
    'PERMIT_MEDIA_NOT_CONFIRMED': 'PERMIT_MEDIA_NOT_CONFIRMED',
    'MISSION_WEATHER_UNSAFE': 'MISSION_WEATHER_UNSAFE',
    'MISSION_ACCEPTANCE_REQUIRED': 'MISSION_ACCEPTANCE_REQUIRED',
};

const RAW_CODE_RE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+(?:\s*:.*)?$/;
const TECHNICAL_ERROR_RE =
    /^(?:HTTP\s*\d+|Request failed|Failed to fetch|NetworkError|Network request failed|Load failed|AbortError|TypeError|SyntaxError|ReferenceError|RangeError|JSON\s*Parse|Unexpected token|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|NullPointerException|Hibernate|PSQLException|org\.|java\.|com\.|An internal server error|Internal Server Error)/i;

/** A machine code or an exception text: useful in the console, never on screen. */
export function isTechnicalText(text: string): boolean {
    return RAW_CODE_RE.test(text.trim()) || TECHNICAL_ERROR_RE.test(text.trim());
}

/**
 * The text of a failed API answer. Codes of refused requests (4xx) pass through untranslated because screens switch on
 * them; a server fault (5xx) keeps its own text only when it was written for people, i.e. not an English constant.
 */
export function apiErrorText(locale: PresentationLocale, status: number, message: string | undefined): string {
    if (status === 429) return clientText[locale].tooManyRequests;
    const known = message ? apiMessages[locale][message] : undefined;
    if (known) return known;
    if (!message || (status >= 500 && !/[^\x00-\x7F]/.test(message))) return clientText[locale].failed(status);
    return message.replace(/\s*\([^()]*HTTP \d{3}[^()]*\)/g, '');
}

/** What a screen shows for an error text it did not translate itself. */
export function readableText(locale: PresentationLocale, message: string): string {
    return isTechnicalText(message) ? apiMessages[locale][message.trim()] ?? FAILED[locale].refused : message;
}

import {Keyboard} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

// Same allow-list and limit as the backend (ProviderDocumentMediaServiceImpl).
export const KYC_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const KYC_MAX_BYTES = 25_000_000;

export type PickedKycFile = {uri: string; fileName: string; mimeType: string; fileSize?: number | null};

function checked(file: PickedKycFile): PickedKycFile {
    if (!KYC_MIME_TYPES.includes(file.mimeType)) throw new Error('Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc tệp PDF.');
    if (file.fileSize != null && file.fileSize > KYC_MAX_BYTES) throw new Error('Tệp vượt quá 25 MB. Vui lòng chọn tệp nhỏ hơn.');
    return file;
}

/** Photo library pick; null when cancelled, throws a user-facing Error on permission/type/size problems. */
export async function pickKycPhoto(): Promise<PickedKycFile | null> {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('Cần cấp quyền thư viện ảnh để tải lên giấy tờ hồ sơ.');
    // A field still focused when the picker closes makes the screen jump back to it.
    Keyboard.dismiss();
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
        // iOS hands HEIC through by default; ask for a JPEG the backend accepts.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = result.canceled ? undefined : result.assets?.[0];
    if (!asset) return null;
    return checked({
        uri: asset.uri,
        fileName: (asset.fileName || `kyc-${Date.now()}.jpg`).replace(/\.hei[cf]$/i, '.jpg'),
        mimeType: asset.mimeType || 'image/jpeg',
        fileSize: asset.fileSize,
    });
}

/** PDF (or image file) pick from Files; same contract as pickKycPhoto. */
export async function pickKycPdf(): Promise<PickedKycFile | null> {
    Keyboard.dismiss();
    const result = await DocumentPicker.getDocumentAsync({type: KYC_MIME_TYPES, copyToCacheDirectory: true});
    const asset = result.canceled ? undefined : result.assets?.[0];
    if (!asset) return null;
    return checked({
        uri: asset.uri,
        fileName: asset.name || `kyc-${Date.now()}.pdf`,
        mimeType: asset.mimeType || (/\.pdf$/i.test(asset.name ?? '') ? 'application/pdf' : ''),
        fileSize: asset.size,
    });
}

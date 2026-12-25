import type {BankAccountErrors, BankAccountFields} from '@/types/profile.types';

/** Suggestions only: any other bank name can still be typed. */
export const VIETNAM_BANKS = [
    'Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MB Bank', 'ACB', 'VPBank', 'TPBank', 'Sacombank',
    'HDBank', 'VIB', 'SHB', 'SeABank', 'OCB', 'MSB', 'Eximbank', 'LPBank', 'Nam A Bank', 'Cake',
] as const;

export const EMPTY_BANK_ACCOUNT: BankAccountFields = {bankName: '', accountNumber: '', accountHolder: ''};

/** Same rule as the server: 4 to 19 letters or digits once spaces, dots and dashes are removed. */
export function validateBankAccount(fields: BankAccountFields, t: (key: string) => string): BankAccountErrors {
    const errors: BankAccountErrors = {};
    if (!fields.bankName.trim()) errors.bankName = t('bankAccounts.errors.bankName');
    if (!/^[0-9A-Za-z]{4,19}$/.test(fields.accountNumber.replace(/[ .-]/g, ''))) errors.accountNumber = t('bankAccounts.errors.accountNumber');
    if (!fields.accountHolder.trim()) errors.accountHolder = t('bankAccounts.errors.accountHolder');
    return errors;
}

/** "Vietcombank ••••2345", enough to recognise an account without showing it in full. */
export function shortBankAccount(bankName: string, accountNumber: string): string {
    return `${bankName} ••••${accountNumber.slice(-4)}`;
}

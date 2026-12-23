-- V70 wrote demo money and paperwork into every VERIFIED provider on production, real fleets
-- included: 18.45M available / 4.8M held / 24.15M withdrawn with two fake ledger rows, and 7
-- "approved" KYC documents with no file. This removes exactly what V70 added; real activity that
-- happened since stays, shifted back by the demo amounts.

-- 1. Wallets V70 seeded are the ones carrying its fake ESCROW_RELEASE row.
CREATE TEMPORARY TABLE v70_seeded_wallets ON COMMIT DROP AS
SELECT DISTINCT t.wallet_id
FROM wallet_transactions t
WHERE t.transaction_type = 'ESCROW_RELEASE'
  AND t.gross_amount_vnd = 20500000.00
  AND t.net_amount_vnd = 18450000.00
  AND t.invoice_id IS NULL
  AND t.payout_id IS NULL
  AND t.description = 'Đối soát hoàn tất đợt bay khảo sát định kỳ — đã khấu trừ phí nền tảng 10%';

DELETE FROM wallet_transactions t
USING v70_seeded_wallets s
WHERE t.wallet_id = s.wallet_id
  AND t.invoice_id IS NULL
  AND t.payout_id IS NULL
  AND (
      (t.transaction_type = 'ESCROW_RELEASE' AND t.net_amount_vnd = 18450000.00
       AND t.description = 'Đối soát hoàn tất đợt bay khảo sát định kỳ — đã khấu trừ phí nền tảng 10%')
   OR (t.transaction_type = 'ESCROW_HOLD' AND t.net_amount_vnd = 4800000.00
       AND t.description = 'Tạm giữ ký quỹ đơn hàng ghi hình 4K tiến độ công trình (bảo vệ nghiệm thu 7 ngày)')
  );

-- Real rows written after the seed carry a running balance inflated by the demo 18.45M.
UPDATE wallet_transactions t
SET balance_after_vnd = t.balance_after_vnd - 18450000.00,
    updated_at        = NOW()
FROM v70_seeded_wallets s
WHERE t.wallet_id = s.wallet_id;

UPDATE provider_wallets w
SET escrow_held_vnd       = w.escrow_held_vnd - 4800000.00,
    available_balance_vnd = w.available_balance_vnd - 18450000.00,
    total_earned_vnd      = w.total_earned_vnd - 42600000.00,
    total_withdrawn_vnd   = w.total_withdrawn_vnd - 24150000.00,
    updated_at            = NOW()
FROM v70_seeded_wallets s
WHERE w.id = s.wallet_id;

-- 2. KYC documents V70 marked approved without any file behind them.
DELETE FROM provider_documents d
WHERE d.status = 'APPROVED'
  AND d.file_url IS NULL
  AND d.media_asset_id IS NULL
  AND d.reviewer_note = 'Đã thẩm định đầy đủ hồ sơ pháp lý và kỹ thuật.'
  AND d.document_number LIKE ('%-2026-' || d.provider_id);

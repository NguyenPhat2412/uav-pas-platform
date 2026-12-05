package com.uav.platform.service.impl;

import static com.uav.platform.common.constant.TimeConstants.DATE_TIME_MINUTE;

import com.uav.platform.dto.record.InvoiceReceiptData;
import com.uav.platform.enums.InvoiceStatus;

import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

/** Subject line and HTML body of invoice and receipt emails, built from InvoiceReceiptData. */
final class InvoiceEmailOperations {
    private InvoiceEmailOperations() {}

    static String buildSubject(InvoiceStatus status, String code) {
        InvoiceStatus resolved = status != null ? status : InvoiceStatus.PENDING;
        String cleanCode = code.replace("\r", "").replace("\n", " ").trim();
        return switch (resolved) {
            case PAID -> "[UAV PAS] Biên lai xác nhận thanh toán — " + cleanCode;
            case PENDING -> "[UAV PAS] Hóa đơn dịch vụ bay — " + cleanCode;
            case CANCELLED -> "[UAV PAS] Thông báo hóa đơn đã hủy — " + cleanCode;
            case EXPIRED -> "[UAV PAS] Thông báo hóa đơn hết hạn — " + cleanCode;
            case FAILED -> "[UAV PAS] Thông báo giao dịch thất bại — " + cleanCode;
        };
    }

    static String buildInvoiceHtml(InvoiceReceiptData data, String pdfFilename) {
        BigDecimal total =
                data.totalAmount() != null
                        ? data.totalAmount().setScale(0, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;
        BigDecimal vatRate =
                data.vatRate() != null
                                && data.vatRate().signum() >= 0
                                && data.vatRate().compareTo(BigDecimal.ONE) <= 0
                        ? data.vatRate()
                        : new BigDecimal("0.10");
        BigDecimal[] vatSplit = BankTransferServiceImpl.splitVat(total, vatRate);
        BigDecimal subtotal = vatSplit[0];
        BigDecimal vatAmount = vatSplit[1];
        int vatPercent =
                vatRate.multiply(BigDecimal.valueOf(100))
                        .setScale(0, RoundingMode.HALF_UP)
                        .intValue();

        InvoiceStatus status = data.status() != null ? data.status() : InvoiceStatus.PENDING;
        String headerTitle =
                switch (status) {
                    case PENDING -> "HÓA ĐƠN DỊCH VỤ BAY";
                    case PAID -> "BIÊN LAI XÁC NHẬN THANH TOÁN";
                    case CANCELLED -> "THÔNG BÁO HÓA ĐƠN ĐÃ HỦY (CANCELLED)";
                    case EXPIRED -> "THÔNG BÁO HÓA ĐƠN ĐÃ HẾT HẠN (EXPIRED)";
                    case FAILED -> "THÔNG BÁO GIAO DỊCH THẤT BẠI (FAILED)";
                };
        String statusBadgeBg =
                switch (status) {
                    case PAID -> "#15803d";
                    case PENDING -> "#b45309";
                    case FAILED -> "#b91c1c";
                    case CANCELLED, EXPIRED -> "#475569";
                };
        String statusLabelVi =
                switch (status) {
                    case PAID -> "ĐÃ THANH TOÁN (PAID)";
                    case PENDING -> "CHỜ THANH TOÁN (PENDING)";
                    case CANCELLED -> "ĐÃ HỦY (CANCELLED)";
                    case EXPIRED -> "ĐÃ HẾT HẠN (EXPIRED)";
                    case FAILED -> "THẤT BẠI (FAILED)";
                };

        String code = esc(fallback(data.invoiceCode(), "INV-UNKNOWN"));
        String customerName =
                StringUtils.hasText(data.customerFullName())
                        ? esc(data.customerFullName().trim())
                        : esc(fallback(data.customerUsername(), "Quý khách hàng"));
        String usernameDisplay =
                StringUtils.hasText(data.customerUsername())
                        ? "@" + esc(data.customerUsername().trim())
                        : "-";
        String registeredEmailDisplay = esc(fallback(data.customerEmail(), "-"));

        StringBuilder billingProfileRows = new StringBuilder();
        if (StringUtils.hasText(data.billingEmail())) {
            appendRow(billingProfileRows, "Email nhận hóa đơn:", esc(data.billingEmail().trim()));
        }
        if (StringUtils.hasText(data.organizationName())) {
            appendRow(
                    billingProfileRows,
                    "Đơn vị / Doanh nghiệp:",
                    "<strong>" + esc(data.organizationName().trim()) + "</strong>");
        }
        if (StringUtils.hasText(data.taxCode())) {
            appendRow(billingProfileRows, "Mã số thuế (MST):", esc(data.taxCode().trim()));
        }
        if (StringUtils.hasText(data.billingAddress())) {
            appendRow(
                    billingProfileRows, "Địa chỉ xuất hóa đơn:", esc(data.billingAddress().trim()));
        }

        String itemTitle = esc(fallback(data.itemTitle(), "UAV PAS Platform Service Charge"));
        String itemReference = esc(fallback(data.itemReference(), code));
        String notesHtml =
                StringUtils.hasText(data.notes())
                        ? "<div style=\"margin-top: 6px; font-size: 12px; color: #64748b;\">Ghi chú: "
                                + esc(data.notes().trim())
                                + "</div>"
                        : "";

        String issuedDateStr = formatDate(data.issuedAt());
        String dueDateStr = formatDate(data.dueDate());
        String paidDateRow =
                data.paidAt() != null
                        ? "<tr><td style=\"padding: 4px 0; color: #64748b;\">Ngày thanh toán:</td>"
                                + "<td style=\"padding: 4px 0; text-align: right; font-weight: 600; color: #15803d;\">"
                                + formatDate(data.paidAt())
                                + "</td></tr>"
                        : "";

        String settlementSectionHtml = buildSettlementSection(data, status, total, code);

        return """
                <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a;">
                  <div style="background: #0f1c36; color: #ffffff; padding: 20px 24px;">
                    <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; color: #93c5fd; text-transform: uppercase;">
                      UAV PAS PLATFORM · TÀI CHÍNH &amp; VẬN HÀNH BAY
                    </div>
                    <div style="margin-top: 6px; font-size: 20px; font-weight: 800; letter-spacing: 0.02em;">
                      %s
                    </div>
                    <div style="margin-top: 10px;">
                      <span style="display: inline-block; background: %s; color: #ffffff; padding: 4px 10px; font-size: 11px; font-weight: 700; border-radius: 3px;">
                        %s
                      </span>
                      <span style="margin-left: 10px; font-size: 13px; color: #e2e8f0;">
                        Số chứng từ: <strong>%s</strong>
                      </span>
                    </div>
                  </div>

                  <div style="padding: 24px;">
                    <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
                      Kính gửi <strong>%s</strong>, hệ thống UAV PAS gửi tới Quý khách thông tin chi tiết chứng từ dịch vụ như sau:
                    </p>

                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px 16px; margin-bottom: 20px;">
                      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; margin-bottom: 8px;">
                        Thông tin khách hàng &amp; Hồ sơ thuế GTGT
                      </div>
                      <table style="width: 100%%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                          <td style="padding: 3px 0; color: #64748b; width: 42%%;">Khách hàng / Tài khoản:</td>
                          <td style="padding: 3px 0; color: #0f172a; font-weight: 600;">%s (%s)</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #64748b;">Email đăng ký:</td>
                          <td style="padding: 3px 0; color: #0f172a;">%s</td>
                        </tr>
                        %s
                      </table>
                    </div>

                    <div style="background: #ffffff; border: 1px solid #e2e8f0; padding: 14px 16px; margin-bottom: 20px;">
                      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; margin-bottom: 8px;">
                        Thời điểm chứng từ
                      </div>
                      <table style="width: 100%%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                          <td style="padding: 4px 0; color: #64748b;">Mã hóa đơn:</td>
                          <td style="padding: 4px 0; text-align: right; font-weight: 700; font-family: monospace; color: #0f172a;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 4px 0; color: #64748b;">Ngày phát hành:</td>
                          <td style="padding: 4px 0; text-align: right; color: #0f172a;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 4px 0; color: #64748b;">Hạn thanh toán:</td>
                          <td style="padding: 4px 0; text-align: right; color: #0f172a;">%s</td>
                        </tr>
                        %s
                      </table>
                    </div>

                    <table style="width: 100%%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px;">
                      <thead>
                        <tr style="background: #f1f5f9; border-bottom: 1px solid #cbd5e1;">
                          <th style="padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #334155;">Hạng mục dịch vụ</th>
                          <th style="padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #334155;">Mã tham chiếu</th>
                          <th style="padding: 10px 12px; text-align: right; font-size: 11px; text-transform: uppercase; color: #334155;">Thành tiền (VNĐ)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style="border-bottom: 1px solid #e2e8f0;">
                          <td style="padding: 12px; color: #0f172a;">
                            <div style="font-weight: 600;">%s</div>
                            %s
                          </td>
                          <td style="padding: 12px; font-family: monospace; color: #334155;">%s</td>
                          <td style="padding: 12px; text-align: right; font-weight: 600; color: #0f172a;">%s VNĐ</td>
                        </tr>
                      </tbody>
                    </table>

                    <table style="width: 100%%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                      <tr>
                        <td style="padding: 4px 12px; text-align: right; color: #475569;">Tạm tính trước thuế GTGT:</td>
                        <td style="padding: 4px 12px; text-align: right; width: 160px; color: #0f172a;">%s VNĐ</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 12px; text-align: right; color: #475569;">Thuế GTGT (VAT %d%%):</td>
                        <td style="padding: 4px 12px; text-align: right; color: #0f172a;">%s VNĐ</td>
                      </tr>
                      <tr style="background: #0f1c36; color: #ffffff;">
                        <td style="padding: 10px 12px; text-align: right; font-weight: 700; text-transform: uppercase;">Tổng thanh toán:</td>
                        <td style="padding: 10px 12px; text-align: right; font-size: 15px; font-weight: 800;">%s VNĐ</td>
                      </tr>
                    </table>

                    %s

                    <div style="margin-top: 20px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 12px; line-height: 1.6; color: #475569;">
                      Bản PDF chính thức của chứng từ (<strong>%s</strong>) đã được đính kèm theo email này để Quý khách lưu trữ và hạch toán kế toán.
                    </div>
                  </div>
                </div>
                """
                .formatted(
                        headerTitle,
                        statusBadgeBg,
                        statusLabelVi,
                        code,
                        customerName,
                        customerName,
                        usernameDisplay,
                        registeredEmailDisplay,
                        billingProfileRows.toString(),
                        code,
                        issuedDateStr,
                        dueDateStr,
                        paidDateRow,
                        itemTitle,
                        notesHtml,
                        itemReference,
                        InvoiceReceiptOperations.formatVnd(total),
                        InvoiceReceiptOperations.formatVnd(subtotal),
                        vatPercent,
                        InvoiceReceiptOperations.formatVnd(vatAmount),
                        InvoiceReceiptOperations.formatVnd(total),
                        settlementSectionHtml,
                        esc(pdfFilename));
    }

    static String buildSettlementSection(
            InvoiceReceiptData data, InvoiceStatus status, BigDecimal total, String escapedCode) {
        if (status == InvoiceStatus.PAID) {
            String gateway = esc(fallback(data.paymentGateway(), "VIETQR / BANK_TRANSFER"));
            String txnCode = esc(fallback(data.transactionCode(), "N/A"));
            LocalDateTime completed =
                    data.transactionCompletedAt() != null
                            ? data.transactionCompletedAt()
                            : data.paidAt();
            return """
                    <div style="background: #f0fdf4; border: 1px solid #86efac; padding: 14px 16px;">
                      <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #166534; margin-bottom: 8px;">
                        Xác nhận đối soát thanh toán
                      </div>
                      <table style="width: 100%%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                          <td style="padding: 3px 0; color: #166534; width: 42%%;">Kênh thanh toán:</td>
                          <td style="padding: 3px 0; font-weight: 600; color: #14532d;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #166534;">Mã giao dịch đối soát:</td>
                          <td style="padding: 3px 0; font-family: monospace; font-weight: 700; color: #14532d;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #166534;">Thời điểm hoàn tất:</td>
                          <td style="padding: 3px 0; color: #14532d;">%s</td>
                        </tr>
                      </table>
                    </div>
                    """
                    .formatted(gateway, txnCode, formatDate(completed));
        }

        if (status == InvoiceStatus.PENDING && StringUtils.hasText(data.bankAccountNumber())) {
            String bankDisplay =
                    esc(fallback(data.bankName(), "Ngân hàng thụ hưởng"))
                            + (StringUtils.hasText(data.bankBin())
                                    ? " (BIN " + esc(data.bankBin().trim()) + ")"
                                    : "");
            String acctNo = esc(data.bankAccountNumber().trim());
            String acctName = esc(fallback(data.bankAccountName(), "-"));
            String memo =
                    StringUtils.hasText(data.transferMemo())
                            ? esc(data.transferMemo().trim())
                            : esc(
                                    BankTransferServiceImpl.transferContent(
                                            fallback(data.invoiceCode(), "INV")));
            return """
                    <div style="background: #eff6ff; border: 1px solid #93c5fd; padding: 14px 16px;">
                      <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #1e40af; margin-bottom: 8px;">
                        Hướng dẫn chuyển khoản thanh toán (VietQR / NAPAS 24/7)
                      </div>
                      <table style="width: 100%%; border-collapse: collapse; font-size: 13px;">
                        <tr>
                          <td style="padding: 3px 0; color: #1e3a8a; width: 42%%;">Ngân hàng thụ hưởng:</td>
                          <td style="padding: 3px 0; font-weight: 600; color: #0f172a;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #1e3a8a;">Số tài khoản:</td>
                          <td style="padding: 3px 0; font-family: monospace; font-weight: 700; color: #0f172a;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #1e3a8a;">Chủ tài khoản:</td>
                          <td style="padding: 3px 0; font-weight: 600; color: #0f172a;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #1e3a8a;">Số tiền chính xác:</td>
                          <td style="padding: 3px 0; font-weight: 700; color: #ab2523;">%s VNĐ</td>
                        </tr>
                        <tr>
                          <td style="padding: 3px 0; color: #1e3a8a;">Nội dung chuyển khoản:</td>
                          <td style="padding: 3px 0; font-family: monospace; font-weight: 700; color: #1d4ed8;">%s</td>
                        </tr>
                      </table>
                    </div>
                    """
                    .formatted(
                            bankDisplay,
                            acctNo,
                            acctName,
                            InvoiceReceiptOperations.formatVnd(total),
                            memo);
        }

        return "";
    }

    static void appendRow(StringBuilder sb, String label, String valueHtml) {
        sb.append("<tr><td style=\"padding: 3px 0; color: #64748b;\">")
                .append(label)
                .append("</td><td style=\"padding: 3px 0; color: #0f172a;\">")
                .append(valueHtml)
                .append("</td></tr>");
    }

    static String formatDate(LocalDateTime dt) {
        return dt != null ? dt.format(DATE_TIME_MINUTE) : "-";
    }

    static String fallback(String text, String defaultVal) {
        return StringUtils.hasText(text) ? text.trim() : defaultVal;
    }

    static String esc(String raw) {
        return raw == null ? "" : HtmlUtils.htmlEscape(raw, StandardCharsets.UTF_8.name());
    }
}

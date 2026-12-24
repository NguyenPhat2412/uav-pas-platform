package com.uav.platform.dto.record;

import java.math.BigDecimal;

/** Whole-VND invoice total split into subtotal and VAT, shared by the PDF receipt and the invoice email. */
public record InvoiceAmounts(
        BigDecimal total, BigDecimal subtotal, BigDecimal vatAmount, int vatPercent) {}

import jsPDF from 'jspdf';
import toast from 'react-hot-toast';

const ARABIC_RE = /[\u0600-\u06FF]/;

function sanitizeReportFilename(label, fallback = 'Report') {
  const cleaned = String(label || '')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

/**
 * Escape a single CSV cell cleanly and protect against spreadsheet formula injection (=, +, -, @).
 */
export function formatCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function formatCsvRow(cells) {
  return cells.map(formatCsvCell).join(',');
}

function resolveReportMetrics(summary = {}, breakdown = []) {
  const safeBreakdown = Array.isArray(breakdown) ? breakdown : [];
  const breakdownEarnings = safeBreakdown.reduce((s, c) => s + (Number(c?.earnings) || 0), 0);
  const breakdownFixed = safeBreakdown.reduce((s, c) => s + (Number(c?.fixed_salary) || 0), 0);
  const breakdownExpenses = safeBreakdown.reduce((s, c) => s + (Number(c?.expenses) || 0), 0);
  const breakdownSessions = safeBreakdown.reduce((s, c) => s + (Number(c?.sessions) || 0), 0);

  const grossEarnings =
    typeof summary.grossEarnings === 'number'
      ? summary.grossEarnings
      : typeof summary.totalYearlyEarnings === 'number'
        ? summary.totalYearlyEarnings
        : breakdownEarnings;

  const fixedSalaries =
    typeof summary.fixedSalaries === 'number'
      ? summary.fixedSalaries
      : typeof summary.totalFixedSalaries === 'number'
        ? summary.totalFixedSalaries
        : breakdownFixed;

  const totalExpenses =
    typeof summary.totalExpenses === 'number'
      ? summary.totalExpenses
      : breakdownExpenses;

  const netProfit = grossEarnings - totalExpenses;
  const totalSessions =
    typeof summary.totalSessions === 'number'
      ? summary.totalSessions
      : typeof summary.totalYearlySessions === 'number'
        ? summary.totalYearlySessions
        : breakdownSessions;

  return {
    grossEarnings,
    fixedSalaries,
    totalExpenses,
    netProfit,
    totalSessions,
    totalPatients: Number(summary.totalPatients) || 0,
  };
}

function getDefaultLabels(isArabic = false) {
  return isArabic
    ? {
        reportTitle: 'تقرير الأرباح والمصروفات — DentStory',
        reportingPeriod: 'فترة التقرير',
        clinicScope: 'العيادة',
        allClinics: 'كل العيادات',
        generatedOn: 'تاريخ الإنشاء',
        summarySection: 'الملخص المالي',
        metric: 'المؤشر',
        value: 'القيمة',
        grossEarnings: 'إجمالي الأرباح',
        fixedSalaries: 'الرواتب الثابتة',
        totalExpenses: 'إجمالي المصروفات',
        netProfit: 'صافي الربح',
        totalPatients: 'إجمالي المرضى',
        totalSessions: 'إجمالي الجلسات',
        breakdownSection: 'تفصيل العيادات',
        clinic: 'العيادة',
        commissions: 'العمولات',
        earnings: 'الأرباح',
        fixedSalary: 'الراتب الثابت',
        expenses: 'المصروفات',
        sessions: 'الجلسات',
        unknownClinic: 'عيادة غير محددة',
        currency: 'ج.م',
        pageOf: 'صفحة {{page}} من {{total}}',
        pdfSuccess: 'تم تحميل تقرير PDF بنجاح!',
        pdfError: 'تعذر إنشاء تقرير PDF.',
        csvSuccess: 'تم تحميل ملف Excel / CSV بنجاح!',
        csvError: 'تعذر إنشاء ملف CSV.',
      }
    : {
        reportTitle: 'DentStory Financial Report',
        reportingPeriod: 'Reporting Period',
        clinicScope: 'Clinic Scope',
        allClinics: 'All Clinics',
        generatedOn: 'Generated On',
        summarySection: 'Financial Summary',
        metric: 'Metric',
        value: 'Value',
        grossEarnings: 'Gross Earnings',
        fixedSalaries: 'Fixed Salaries',
        totalExpenses: 'Total Expenses',
        netProfit: 'Net Profit',
        totalPatients: 'Total Patients',
        totalSessions: 'Total Sessions',
        breakdownSection: 'Clinic Breakdown',
        clinic: 'Clinic',
        commissions: 'Commissions',
        earnings: 'Earnings',
        fixedSalary: 'Fixed Salary',
        expenses: 'Expenses',
        sessions: 'Sessions',
        unknownClinic: 'Unknown Clinic',
        currency: 'EGP',
        pageOf: 'Page {{page}} of {{total}}',
        pdfSuccess: 'PDF Report downloaded successfully!',
        pdfError: 'Failed to generate PDF report.',
        csvSuccess: 'CSV Report downloaded successfully!',
        csvError: 'Failed to generate CSV report.',
      };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawTextAligned(ctx, text, x, y, maxW, align = 'left', rtl = false) {
  ctx.save();
  if (rtl && 'direction' in ctx) ctx.direction = 'rtl';
  ctx.textAlign = align;
  ctx.fillText(String(text ?? ''), x, y, maxW);
  if ('direction' in ctx) ctx.direction = 'ltr';
  ctx.restore();
}

/**
 * Generates and downloads a bilingual (EN / AR RTL) high-DPI A4 PDF financial report.
 * Renders via HTML5 Canvas so Arabic script and clinic names render natively without Helvetica mojibake.
 */
export const generatePdfReport = (
  periodLabel,
  summary,
  breakdown = [],
  totalPatientsArg,
  totalSessionsArg,
  options = {},
) => {
  try {
    const isArabic =
      typeof options.isArabic === 'boolean'
        ? options.isArabic
        : ARABIC_RE.test(String(periodLabel || '')) ||
          (Array.isArray(breakdown) && breakdown.some((c) => ARABIC_RE.test(String(c?.clinicName || ''))));

    const L = { ...getDefaultLabels(isArabic), ...(options.labels || {}) };
    const locale = isArabic ? 'ar-EG' : 'en-US';
    const currency = options.currencyLabel || L.currency;
    const clinicScope = options.clinicLabel || L.allClinics;
    const mergedSummary = {
      ...summary,
      ...(typeof totalPatientsArg === 'number' ? { totalPatients: totalPatientsArg } : {}),
      ...(typeof totalSessionsArg === 'number' ? { totalSessions: totalSessionsArg } : {}),
    };
    const metrics = resolveReportMetrics(mergedSummary, breakdown);
    const fmtNum = (n) => (Number(n) || 0).toLocaleString(locale);
    const fmtMoney = (n) => `${fmtNum(n)} ${currency}`;

    const rows = Array.isArray(breakdown) ? breakdown : [];
    const PAGE_W = 1240;
    const PAGE_H = 1754; // A4 @ 150 DPI aspect
    const MARGIN = 72;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const ROW_H = 54;

    const firstPageMaxRows = 12;
    const nextPageMaxRows = 22;
    const chunks = [];
    if (rows.length <= firstPageMaxRows) {
      chunks.push(rows);
    } else {
      chunks.push(rows.slice(0, firstPageMaxRows));
      for (let i = firstPageMaxRows; i < rows.length; i += nextPageMaxRows) {
        chunks.push(rows.slice(i, i + nextPageMaxRows));
      }
    }
    const totalPages = Math.max(1, chunks.length);
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();
    const generatedStr = new Date().toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    chunks.forEach((pageRows, pageIdx) => {
      if (pageIdx > 0) doc.addPage();
      const canvas = document.createElement('canvas');
      canvas.width = PAGE_W;
      canvas.height = PAGE_H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, PAGE_W, PAGE_H);

      // Header Banner
      const headerH = pageIdx === 0 ? 186 : 128;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, PAGE_W, headerH);
      ctx.fillStyle = '#2589F5';
      ctx.fillRect(0, headerH - 6, PAGE_W, 6);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      const titleX = isArabic ? PAGE_W - MARGIN : MARGIN;
      drawTextAligned(ctx, L.reportTitle, titleX, 42, CONTENT_W, isArabic ? 'right' : 'left', isArabic);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 18px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
      const metaLine = `${L.reportingPeriod}: ${periodLabel}   ·   ${L.clinicScope}: ${clinicScope}`;
      drawTextAligned(ctx, metaLine, titleX, 94, CONTENT_W, isArabic ? 'right' : 'left', isArabic);

      if (pageIdx === 0) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 16px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
        drawTextAligned(
          ctx,
          `${L.generatedOn}: ${generatedStr}`,
          titleX,
          130,
          CONTENT_W,
          isArabic ? 'right' : 'left',
          isArabic,
        );
      }

      let cursorY = headerH + 40;

      // Summary Grid on Page 1
      if (pageIdx === 0) {
        ctx.fillStyle = '#0F172A';
        ctx.font = '800 22px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
        drawTextAligned(ctx, L.summarySection, titleX, cursorY, CONTENT_W, isArabic ? 'right' : 'left', isArabic);
        cursorY += 38;

        const summaryCards = [
          { label: L.grossEarnings, value: fmtMoney(metrics.grossEarnings), accent: '#10B981' },
          { label: L.fixedSalaries, value: fmtMoney(metrics.fixedSalaries), accent: '#2589F5' },
          { label: L.totalExpenses, value: fmtMoney(metrics.totalExpenses), accent: '#EF4444' },
          {
            label: L.netProfit,
            value: fmtMoney(metrics.netProfit),
            accent: metrics.netProfit >= 0 ? '#10B981' : '#EF4444',
          },
          { label: L.totalPatients, value: fmtNum(metrics.totalPatients), accent: '#6366F1' },
          { label: L.totalSessions, value: fmtNum(metrics.totalSessions), accent: '#0EA5E9' },
        ];

        const cardGap = 18;
        const cardW = (CONTENT_W - cardGap * 2) / 3;
        const cardH = 104;

        summaryCards.forEach((card, idx) => {
          const row = Math.floor(idx / 3);
          const rawCol = idx % 3;
          const col = isArabic ? 2 - rawCol : rawCol;
          const cx = MARGIN + col * (cardW + cardGap);
          const cy = cursorY + row * (cardH + 16);

          drawRoundedRect(ctx, cx, cy, cardW, cardH, 14);
          ctx.fillStyle = '#F8FAFC';
          ctx.fill();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = card.accent;
          ctx.fillRect(isArabic ? cx + cardW - 6 : cx, cy + 16, 6, cardH - 32);

          const textX = isArabic ? cx + cardW - 22 : cx + 22;
          ctx.fillStyle = '#64748B';
          ctx.font = '700 15px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
          drawTextAligned(ctx, card.label, textX, cy + 20, cardW - 36, isArabic ? 'right' : 'left', isArabic);

          ctx.fillStyle = '#0F172A';
          ctx.font = '800 24px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
          drawTextAligned(ctx, card.value, textX, cy + 54, cardW - 36, isArabic ? 'right' : 'left', isArabic);
        });

        cursorY += cardH * 2 + 56;
      }

      // Clinic Breakdown Table
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 22px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
      drawTextAligned(ctx, L.breakdownSection, titleX, cursorY, CONTENT_W, isArabic ? 'right' : 'left', isArabic);
      cursorY += 36;

      // Column ratios (LTR left-to-right; mirrored in RTL)
      const baseCols = [
        { key: 'clinic', label: L.clinic, width: 0.28, align: isArabic ? 'right' : 'left' },
        { key: 'earnings', label: L.earnings, width: 0.16, align: isArabic ? 'left' : 'right' },
        { key: 'fixed', label: L.fixedSalary, width: 0.16, align: isArabic ? 'left' : 'right' },
        { key: 'expenses', label: L.expenses, width: 0.14, align: isArabic ? 'left' : 'right' },
        { key: 'net', label: L.netProfit, width: 0.16, align: isArabic ? 'left' : 'right' },
        { key: 'sessions', label: L.sessions, width: 0.10, align: 'center' },
      ];
      const cols = isArabic ? [...baseCols].reverse() : baseCols;

      let colX = MARGIN;
      const positionedCols = cols.map((c) => {
        const w = c.width * CONTENT_W;
        const out = { ...c, x: colX, w };
        colX += w;
        return out;
      });

      // Table Head
      drawRoundedRect(ctx, MARGIN, cursorY, CONTENT_W, 48, 10);
      ctx.fillStyle = '#2589F5';
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      positionedCols.forEach((col) => {
        const tx =
          col.align === 'right'
            ? col.x + col.w - 14
            : col.align === 'center'
              ? col.x + col.w / 2
              : col.x + 14;
        drawTextAligned(ctx, col.label, tx, cursorY + 24, col.w - 20, col.align, isArabic);
      });
      cursorY += 52;

      pageRows.forEach((c, rIdx) => {
        const ry = cursorY + rIdx * ROW_H;
        ctx.fillStyle = rIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        ctx.fillRect(MARGIN, ry, CONTENT_W, ROW_H);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(MARGIN, ry + ROW_H - 1, CONTENT_W, 1);

        const net = (Number(c.earnings) || 0) - (Number(c.expenses) || 0);
        const valMap = {
          clinic: c.clinicName || L.unknownClinic,
          earnings: fmtMoney(c.earnings || 0),
          fixed: fmtMoney(c.fixed_salary || 0),
          expenses: fmtMoney(c.expenses || 0),
          net: fmtMoney(net),
          sessions: fmtNum(c.sessions || 0),
        };

        positionedCols.forEach((col) => {
          ctx.fillStyle =
            col.key === 'net'
              ? net >= 0
                ? '#059669'
                : '#DC2626'
              : col.key === 'expenses'
                ? '#DC2626'
                : '#0F172A';
          ctx.font =
            col.key === 'clinic' || col.key === 'net'
              ? '700 15px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif'
              : '500 15px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
          const tx =
            col.align === 'right'
              ? col.x + col.w - 14
              : col.align === 'center'
                ? col.x + col.w / 2
                : col.x + 14;
          drawTextAligned(ctx, valMap[col.key], tx, ry + ROW_H / 2, col.w - 20, col.align, isArabic);
        });
      });

      // Footer
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 14px "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      const pageStr = L.pageOf
        .replace('{{page}}', String(pageIdx + 1))
        .replace('{{total}}', String(totalPages));
      drawTextAligned(
        ctx,
        `${L.reportTitle} · ${pageStr}`,
        PAGE_W / 2,
        PAGE_H - 42,
        CONTENT_W,
        'center',
        isArabic,
      );

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      doc.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
      canvas.width = 0;
      canvas.height = 0;
    });

    const safeFile = sanitizeReportFilename(periodLabel, 'Financial_Report');
    doc.save(`DentStory_Report_${safeFile}.pdf`);
    toast.success(L.pdfSuccess);
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    const L = getDefaultLabels(Boolean(options?.isArabic));
    toast.error(options?.labels?.pdfError || L.pdfError);
  }
};

/**
 * Generates and downloads an Excel-safe UTF-8 BOM CSV financial report.
 */
export const generateCsvReport = (
  periodLabel,
  summary,
  breakdown = [],
  totalPatientsArg,
  totalSessionsArg,
  options = {},
) => {
  try {
    const isArabic =
      typeof options.isArabic === 'boolean'
        ? options.isArabic
        : ARABIC_RE.test(String(periodLabel || '')) ||
          (Array.isArray(breakdown) && breakdown.some((c) => ARABIC_RE.test(String(c?.clinicName || ''))));

    const L = { ...getDefaultLabels(isArabic), ...(options.labels || {}) };
    const locale = isArabic ? 'ar-EG' : 'en-US';
    const currency = options.currencyLabel || L.currency;
    const clinicScope = options.clinicLabel || L.allClinics;
    const mergedSummary = {
      ...summary,
      ...(typeof totalPatientsArg === 'number' ? { totalPatients: totalPatientsArg } : {}),
      ...(typeof totalSessionsArg === 'number' ? { totalSessions: totalSessionsArg } : {}),
    };
    const metrics = resolveReportMetrics(mergedSummary, breakdown);
    const rows = Array.isArray(breakdown) ? breakdown : [];

    const lines = [
      formatCsvRow([L.reportTitle]),
      formatCsvRow([L.reportingPeriod, periodLabel]),
      formatCsvRow([L.clinicScope, clinicScope]),
      formatCsvRow([L.generatedOn, new Date().toLocaleDateString(locale)]),
      '',
      formatCsvRow([L.summarySection]),
      formatCsvRow([L.metric, L.value, 'Currency']),
      formatCsvRow([L.grossEarnings, metrics.grossEarnings, currency]),
      formatCsvRow([L.fixedSalaries, metrics.fixedSalaries, currency]),
      formatCsvRow([L.totalExpenses, metrics.totalExpenses, currency]),
      formatCsvRow([L.netProfit, metrics.netProfit, currency]),
      formatCsvRow([L.totalPatients, metrics.totalPatients, '']),
      formatCsvRow([L.totalSessions, metrics.totalSessions, '']),
      '',
      formatCsvRow([L.breakdownSection]),
      formatCsvRow([L.clinic, L.commissions, L.fixedSalary, L.earnings, L.expenses, L.netProfit, L.sessions]),
    ];

    rows.forEach((c) => {
      const earnings = Number(c?.earnings) || 0;
      const expenses = Number(c?.expenses) || 0;
      const net = earnings - expenses;
      lines.push(
        formatCsvRow([
          c?.clinicName || L.unknownClinic,
          Number(c?.commission) || 0,
          Number(c?.fixed_salary) || 0,
          earnings,
          expenses,
          net,
          Number(c?.sessions) || 0,
        ]),
      );
    });

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeFile = sanitizeReportFilename(periodLabel, 'Financial_Report');
    link.href = url;
    link.download = `DentStory_Report_${safeFile}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);

    toast.success(L.csvSuccess);
  } catch (error) {
    console.error('Failed to generate CSV:', error);
    const L = getDefaultLabels(Boolean(options?.isArabic));
    toast.error(options?.labels?.csvError || L.csvError);
  }
};

/**
 * Generates an Excel-safe UTF-8 BOM CSV export of filtered expense records.
 */
export const generateExpensesCsvReport = ({
  expenses = [],
  periodLabel = '',
  totalAmount = 0,
  isArabic = false,
  currencyLabel,
  categoryLabels = {},
  labels = {},
}) => {
  try {
    const L = {
      title: isArabic ? 'سجل المصروفات — DentStory' : 'DentStory Expense Records',
      period: isArabic ? 'الفترة' : 'Period',
      total: isArabic ? 'الإجمالي' : 'Total',
      date: isArabic ? 'التاريخ' : 'Date',
      clinic: isArabic ? 'العيادة' : 'Clinic',
      category: isArabic ? 'الفئة' : 'Category',
      description: isArabic ? 'الوصف' : 'Description',
      amount: isArabic ? 'المبلغ' : 'Amount',
      currency: currencyLabel || (isArabic ? 'ج.م' : 'EGP'),
      success: labels.csvSuccess || (isArabic ? 'تم تحميل ملف Excel / CSV بنجاح!' : 'CSV Report downloaded successfully!'),
      error: labels.csvError || (isArabic ? 'تعذر إنشاء ملف CSV.' : 'Failed to generate CSV report.'),
      ...labels,
    };

    const locale = isArabic ? 'ar-EG' : 'en-GB';
    const lines = [
      formatCsvRow([L.title]),
      formatCsvRow([L.period, periodLabel || '-']),
      formatCsvRow([L.total, totalAmount, L.currency]),
      '',
      formatCsvRow([L.date, L.clinic, L.category, L.description, `${L.amount} (${L.currency})`]),
    ];

    (Array.isArray(expenses) ? expenses : []).forEach((exp) => {
      const catText = categoryLabels[exp?.category] || exp?.category || '';
      const dateStr = exp?.date ? new Date(exp.date).toLocaleDateString(locale) : '';
      lines.push(
        formatCsvRow([
          dateStr,
          exp?.clinic_id?.name || '',
          catText,
          exp?.description || '',
          Number(exp?.amount) || 0,
        ]),
      );
    });

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeFile = sanitizeReportFilename(periodLabel || 'Expenses', 'Expenses');
    link.href = url;
    link.download = `DentStory_Expenses_${safeFile}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);

    toast.success(L.success);
  } catch (error) {
    console.error('Failed to generate expenses CSV:', error);
    const fallback = isArabic ? 'تعذر إنشاء ملف CSV.' : 'Failed to generate CSV report.';
    toast.error(labels?.csvError || fallback);
  }
};

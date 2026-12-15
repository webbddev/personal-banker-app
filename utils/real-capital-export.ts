import type { RealCapitalReportContext } from '@/lib/real-capital-report/context-builder';
import type {
  RealCapitalReportOutput,
  ReportLanguage,
} from '@/lib/real-capital-report/schema';

function formatMDL(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  return `${Math.round(value).toLocaleString('en-US')} MDL`;
}

function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  return `${value.toFixed(2)}%`;
}

function getSafeFileSlug(month: string, lens: string): string {
  return `real-capital-report-${month}-${lens}`;
}

export function hasNonLatinCharacters(text: string): boolean {
  return /[^\u0000-\u024F\u2000-\u206F]/.test(text);
}

/**
 * Exports a Real Capital Preservation AI Report + verified data context to Excel (.xlsx).
 * Supports both English and Russian/Unicode text cleanly.
 */
export async function exportRealCapitalReportToExcel(params: {
  report: RealCapitalReportOutput;
  context: RealCapitalReportContext;
  language?: ReportLanguage;
}): Promise<void> {
  if (typeof window === 'undefined') return;

  const { report, context } = params;
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Insights
  const summaryRows: Array<Array<string | number>> = [
    ['Real Capital Preservation Report'],
    ['Month', `${context.selectedMonth.monthLabel} (${context.selectedMonth.month})`],
    ['Lens', context.lens === 'planning' ? 'Planning Forecast' : 'Historical (Per-Month)'],
    ['Month Status', context.selectedMonth.status],
    ['Health Verdict', report.healthStatus.toUpperCase()],
    ['Generated At', new Date(context.generatedAt).toLocaleString('en-US')],
    [],
    ['Headline', report.headline],
    ['Executive Summary', report.executiveSummary],
    [],
    ['Historical Trends & Risks'],
    ['Title', 'Severity', 'Type', 'Explanation'],
    ...report.historicalTrendsAndRisks.map((item) => [
      item.title,
      item.severity.toUpperCase(),
      item.isRecurringTrend ? 'Recurring Trend' : 'One-off Signal',
      item.explanation,
    ]),
    [],
    ['Actionable Recommendations'],
    ['Priority', 'Action', 'Expected Impact'],
    ...report.actionableRecommendations.map((rec) => [
      rec.priority.toUpperCase(),
      rec.action,
      rec.expectedImpact,
    ]),
  ];

  if (report.dataQualityNotes.length > 0) {
    summaryRows.push([], ['Data Quality Notes']);
    report.dataQualityNotes.forEach((note) => summaryRows.push([note]));
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 24 }, { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary & Insights');

  // Sheet 2: Key Metrics
  const metricsRows: Array<Array<string | number | null>> = [
    ['Key Metric Breakdowns (AI Explained)'],
    ['Metric', 'Value', 'Status', 'Plain-Language Meaning'],
    ...report.metricBreakdowns.map((m) => [
      m.title,
      m.formattedValue,
      m.status.toUpperCase(),
      m.plainMeaning,
    ]),
    [],
    ['Verified Dashboard Numbers (Selected Month)'],
    ['Metric', 'Value'],
    ['Total Principal (MDL)', context.selectedMonth.totalPrincipalMDL],
    ['Auto Monthly Income (MDL)', context.selectedMonth.autoMonthlyIncomeMDL],
    ['Extra Income (MDL)', context.selectedMonth.extraIncomeMDL],
    ['Total Monthly Income (MDL)', context.selectedMonth.totalMonthlyIncomeMDL],
    ['Required Reinvestment for Inflation (MDL)', context.selectedMonth.requiredReinvestmentMonthlyMDL],
    ['Effective Inflation Rate (%/yr)', context.selectedMonth.requiredReinvestmentPctAnnual],
    ['Sustainable Spending (MDL)', context.selectedMonth.sustainableSpendingMonthlyMDL],
    ['Spent Total (MDL)', context.selectedMonth.spentTotalMDL],
    ['Real Balance (MDL)', context.selectedMonth.realBalanceMonthlyMDL],
    ['Coverage (%)', context.selectedMonth.coveragePct],
    ['Target Principal (MDL)', context.selectedMonth.targetPrincipalMDL],
    ['Real Principal Gap (MDL)', context.selectedMonth.realPrincipalGapMDL],
    ['Real Return (%/yr)', context.selectedMonth.realReturnAnnualPct],
    ['Real Withdrawal Rate (%/yr)', context.selectedMonth.realWithdrawalRateAnnualPct],
    ['Cash Income Coverage (x)', context.selectedMonth.cashCoverage],
  ];

  const wsMetrics = XLSX.utils.aoa_to_sheet(metricsRows);
  wsMetrics['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 14 }, { wch: 68 }];
  XLSX.utils.book_append_sheet(wb, wsMetrics, 'Key Metrics');

  // Sheet 3: Monthly History
  const historyRows = context.historySeries.map((row) => ({
    Month: row.month,
    Label: row.monthLabel,
    Status: row.status,
    'Principal (MDL)': row.totalPrincipalMDL,
    'Total Income (MDL)': row.totalMonthlyIncomeMDL,
    'Required Reinvestment (MDL)': row.requiredReinvestmentMonthlyMDL,
    'Inflation (%/yr)': row.requiredReinvestmentPctAnnual,
    'Sustainable (MDL)': row.sustainableSpendingMonthlyMDL,
    'Spent (MDL)': row.spentTotalMDL ?? '',
    'Real Balance (MDL)': row.realBalanceMonthlyMDL ?? '',
    'Coverage (%)': row.coveragePct ?? '',
    'Target Principal (MDL)': row.targetPrincipalMDL ?? '',
    'Principal Gap (MDL)': row.realPrincipalGapMDL ?? '',
    'Real Return (%/yr)': row.realReturnAnnualPct,
    'Withdrawal Rate (%/yr)': row.realWithdrawalRateAnnualPct ?? '',
  }));

  const wsHistory = XLSX.utils.json_to_sheet(historyRows);
  wsHistory['!cols'] = [
    { wch: 10 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsHistory, 'Monthly History');

  XLSX.writeFile(
    wb,
    `${getSafeFileSlug(context.selectedMonth.month, context.lens)}.xlsx`,
  );
}

/**
 * Exports an English Real Capital Preservation AI Report + verified tables to PDF.
 */
export async function exportRealCapitalReportToPDF(params: {
  report: RealCapitalReportOutput;
  context: RealCapitalReportContext;
}): Promise<void> {
  if (typeof window === 'undefined') return;

  const { report, context } = params;
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Header Banner
  doc.setFillColor(13, 148, 136); // Teal 600
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Real Capital Preservation Report', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const subtitle = `${context.selectedMonth.monthLabel} (${context.selectedMonth.month})  •  ${
    context.lens === 'planning' ? 'Planning Lens' : 'Historical Lens'
  }  •  Status: ${context.selectedMonth.status}  •  Health: ${report.healthStatus.toUpperCase()}`;
  doc.text(subtitle, margin, 20);

  y = 36;
  doc.setTextColor(15, 23, 42);

  // Headline & Executive Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const headlineLines = doc.splitTextToSize(
    report.headline,
    pageWidth - margin * 2,
  );
  doc.text(headlineLines, margin, y);
  y += headlineLines.length * 5.5 + 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(
    report.executiveSummary,
    pageWidth - margin * 2,
  );
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.8 + 6;

  // Key Metrics Breakdown Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Key Metrics Breakdown', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Metric', 'Value', 'Status', 'Plain-Language Explanation']],
    body: report.metricBreakdowns.map((m) => [
      m.title,
      m.formattedValue,
      m.status.toUpperCase(),
      m.plainMeaning,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 36, fontStyle: 'bold' },
      1: { cellWidth: 30 },
      2: { cellWidth: 18 },
      3: { cellWidth: 'auto' },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Historical Trends & Risks
  if (y > 240) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Historical Trends & Risks', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Signal', 'Severity', 'Pattern', 'Analysis']],
    body: report.historicalTrendsAndRisks.map((t) => [
      t.title,
      t.severity.toUpperCase(),
      t.isRecurringTrend ? 'Recurring' : 'One-off',
      t.explanation,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 36, fontStyle: 'bold' },
      1: { cellWidth: 18 },
      2: { cellWidth: 20 },
      3: { cellWidth: 'auto' },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Actionable Recommendations
  if (y > 240) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Actionable Recommendations', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Priority', 'Recommended Step', 'Expected Impact']],
    body: report.actionableRecommendations.map((r) => [
      r.priority.toUpperCase(),
      r.action,
      r.expectedImpact,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 20, fontStyle: 'bold' },
      1: { cellWidth: 80 },
      2: { cellWidth: 'auto' },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Monthly History Snapshot Table
  if (y > 220) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Monthly History Context', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        'Month',
        'Status',
        'Income',
        'Sustainable',
        'Spent',
        'Real Balance',
        'Coverage',
      ],
    ],
    body: context.historySeries.map((row) => [
      row.month,
      row.status,
      formatMDL(row.totalMonthlyIncomeMDL),
      formatMDL(row.sustainableSpendingMonthlyMDL),
      formatMDL(row.spentTotalMDL),
      formatMDL(row.realBalanceMonthlyMDL),
      formatPct(row.coveragePct),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold' },
  });

  if (report.dataQualityNotes.length > 0) {
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
    if (y > 265) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Data Quality Notes', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    report.dataQualityNotes.forEach((note) => {
      const lines = doc.splitTextToSize(`• ${note}`, pageWidth - margin * 2);
      doc.text(lines, margin, y);
      y += lines.length * 4.2;
    });
  }

  doc.save(`${getSafeFileSlug(context.selectedMonth.month, context.lens)}.pdf`);
}

import type { RealCapitalDashboardData } from '@/lib/real-capital/dashboard-data';
import type {
  MonthStatus,
  RealCapitalAverages,
  RealCapitalMonthMetrics,
  RealCapitalProjection,
  RealCapitalSettingsDTO,
} from '@/utils/real-capital-calculations';
import { round2 } from '@/utils/real-capital-calculations';
import type { ReportLens } from './schema';

export interface ReportHistoryPoint {
  month: string;
  monthLabel: string;
  status: MonthStatus;
  totalPrincipalMDL: number;
  autoMonthlyIncomeMDL: number;
  extraIncomeMDL: number;
  totalMonthlyIncomeMDL: number;
  cashIncomeMDL: number;
  accruedIncomeMDL: number;
  nominalYieldAnnualPct: number;
  requiredReinvestmentMonthlyMDL: number;
  requiredReinvestmentPctAnnual: number;
  sustainableSpendingMonthlyMDL: number;
  sustainableSpendingAutoOnlyMDL: number;
  isSustainableNegative: boolean;
  spentTotalMDL: number | null;
  spentEssentialMDL: number | null;
  spentDiscretionaryMDL: number | null;
  spendingNote: string | null;
  inflationConfirmed: boolean;
  inflationOverridePct: number | null;
  realBalanceMonthlyMDL: number | null;
  realBalanceWithoutExtraMDL: number | null;
  coveragePct: number | null;
  realWithdrawalRateAnnualPct: number | null;
  realReturnAnnualPct: number;
  cashCoverage: number | null;
  cashCoversSpending: boolean | null;
  targetPrincipalMDL: number | null;
  realPrincipalGapMDL: number | null;
  erosionRateAnnual: number | null;
  autoErosionRateAnnual: number | null;
}

export interface MonthDelta {
  comparedToMonth: string;
  comparedToMonthLabel: string;
  principalDeltaMDL: number;
  incomeDeltaMDL: number;
  sustainableDeltaMDL: number;
  spentDeltaMDL: number | null;
  realBalanceDeltaMDL: number | null;
  coverageDeltaPct: number | null;
}

export interface TrendSignals {
  totalRecordedMonths: number;
  monthsWithSpendingCount: number;
  finalizedMonthsCount: number;
  preliminaryMonthsCount: number;
  consecutiveDeficitMonthsFromSelected: number;
  consecutiveSurplusMonthsFromSelected: number;
  deficitMonthsLast6M: number;
  surplusMonthsLast6M: number;
  selectedMonthSpendingRatioTo3MAvg: number | null;
  discretionarySharePct: number | null;
  extraIncomeSharePct: number | null;
}

export interface RealCapitalReportContext {
  generatedAt: string;
  lens: ReportLens;
  lensExplanation: string;
  selectedMonth: ReportHistoryPoint;
  previousMonthDelta: MonthDelta | null;
  historySeries: ReportHistoryPoint[];
  averages: RealCapitalAverages;
  projections: {
    projection3M: RealCapitalProjection;
    projection12M: RealCapitalProjection;
  };
  trendSignals: TrendSignals;
  settings: RealCapitalSettingsDTO;
  currentPlanningInflationPct: number;
}

export const REAL_CAPITAL_METRIC_GLOSSARY = `
METRIC DEFINITIONS & CALCULATION RULES (DO NOT CONFUSE OR REDEFINE):
1. Currency: All monetary amounts are in MDL (Moldovan Leu), already FX-converted at the month snapshot.
2. Lenses:
   - "planning": Evaluates months using the current Expected Planning Inflation rate (forward-looking consistency).
   - "historical": Evaluates each month using the inflation assumption or per-month override saved for that specific month.
3. Month Status:
   - "Waiting": Portfolio snapshot exists, but monthly spending has NOT been entered yet (spentTotalMDL is null).
   - "Preliminary": Spending was entered, but monthly inflation has not been confirmed as Final.
   - "Final": Spending entered AND inflation confirmed by the user.
4. Core Monthly Metrics:
   - totalPrincipalMDL: Total active portfolio principal at the month snapshot.
   - autoMonthlyIncomeMDL: Automatic monthly portfolio income (cashIncomeMDL from bank deposits/real estate + accruedIncomeMDL from gov/corporate bonds & eVMS).
   - extraIncomeMDL: One-off or extra non-portfolio income added for that month.
   - totalMonthlyIncomeMDL = autoMonthlyIncomeMDL + extraIncomeMDL.
   - requiredReinvestmentMonthlyMDL: Monthly amount that must remain invested to offset inflation on nominal assets (Real Estate is excluded from nominal principal inflation charge because real assets adjust with inflation).
   - sustainableSpendingMonthlyMDL = totalMonthlyIncomeMDL - requiredReinvestmentMonthlyMDL. If negative (isSustainableNegative = true), inflation exceeds income so any spending erodes real capital.
   - sustainableSpendingAutoOnlyMDL = autoMonthlyIncomeMDL - requiredReinvestmentMonthlyMDL (excludes one-off extra income).
   - realBalanceMonthlyMDL = sustainableSpendingMonthlyMDL - spentTotalMDL.
     * POSITIVE (>= 0) = real purchasing power preserved or grew (surplus).
     * NEGATIVE (< 0) = real purchasing power eroded (deficit).
   - coveragePct = (spentTotalMDL / sustainableSpendingMonthlyMDL) * 100 (null if sustainable <= 0 or spending not entered).
     * <= 100% is healthy (spending within sustainable limit); > 100% means overspending.
   - targetPrincipalMDL: Baseline principal compounded by inflation from baselineMonth to that month.
   - realPrincipalGapMDL = totalPrincipalMDL - targetPrincipalMDL.
     * POSITIVE (>= 0) = actual portfolio is ahead of inflation-adjusted target principal.
     * NEGATIVE (< 0) = actual portfolio trails the inflation-adjusted target principal.
   - realReturnAnnualPct: Annualized Fisher real yield ((1 + nominalYield) / (1 + effectivePortfolioInflation) - 1) * 100.
   - realWithdrawalRateAnnualPct: Annualized spending as % of principal ((spentTotalMDL * 12) / totalPrincipalMDL * 100). Compare against realReturnAnnualPct: if withdrawal > real return, real capital shrinks.
   - cashCoverage = cashIncomeMDL / spentTotalMDL (>= 1.0 means liquid cash income alone covers all monthly spending without touching accrued bond yields or principal).
   - erosionRateAnnual: ((spentTotalMDL - sustainableSpendingMonthlyMDL) * 12) / totalPrincipalMDL. Positive = annual erosion rate; negative = annual real accumulation rate.
5. Projections (projection3M / projection12M):
   - Extrapolates future real purchasing power over 5, 10, 20, and 30 years using trailing 3M or 12M smoothed auto-erosion rate (excluding one-off extra income).
`.trim();

function toHistoryPoint(m: RealCapitalMonthMetrics): ReportHistoryPoint {
  return {
    month: m.month,
    monthLabel: m.monthLabel,
    status: m.status,
    totalPrincipalMDL: round2(m.totalPrincipalMDL),
    autoMonthlyIncomeMDL: round2(m.autoMonthlyIncomeMDL),
    extraIncomeMDL: round2(m.extraIncomeMDL),
    totalMonthlyIncomeMDL: round2(m.totalMonthlyIncomeMDL),
    cashIncomeMDL: round2(m.snapshot.cashIncomeMDL),
    accruedIncomeMDL: round2(m.snapshot.accruedIncomeMDL),
    nominalYieldAnnualPct: round2(m.nominalYieldAnnualPct),
    requiredReinvestmentMonthlyMDL: round2(m.requiredReinvestmentMonthlyMDL),
    requiredReinvestmentPctAnnual: round2(m.requiredReinvestmentPctAnnual),
    sustainableSpendingMonthlyMDL: round2(m.sustainableSpendingMonthlyMDL),
    sustainableSpendingAutoOnlyMDL: round2(m.sustainableSpendingAutoOnlyMDL),
    isSustainableNegative: m.isSustainableNegative,
    spentTotalMDL: m.spentTotalMDL !== null ? round2(m.spentTotalMDL) : null,
    spentEssentialMDL: m.spending ? round2(m.spending.spentEssentialMDL) : null,
    spentDiscretionaryMDL: m.spending
      ? round2(m.spending.spentDiscretionaryMDL)
      : null,
    spendingNote: m.spending?.note ?? null,
    inflationConfirmed: m.spending?.inflationConfirmed ?? false,
    inflationOverridePct: m.spending?.inflationOverridePct ?? null,
    realBalanceMonthlyMDL:
      m.realBalanceMonthlyMDL !== null ? round2(m.realBalanceMonthlyMDL) : null,
    realBalanceWithoutExtraMDL:
      m.realBalanceWithoutExtraMDL !== null
        ? round2(m.realBalanceWithoutExtraMDL)
        : null,
    coveragePct: m.coveragePct !== null ? round2(m.coveragePct) : null,
    realWithdrawalRateAnnualPct:
      m.realWithdrawalRateAnnualPct !== null
        ? round2(m.realWithdrawalRateAnnualPct)
        : null,
    realReturnAnnualPct: round2(m.realReturnAnnualPct),
    cashCoverage: m.cashCoverage !== null ? round2(m.cashCoverage) : null,
    cashCoversSpending: m.cashCoversSpending,
    targetPrincipalMDL:
      m.targetPrincipalMDL !== null ? round2(m.targetPrincipalMDL) : null,
    realPrincipalGapMDL:
      m.realPrincipalGapMDL !== null ? round2(m.realPrincipalGapMDL) : null,
    erosionRateAnnual:
      m.erosionRateAnnual !== null ? round2(m.erosionRateAnnual) : null,
    autoErosionRateAnnual:
      m.autoErosionRateAnnual !== null ? round2(m.autoErosionRateAnnual) : null,
  };
}

function computeDelta(
  current: ReportHistoryPoint,
  previous: ReportHistoryPoint | undefined,
): MonthDelta | null {
  if (!previous) return null;

  return {
    comparedToMonth: previous.month,
    comparedToMonthLabel: previous.monthLabel,
    principalDeltaMDL: round2(
      current.totalPrincipalMDL - previous.totalPrincipalMDL,
    ),
    incomeDeltaMDL: round2(
      current.totalMonthlyIncomeMDL - previous.totalMonthlyIncomeMDL,
    ),
    sustainableDeltaMDL: round2(
      current.sustainableSpendingMonthlyMDL -
        previous.sustainableSpendingMonthlyMDL,
    ),
    spentDeltaMDL:
      current.spentTotalMDL !== null && previous.spentTotalMDL !== null
        ? round2(current.spentTotalMDL - previous.spentTotalMDL)
        : null,
    realBalanceDeltaMDL:
      current.realBalanceMonthlyMDL !== null &&
      previous.realBalanceMonthlyMDL !== null
        ? round2(current.realBalanceMonthlyMDL - previous.realBalanceMonthlyMDL)
        : null,
    coverageDeltaPct:
      current.coveragePct !== null && previous.coveragePct !== null
        ? round2(current.coveragePct - previous.coveragePct)
        : null,
  };
}

function computeTrendSignals(
  historySeries: ReportHistoryPoint[],
  selectedIndex: number,
  averages: RealCapitalAverages,
): TrendSignals {
  const selected = historySeries[selectedIndex];
  const fromSelected = historySeries.slice(selectedIndex);
  const withSpending = fromSelected.filter(
    (m) => m.realBalanceMonthlyMDL !== null,
  );

  let consecutiveDeficitMonthsFromSelected = 0;
  for (const m of withSpending) {
    if ((m.realBalanceMonthlyMDL ?? 0) < 0) {
      consecutiveDeficitMonthsFromSelected += 1;
    } else {
      break;
    }
  }

  let consecutiveSurplusMonthsFromSelected = 0;
  for (const m of withSpending) {
    if ((m.realBalanceMonthlyMDL ?? -1) >= 0) {
      consecutiveSurplusMonthsFromSelected += 1;
    } else {
      break;
    }
  }

  const last6WithSpending = withSpending.slice(0, 6);
  const deficitMonthsLast6M = last6WithSpending.filter(
    (m) => (m.realBalanceMonthlyMDL ?? 0) < 0,
  ).length;
  const surplusMonthsLast6M = last6WithSpending.filter(
    (m) => (m.realBalanceMonthlyMDL ?? -1) >= 0,
  ).length;

  const selectedMonthSpendingRatioTo3MAvg =
    selected.spentTotalMDL !== null &&
    averages.avgSpent3M !== null &&
    averages.avgSpent3M > 0
      ? round2(selected.spentTotalMDL / averages.avgSpent3M)
      : null;

  const discretionarySharePct =
    selected.spentTotalMDL !== null &&
    selected.spentTotalMDL > 0 &&
    selected.spentDiscretionaryMDL !== null
      ? round2((selected.spentDiscretionaryMDL / selected.spentTotalMDL) * 100)
      : null;

  const extraIncomeSharePct =
    selected.totalMonthlyIncomeMDL > 0 && selected.extraIncomeMDL > 0
      ? round2((selected.extraIncomeMDL / selected.totalMonthlyIncomeMDL) * 100)
      : null;

  return {
    totalRecordedMonths: historySeries.length,
    monthsWithSpendingCount: historySeries.filter(
      (m) => m.spentTotalMDL !== null,
    ).length,
    finalizedMonthsCount: historySeries.filter((m) => m.status === 'Final')
      .length,
    preliminaryMonthsCount: historySeries.filter(
      (m) => m.status === 'Preliminary',
    ).length,
    consecutiveDeficitMonthsFromSelected,
    consecutiveSurplusMonthsFromSelected,
    deficitMonthsLast6M,
    surplusMonthsLast6M,
    selectedMonthSpendingRatioTo3MAvg,
    discretionarySharePct,
    extraIncomeSharePct,
  };
}

/**
 * Pure transformer: builds a validated, bounded AI report context from dashboard data.
 */
export function buildReportContextFromDashboard(
  data: RealCapitalDashboardData,
  options: {
    month?: string;
    lens: ReportLens;
  },
): RealCapitalReportContext {
  const sourceMetrics =
    options.lens === 'planning'
      ? data.planningMonthsMetrics
      : data.monthsMetrics;

  if (sourceMetrics.length === 0) {
    throw new Error(
      'No monthly snapshots or spending records exist yet to generate a report.',
    );
  }

  const allPoints = sourceMetrics.map(toHistoryPoint);

  let selectedIndex = options.month
    ? allPoints.findIndex((m) => m.month === options.month)
    : -1;

  if (selectedIndex === -1) {
    const defaultSummary =
      options.lens === 'planning'
        ? data.activePlanningSummaryMonth
        : data.activeSummaryMonth;
    if (defaultSummary) {
      selectedIndex = allPoints.findIndex(
        (m) => m.month === defaultSummary.month,
      );
    }
  }

  if (selectedIndex === -1) {
    selectedIndex = 0;
  }

  const selectedMonth = allPoints[selectedIndex];
  const historySeries = allPoints.slice(selectedIndex, selectedIndex + 12);
  const previousMonth = allPoints[selectedIndex + 1];
  const averages =
    options.lens === 'planning' ? data.planningAverages : data.averages;

  return {
    generatedAt: new Date().toISOString(),
    lens: options.lens,
    lensExplanation:
      options.lens === 'planning'
        ? `Planning lens evaluates all months against the current expected planning inflation (${data.currentAssumption.valuePct.toFixed(2)}% MDL benchmark, currency-matched to your portfolio).`
        : 'Historical lens evaluates each month using the exact inflation assumption or per-month override recorded for that month.',
    selectedMonth,
    previousMonthDelta: computeDelta(selectedMonth, previousMonth),
    historySeries,
    averages,
    projections: {
      projection3M: data.projection3M,
      projection12M: data.projection12M,
    },
    trendSignals: computeTrendSignals(allPoints, selectedIndex, averages),
    settings: data.settings,
    currentPlanningInflationPct: round2(data.currentAssumption.valuePct),
  };
}

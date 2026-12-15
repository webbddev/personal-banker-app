import type { FinancialInstrument } from '@/types/investment-schema';
import {
  convertCurrency,
  ExchangeRates,
  SupportedCurrencyCode,
} from './currency-formatter';
import {
  calculateMonthlyReturn,
  calculateTotalAmount,
} from './investment-calculations';
import { INVESTMENT_TYPES } from './investment-constants';

export const DEFAULT_EXPECTED_INFLATION_PCT = 7.3;

export const CURRENCY_INFLATION_BENCHMARKS: Record<
  Exclude<SupportedCurrencyCode, 'MDL'>,
  number
> = {
  EUR: 2.2,
  USD: 2.5,
  GBP: 2.5,
};

export const INFLATION_PRESETS = [
  {
    label: 'Use 5.0% Target',
    valuePct: 5.0,
    source: 'NBM Inflation Target (5.0%)',
  },
  {
    label: 'Use 7.3% NBM 2026',
    valuePct: 7.3,
    source: 'NBM Inflation Report Forecast 2026 (7.3%)',
  },
  {
    label: 'Use 6.9% NBM 2027',
    valuePct: 6.9,
    source: 'NBM Inflation Report Forecast 2027 (6.9%)',
  },
] as const;

export const CASH_INVESTMENT_TYPES = new Set<string>([
  INVESTMENT_TYPES.BANK_DEPOSIT,
  INVESTMENT_TYPES.REAL_ESTATE,
]);

export const ACCRUED_INVESTMENT_TYPES = new Set<string>([
  INVESTMENT_TYPES.GOVERNMENT_BOND,
  INVESTMENT_TYPES.EVMS,
  INVESTMENT_TYPES.CORPORATE_BOND,
]);

export type MonthStatus = 'Waiting' | 'Preliminary' | 'Final';

export interface InflationAssumptionDTO {
  id: string;
  valuePct: number;
  validFromMonth: string;
  validToMonth: string | null;
  source: string;
  createdAt: string;
}

export interface MonthlySpendingDTO {
  id: string;
  month: string;
  spentTotalMDL: number;
  spentEssentialMDL: number;
  spentDiscretionaryMDL: number;
  note: string | null;
  inflationConfirmed: boolean;
  inflationOverridePct: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyPortfolioSnapshotDTO {
  id: string;
  month: string;
  totalPrincipalMDL: number;
  autoMonthlyIncomeMDL: number;
  extraIncomeMDL: number;
  extraIncomeNote: string | null;
  cashIncomeMDL: number;
  accruedIncomeMDL: number;
  govBondsYieldPct: number;
  depositsYieldPct: number;
  bnmBaseRatePct: number | null;
  isManualOverride: boolean;
  createdAt: string;
}

export interface RealCapitalSettingsDTO {
  expectedInflationAnnual: number;
  baselineMonth: string | null;
  baselinePrincipalMDL: number | null;
}

export interface RealCapitalMonthMetrics {
  month: string;
  monthLabel: string;
  monthShortLabel: string;
  status: MonthStatus;
  snapshot: MonthlyPortfolioSnapshotDTO;
  spending: MonthlySpendingDTO | null;
  assumption: InflationAssumptionDTO;
  totalPrincipalMDL: number;
  autoMonthlyIncomeMDL: number;
  extraIncomeMDL: number;
  totalMonthlyIncomeMDL: number;
  nominalYieldAnnualPct: number;
  nominalPrincipalMDL: number;
  requiredReinvestmentMonthlyMDL: number;
  requiredReinvestmentPctAnnual: number;
  sustainableSpendingMonthlyMDL: number;
  sustainableSpendingAutoOnlyMDL: number;
  isSustainableNegative: boolean;
  spentTotalMDL: number | null;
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

export interface RealCapitalAverages {
  avgSpent3M: number | null;
  avgSpent6M: number | null;
  avgSpent12M: number | null;
  avgRealBalance3M: number | null;
  avgRealBalance6M: number | null;
  avgRealBalance12M: number | null;
  avgCoverage3M: number | null;
  avgCoverage6M: number | null;
  avgCoverage12M: number | null;
  avgCoverage3MNoSustainable: boolean;
  avgCoverage6MNoSustainable: boolean;
  avgCoverage12MNoSustainable: boolean;
}

export interface RealCapitalProjection {
  hasData: boolean;
  windowMonths: number;
  monthsUsedCount: number;
  expectedInflationPct: number;
  avgAutoErosionRateAnnual: number | null;
  isPreservedOrGrowing: boolean;
  projected5YearsMDL: number | null;
  projected10YearsMDL: number | null;
  projected20YearsMDL: number | null;
  projected30YearsMDL: number | null;
  remainingPctAfter30Years: number | null;
  yearsUntilDepletion?: number | null;
}

export function round2(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function getMonthKeyFromDate(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [yearStr, monthStr] = monthKey.split('-');
  return {
    year: Number(yearStr),
    month: Number(monthStr),
  };
}

export function formatMonthKey(year: number, month1Based: number): string {
  return `${year}-${String(month1Based).padStart(2, '0')}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  if (month === 1) {
    return formatMonthKey(year - 1, 12);
  }
  return formatMonthKey(year, month - 1);
}

export function getNextMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  if (month === 12) {
    return formatMonthKey(year + 1, 1);
  }
  return formatMonthKey(year, month + 1);
}

export function getMonthEndDateUTC(monthKey: string): Date {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
}

export function getMonthReferenceDate(monthKey: string): Date {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(Date.UTC(year, month - 1, 15));
}

export function formatMonthLabel(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthShortLabel(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function diffMonths(fromMonth: string, toMonth: string): number {
  const a = parseMonthKey(fromMonth);
  const b = parseMonthKey(toMonth);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

/**
 * Filters investments that are active for the given snapshot month:
 * excludes EXPIRED items and items whose expirationDate <= end of snapshot month.
 */
export function filterActiveInvestmentsForMonth(
  investments: FinancialInstrument[],
  monthKey: string,
): FinancialInstrument[] {
  const monthEnd = getMonthEndDateUTC(monthKey);
  return investments.filter((inv) => {
    if (inv.expirationStatus === 'EXPIRED') return false;
    return new Date(inv.expirationDate).getTime() > monthEnd.getTime();
  });
}

/**
 * Computes portfolio snapshot metrics for a given month from active investments.
 */
export function computePortfolioSnapshotValues(
  investments: FinancialInstrument[],
  exchangeRates: ExchangeRates,
  monthKey: string,
): {
  totalPrincipalMDL: number;
  autoMonthlyIncomeMDL: number;
  cashIncomeMDL: number;
  accruedIncomeMDL: number;
  govBondsYieldPct: number;
  depositsYieldPct: number;
} {
  const active = filterActiveInvestmentsForMonth(investments, monthKey);
  const referenceDate = getMonthReferenceDate(monthKey);

  const totalPrincipalMDL = round2(calculateTotalAmount(active, exchangeRates));

  let cashIncomeMDL = 0;
  let accruedIncomeMDL = 0;

  let govBondPrincipalSum = 0;
  let govBondWeightedRateSum = 0;
  const govBondRates: number[] = [];

  let depositPrincipalSum = 0;
  let depositWeightedRateSum = 0;
  const depositRates: number[] = [];

  for (const inv of active) {
    const currency = inv.currency as SupportedCurrencyCode;
    const amount = Number(inv.investmentAmount);
    const rate = Number(inv.interestRate);
    const tax = Number(inv.incomeTax);

    const monthlyReturnOriginal = calculateMonthlyReturn(
      amount,
      rate,
      tax,
      referenceDate,
      {
        investmentType: inv.investmentType,
        monthlyRent: inv.monthlyRent ?? undefined,
      },
    );

    const monthlyReturnMDL = convertCurrency(
      monthlyReturnOriginal,
      currency,
      'MDL',
      exchangeRates,
    );

    if (CASH_INVESTMENT_TYPES.has(inv.investmentType)) {
      cashIncomeMDL += monthlyReturnMDL;
    } else if (ACCRUED_INVESTMENT_TYPES.has(inv.investmentType)) {
      accruedIncomeMDL += monthlyReturnMDL;
    } else {
      accruedIncomeMDL += monthlyReturnMDL;
    }

    const principalMDL = convertCurrency(amount, currency, 'MDL', exchangeRates);
    if (inv.investmentType === INVESTMENT_TYPES.GOVERNMENT_BOND) {
      govBondPrincipalSum += principalMDL;
      govBondWeightedRateSum += principalMDL * rate;
      govBondRates.push(rate);
    } else if (inv.investmentType === INVESTMENT_TYPES.BANK_DEPOSIT) {
      depositPrincipalSum += principalMDL;
      depositWeightedRateSum += principalMDL * rate;
      depositRates.push(rate);
    }
  }

  cashIncomeMDL = round2(cashIncomeMDL);
  accruedIncomeMDL = round2(accruedIncomeMDL);
  const autoMonthlyIncomeMDL = round2(cashIncomeMDL + accruedIncomeMDL);

  const govBondsYieldPct =
    govBondPrincipalSum > 0
      ? round2(govBondWeightedRateSum / govBondPrincipalSum)
      : govBondRates.length > 0
        ? round2(govBondRates.reduce((a, b) => a + b, 0) / govBondRates.length)
        : 0;

  const depositsYieldPct =
    depositPrincipalSum > 0
      ? round2(depositWeightedRateSum / depositPrincipalSum)
      : depositRates.length > 0
        ? round2(depositRates.reduce((a, b) => a + b, 0) / depositRates.length)
        : 0;

  return {
    totalPrincipalMDL,
    autoMonthlyIncomeMDL,
    cashIncomeMDL,
    accruedIncomeMDL,
    govBondsYieldPct,
    depositsYieldPct,
  };
}

/**
 * Computes nominal (monetary) principal in MDL for a given month, excluding
 * real-asset principal (Real Estate) which naturally tracks inflation.
 */
export function computeNominalPrincipalMDL(
  investments: FinancialInstrument[],
  exchangeRates: ExchangeRates,
  monthKey: string,
): number {
  const active = filterActiveInvestmentsForMonth(investments, monthKey);
  let sum = 0;
  for (const inv of active) {
    if (inv.investmentType === INVESTMENT_TYPES.REAL_ESTATE) continue;
    sum += convertCurrency(
      Number(inv.investmentAmount),
      inv.currency as SupportedCurrencyCode,
      'MDL',
      exchangeRates,
    );
  }
  return round2(sum);
}

/**
 * Computes a principal-weighted blended annual inflation rate (%) across nominal
 * (monetary) asset currencies for a given month: MDL principal uses `mdlInflationPct`,
 * while EUR/USD/GBP principal uses their respective hard-currency inflation benchmarks.
 * Real estate (real asset) principal is excluded from nominal currency weighting.
 */
export function computeCurrencyMatchedInflationPct(
  investments: FinancialInstrument[],
  exchangeRates: ExchangeRates,
  monthKey: string,
  mdlInflationPct: number,
  currencyRatesOverride?: Partial<Record<SupportedCurrencyCode, number>>,
): number {
  const active = filterActiveInvestmentsForMonth(investments, monthKey);
  if (active.length === 0) return mdlInflationPct;

  let totalPrincipalMDL = 0;
  let weightedInflationSum = 0;

  for (const inv of active) {
    if (inv.investmentType === INVESTMENT_TYPES.REAL_ESTATE) continue;
    const currency = inv.currency as SupportedCurrencyCode;
    const principalMDL = convertCurrency(
      Number(inv.investmentAmount),
      currency,
      'MDL',
      exchangeRates,
    );
    if (principalMDL <= 0) continue;

    const ratePct =
      currencyRatesOverride?.[currency] ??
      (currency === 'MDL'
        ? mdlInflationPct
        : CURRENCY_INFLATION_BENCHMARKS[currency] ?? mdlInflationPct);

    totalPrincipalMDL += principalMDL;
    weightedInflationSum += principalMDL * ratePct;
  }

  if (totalPrincipalMDL <= 0) return mdlInflationPct;
  return round2(weightedInflationSum / totalPrincipalMDL);
}

/**
 * Finds the InflationAssumption valid for the given monthKey:
 * validFromMonth <= monthKey <= validToMonth (or validToMonth is null).
 * Falls back to the earliest assumption if monthKey precedes all records.
 */
export function findApplicableInflation(
  assumptions: InflationAssumptionDTO[],
  monthKey: string,
): InflationAssumptionDTO {
  if (assumptions.length === 0) {
    return {
      id: 'default',
      valuePct: DEFAULT_EXPECTED_INFLATION_PCT,
      validFromMonth: '2000-01',
      validToMonth: null,
      source: 'Default NBM Forecast 2026',
      createdAt: new Date(0).toISOString(),
    };
  }

  const sorted = [...assumptions].sort((a, b) =>
    a.validFromMonth.localeCompare(b.validFromMonth),
  );

  const matches = sorted.filter(
    (a) =>
      a.validFromMonth <= monthKey &&
      (a.validToMonth === null || monthKey <= a.validToMonth),
  );

  if (matches.length > 0) {
    return matches[matches.length - 1];
  }

  return sorted[0];
}

/**
 * Computes inflation-adjusted Target Principal for targetMonth from baselineMonth
 * using the assumption history for each intermediate month.
 */
export function computeTargetPrincipal(
  baselineMonth: string | null,
  baselinePrincipalMDL: number | null,
  targetMonth: string,
  assumptions: InflationAssumptionDTO[],
  spendingOverridesByMonth?: Map<string, number>,
  fixedInflationPct?: number,
): number | null {
  if (!baselineMonth || baselinePrincipalMDL === null) {
    return null;
  }

  if (targetMonth <= baselineMonth) {
    return round2(baselinePrincipalMDL);
  }

  let target = baselinePrincipalMDL;
  let cursor = getNextMonthKey(baselineMonth);

  while (cursor <= targetMonth) {
    let rate: number;
    if (fixedInflationPct !== undefined) {
      rate = fixedInflationPct;
    } else {
      const override = spendingOverridesByMonth?.get(cursor);
      rate =
        override !== undefined
          ? override
          : findApplicableInflation(assumptions, cursor).valuePct;
    }
    target *= Math.pow(1 + rate / 100, 1 / 12);
    cursor = getNextMonthKey(cursor);
  }

  return round2(target);
}

/**
 * Computes all 14 Real Capital metrics for a single month using only its frozen
 * snapshot, spending record, and versioned inflation assumption (or an explicit
 * planning `forceInflationPct` when viewing in Planning lens).
 */
export function computeMonthMetrics(params: {
  month: string;
  snapshot: MonthlyPortfolioSnapshotDTO;
  spending: MonthlySpendingDTO | null;
  assumption: InflationAssumptionDTO;
  targetPrincipalMDL: number | null;
  forceInflationPct?: number;
  nominalPrincipalMDL?: number;
}): RealCapitalMonthMetrics {
  const {
    month,
    snapshot,
    spending,
    assumption,
    targetPrincipalMDL,
    forceInflationPct,
    nominalPrincipalMDL,
  } = params;

  const totalPrincipalMDL = snapshot.totalPrincipalMDL;
  const effectiveNominalPrincipalMDL =
    nominalPrincipalMDL !== undefined
      ? Math.min(totalPrincipalMDL, Math.max(0, nominalPrincipalMDL))
      : totalPrincipalMDL;
  const autoMonthlyIncomeMDL = snapshot.autoMonthlyIncomeMDL;
  const extraIncomeMDL = snapshot.extraIncomeMDL;
  const totalMonthlyIncomeMDL = round2(autoMonthlyIncomeMDL + extraIncomeMDL);

  const nominalYieldAnnual =
    totalPrincipalMDL > 0
      ? (totalMonthlyIncomeMDL * 12) / totalPrincipalMDL
      : 0;
  const nominalYieldAnnualPct = nominalYieldAnnual * 100;

  const effectiveInflationPct =
    forceInflationPct !== undefined
      ? forceInflationPct
      : spending?.inflationOverridePct !== null &&
          spending?.inflationOverridePct !== undefined
        ? spending.inflationOverridePct
        : assumption.valuePct;

  const requiredReinvestmentMonthlyMDL =
    (effectiveNominalPrincipalMDL * effectiveInflationPct) / 100 / 12;

  const sustainableSpendingMonthlyMDL =
    totalMonthlyIncomeMDL - requiredReinvestmentMonthlyMDL;
  const sustainableSpendingAutoOnlyMDL =
    autoMonthlyIncomeMDL - requiredReinvestmentMonthlyMDL;
  const isSustainableNegative = sustainableSpendingMonthlyMDL <= 0;

  const spentTotalMDL = spending ? spending.spentTotalMDL : null;

  const realBalanceMonthlyMDL =
    spentTotalMDL !== null
      ? sustainableSpendingMonthlyMDL - spentTotalMDL
      : null;

  const realBalanceWithoutExtraMDL =
    spentTotalMDL !== null
      ? sustainableSpendingAutoOnlyMDL - spentTotalMDL
      : null;

  const coveragePct =
    spentTotalMDL === null
      ? null
      : isSustainableNegative
        ? null
        : (spentTotalMDL / sustainableSpendingMonthlyMDL) * 100;

  const realWithdrawalRateAnnualPct =
    spentTotalMDL !== null && totalPrincipalMDL > 0
      ? ((spentTotalMDL * 12) / totalPrincipalMDL) * 100
      : null;

  const effectivePortfolioInflationDecimal =
    totalPrincipalMDL > 0
      ? (effectiveNominalPrincipalMDL / totalPrincipalMDL) *
        (effectiveInflationPct / 100)
      : effectiveInflationPct / 100;

  const realReturnAnnualPct =
    ((1 + nominalYieldAnnual) / (1 + effectivePortfolioInflationDecimal) - 1) *
    100;

  const cashCoverage =
    spentTotalMDL !== null && spentTotalMDL > 0
      ? snapshot.cashIncomeMDL / spentTotalMDL
      : null;

  const cashCoversSpending =
    spentTotalMDL !== null ? snapshot.cashIncomeMDL >= spentTotalMDL : null;

  const realPrincipalGapMDL =
    targetPrincipalMDL !== null ? totalPrincipalMDL - targetPrincipalMDL : null;

  const erosionRateAnnual =
    spentTotalMDL !== null && totalPrincipalMDL > 0
      ? ((spentTotalMDL - sustainableSpendingMonthlyMDL) * 12) /
        totalPrincipalMDL
      : null;

  const autoErosionRateAnnual =
    spentTotalMDL !== null && totalPrincipalMDL > 0
      ? ((spentTotalMDL - sustainableSpendingAutoOnlyMDL) * 12) /
        totalPrincipalMDL
      : null;

  const status: MonthStatus = !spending
    ? 'Waiting'
    : spending.inflationConfirmed
      ? 'Final'
      : 'Preliminary';

  return {
    month,
    monthLabel: formatMonthLabel(month),
    monthShortLabel: formatMonthShortLabel(month),
    status,
    snapshot,
    spending,
    assumption,
    totalPrincipalMDL,
    autoMonthlyIncomeMDL,
    extraIncomeMDL,
    totalMonthlyIncomeMDL,
    nominalYieldAnnualPct,
    nominalPrincipalMDL: effectiveNominalPrincipalMDL,
    requiredReinvestmentMonthlyMDL,
    requiredReinvestmentPctAnnual: effectiveInflationPct,
    sustainableSpendingMonthlyMDL,
    sustainableSpendingAutoOnlyMDL,
    isSustainableNegative,
    spentTotalMDL,
    realBalanceMonthlyMDL,
    realBalanceWithoutExtraMDL,
    coveragePct,
    realWithdrawalRateAnnualPct,
    realReturnAnnualPct,
    cashCoverage,
    cashCoversSpending,
    targetPrincipalMDL,
    realPrincipalGapMDL,
    erosionRateAnnual,
    autoErosionRateAnnual,
  };
}

function averageOrNull(values: Array<number | null>): number | null {
  const valid = values.filter(
    (v): v is number => v !== null && Number.isFinite(v),
  );
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function computeWindowAggregateCoverage(slice: RealCapitalMonthMetrics[]): {
  pct: number | null;
  isNoSustainable: boolean;
} {
  if (slice.length === 0) {
    return { pct: null, isNoSustainable: false };
  }
  const sumSpent = slice.reduce((sum, m) => sum + (m.spentTotalMDL ?? 0), 0);
  const sumSustainable = slice.reduce(
    (sum, m) => sum + m.sustainableSpendingMonthlyMDL,
    0,
  );
  if (sumSustainable <= 0) {
    return { pct: null, isNoSustainable: true };
  }
  return {
    pct: (sumSpent / sumSustainable) * 100,
    isNoSustainable: false,
  };
}

/**
 * Computes 3M / 6M / 12M averages across months that have recorded spending
 * (input `metricsSortedDesc` ordered newest first).
 * Coverage uses aggregate Sum(Spent) / Sum(Sustainable) * 100% per window so
 * months with negative sustainable spending are never omitted.
 */
export function computeAverages(
  metricsSortedDesc: RealCapitalMonthMetrics[],
): RealCapitalAverages {
  const recorded = metricsSortedDesc.filter((m) => m.spending !== null);

  const slice3 = recorded.slice(0, 3);
  const slice6 = recorded.slice(0, 6);
  const slice12 = recorded.slice(0, 12);

  const cov3 = computeWindowAggregateCoverage(slice3);
  const cov6 = computeWindowAggregateCoverage(slice6);
  const cov12 = computeWindowAggregateCoverage(slice12);

  return {
    avgSpent3M: averageOrNull(slice3.map((m) => m.spentTotalMDL)),
    avgSpent6M: averageOrNull(slice6.map((m) => m.spentTotalMDL)),
    avgSpent12M: averageOrNull(slice12.map((m) => m.spentTotalMDL)),
    avgRealBalance3M: averageOrNull(slice3.map((m) => m.realBalanceMonthlyMDL)),
    avgRealBalance6M: averageOrNull(slice6.map((m) => m.realBalanceMonthlyMDL)),
    avgRealBalance12M: averageOrNull(
      slice12.map((m) => m.realBalanceMonthlyMDL),
    ),
    avgCoverage3M: cov3.pct,
    avgCoverage6M: cov6.pct,
    avgCoverage12M: cov12.pct,
    avgCoverage3MNoSustainable: cov3.isNoSustainable,
    avgCoverage6MNoSustainable: cov6.isNoSustainable,
    avgCoverage12MNoSustainable: cov12.isNoSustainable,
  };
}

/**
 * Projects Real Principal in 5, 10, 20, and 30 years using ONLY auto income
 * and constant real lifestyle spending (annuity-style recurrence):
 *   P_{t+1} = max(0, P_t * (1 + r_real) - W_real)
 * where r_real uses the exact Fisher equation on average auto nominal yield
 * vs Expected Planning Inflation, and W_real is annualized average spending
 * held fixed in real purchasing power.
 */
export function computeProjections(
  currentPrincipalMDL: number,
  planningMetricsSortedDesc: RealCapitalMonthMetrics[],
  windowMonths: 3 | 12 = 12,
  expectedInflationPct: number = DEFAULT_EXPECTED_INFLATION_PCT,
): RealCapitalProjection {
  const recorded = planningMetricsSortedDesc
    .filter((m) => m.spending !== null && m.autoErosionRateAnnual !== null)
    .slice(0, windowMonths);

  if (recorded.length === 0 || currentPrincipalMDL <= 0) {
    return {
      hasData: false,
      windowMonths,
      monthsUsedCount: 0,
      expectedInflationPct,
      avgAutoErosionRateAnnual: null,
      isPreservedOrGrowing: false,
      projected5YearsMDL: null,
      projected10YearsMDL: null,
      projected20YearsMDL: null,
      projected30YearsMDL: null,
      remainingPctAfter30Years: null,
      yearsUntilDepletion: null,
    };
  }

  const avgAutoNominalYieldAnnual =
    recorded.reduce(
      (sum, m) =>
        sum +
        (m.totalPrincipalMDL > 0
          ? (m.autoMonthlyIncomeMDL * 12) / m.totalPrincipalMDL
          : 0),
      0,
    ) / recorded.length;

  const avgAnnualRealSpendingMDL =
    (recorded.reduce((sum, m) => sum + (m.spentTotalMDL ?? 0), 0) /
      recorded.length) *
    12;

  const avgNominalShare =
    recorded.reduce(
      (sum, m) =>
        sum +
        (m.totalPrincipalMDL > 0
          ? m.nominalPrincipalMDL / m.totalPrincipalMDL
          : 1),
      0,
    ) / recorded.length;

  const inflationDecimal = (expectedInflationPct / 100) * avgNominalShare;
  const realAutoReturnAnnual =
    (1 + avgAutoNominalYieldAnnual) / (1 + inflationDecimal) - 1;

  const initialWithdrawalRateAnnual =
    avgAnnualRealSpendingMDL / currentPrincipalMDL;
  const avgAutoErosionRateAnnual =
    initialWithdrawalRateAnnual - realAutoReturnAnnual;

  const isPreservedOrGrowing = avgAutoErosionRateAnnual <= 0;

  let principal = currentPrincipalMDL;
  let projected5YearsMDL = currentPrincipalMDL;
  let projected10YearsMDL = currentPrincipalMDL;
  let projected20YearsMDL = currentPrincipalMDL;
  let projected30YearsMDL = currentPrincipalMDL;
  let yearsUntilDepletion: number | null = null;

  for (let year = 1; year <= 30; year++) {
    principal = Math.max(
      0,
      principal * (1 + realAutoReturnAnnual) - avgAnnualRealSpendingMDL,
    );
    if (principal === 0 && yearsUntilDepletion === null) {
      yearsUntilDepletion = year;
    }
    if (year === 5) projected5YearsMDL = principal;
    if (year === 10) projected10YearsMDL = principal;
    if (year === 20) projected20YearsMDL = principal;
    if (year === 30) projected30YearsMDL = principal;
  }

  const remainingPctAfter30Years =
    (projected30YearsMDL / currentPrincipalMDL) * 100;

  return {
    hasData: true,
    windowMonths,
    monthsUsedCount: recorded.length,
    expectedInflationPct,
    avgAutoErosionRateAnnual,
    isPreservedOrGrowing,
    projected5YearsMDL,
    projected10YearsMDL,
    projected20YearsMDL,
    projected30YearsMDL,
    remainingPctAfter30Years,
    yearsUntilDepletion,
  };
}

import { prisma } from '@/lib/prisma';
import { getLatestRates } from '@/utils/exchange-rate-service';
import { fetchBnmBaseRate } from '@/utils/bnm-scraper';
import {
  computeAverages,
  computeCurrencyMatchedInflationPct,
  computeMonthMetrics,
  computeNominalPrincipalMDL,
  computePortfolioSnapshotValues,
  computeProjections,
  computeTargetPrincipal,
  DEFAULT_EXPECTED_INFLATION_PCT,
  findApplicableInflation,
  getMonthKeyFromDate,
  getPreviousMonthKey,
  InflationAssumptionDTO,
  MonthlyPortfolioSnapshotDTO,
  MonthlySpendingDTO,
  RealCapitalAverages,
  RealCapitalMonthMetrics,
  RealCapitalProjection,
  RealCapitalSettingsDTO,
} from '@/utils/real-capital-calculations';

export interface AutoIncomePreview {
  month: string;
  totalPrincipalMDL: number;
  autoMonthlyIncomeMDL: number;
  cashIncomeMDL: number;
  accruedIncomeMDL: number;
  applicableInflationPct: number;
  existingSnapshot: MonthlyPortfolioSnapshotDTO | null;
}

export interface RealCapitalDashboardData {
  currentMonth: string;
  previousMonth: string;
  dayOfMonthUTC: number;
  showFirstWeekBanner: boolean;
  settings: RealCapitalSettingsDTO;
  currentAssumption: InflationAssumptionDTO;
  assumptions: InflationAssumptionDTO[];
  monthsMetrics: RealCapitalMonthMetrics[];
  planningMonthsMetrics: RealCapitalMonthMetrics[];
  activeSummaryMonth: RealCapitalMonthMetrics | null;
  activePlanningSummaryMonth: RealCapitalMonthMetrics | null;
  averages: RealCapitalAverages;
  planningAverages: RealCapitalAverages;
  projection12M: RealCapitalProjection;
  projection3M: RealCapitalProjection;
  previewsByMonth: Record<string, AutoIncomePreview>;
}

function serializeSpending(row: {
  id: string;
  month: string;
  spentTotalMDL: number;
  spentEssentialMDL: number;
  spentDiscretionaryMDL: number;
  note: string | null;
  inflationConfirmed: boolean;
  inflationOverridePct: number | null;
  createdAt: Date;
  updatedAt: Date;
}): MonthlySpendingDTO {
  return {
    id: row.id,
    month: row.month,
    spentTotalMDL: row.spentTotalMDL,
    spentEssentialMDL: row.spentEssentialMDL,
    spentDiscretionaryMDL: row.spentDiscretionaryMDL,
    note: row.note,
    inflationConfirmed: row.inflationConfirmed,
    inflationOverridePct: row.inflationOverridePct,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeAssumption(row: {
  id: string;
  valuePct: number;
  validFromMonth: string;
  validToMonth: string | null;
  source: string;
  createdAt: Date;
}): InflationAssumptionDTO {
  return {
    id: row.id,
    valuePct: row.valuePct,
    validFromMonth: row.validFromMonth,
    validToMonth: row.validToMonth,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeSnapshot(row: {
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
  createdAt: Date;
}): MonthlyPortfolioSnapshotDTO {
  return {
    id: row.id,
    month: row.month,
    totalPrincipalMDL: row.totalPrincipalMDL,
    autoMonthlyIncomeMDL: row.autoMonthlyIncomeMDL,
    extraIncomeMDL: row.extraIncomeMDL,
    extraIncomeNote: row.extraIncomeNote,
    cashIncomeMDL: row.cashIncomeMDL,
    accruedIncomeMDL: row.accruedIncomeMDL,
    govBondsYieldPct: row.govBondsYieldPct,
    depositsYieldPct: row.depositsYieldPct,
    bnmBaseRatePct: row.bnmBaseRatePct,
    isManualOverride: row.isManualOverride,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getLatestBnmBaseRate(): Promise<number | null> {
  const latestIndicator = await prisma.marketIndicator.findFirst({
    where: { name: 'BASE_RATE' },
    orderBy: { date: 'desc' },
  });
  if (latestIndicator) return latestIndicator.value;

  const latestBnm = await prisma.bnmBaseRate.findFirst({
    orderBy: { createdAt: 'desc' },
  });
  if (latestBnm) return latestBnm.rate;

  return await fetchBnmBaseRate();
}

export async function ensureUserDefaults(userId: string, currentMonth: string) {
  let settings = await prisma.realCapitalSettings.findUnique({
    where: { userId },
  });

  if (!settings) {
    settings = await prisma.realCapitalSettings.create({
      data: {
        userId,
        expectedInflationAnnual: DEFAULT_EXPECTED_INFLATION_PCT,
        baselineMonth: null,
        baselinePrincipalMDL: null,
      },
    });
  }

  let assumptions = await prisma.inflationAssumption.findMany({
    where: { userId },
    orderBy: { validFromMonth: 'asc' },
  });

  if (assumptions.length === 0) {
    const initial = await prisma.inflationAssumption.create({
      data: {
        userId,
        valuePct: settings.expectedInflationAnnual,
        validFromMonth: currentMonth,
        validToMonth: null,
        source: 'NBM Inflation Report Forecast 2026 (7.3%)',
      },
    });
    assumptions = [initial];
  }

  return { settings, assumptions };
}

export async function computeRealCapitalDashboardData(
  clerkUserId: string,
): Promise<RealCapitalDashboardData> {
  const now = new Date();
  const currentMonth = getMonthKeyFromDate(now);
  const previousMonth = getPreviousMonthKey(currentMonth);
  const dayOfMonthUTC = now.getUTCDate();

  const { settings, assumptions: rawAssumptions } = await ensureUserDefaults(
    clerkUserId,
    currentMonth,
  );

  const [investments, exchangeRates, rawSpendings, rawSnapshots, bnmBaseRate] =
    await Promise.all([
      prisma.investment.findMany({
        where: { userId: clerkUserId },
      }),
      getLatestRates(),
      prisma.monthlySpending.findMany({
        where: { userId: clerkUserId },
        orderBy: { month: 'desc' },
      }),
      prisma.monthlyPortfolioSnapshot.findMany({
        where: { userId: clerkUserId },
        orderBy: { month: 'desc' },
      }),
      getLatestBnmBaseRate(),
    ]);

  const hasAnyTrackedHistory =
    rawSpendings.length > 0 || rawSnapshots.length > 0;
  const hasPreviousMonthSnapshot = rawSnapshots.some(
    (s) => s.month === previousMonth,
  );

  if (hasAnyTrackedHistory && !hasPreviousMonthSnapshot && investments.length > 0) {
    const prevValues = computePortfolioSnapshotValues(
      investments,
      exchangeRates,
      previousMonth,
    );
    const createdPrevSnapshot = await prisma.monthlyPortfolioSnapshot.create({
      data: {
        userId: clerkUserId,
        month: previousMonth,
        totalPrincipalMDL: prevValues.totalPrincipalMDL,
        autoMonthlyIncomeMDL: prevValues.autoMonthlyIncomeMDL,
        extraIncomeMDL: 0,
        extraIncomeNote: null,
        cashIncomeMDL: prevValues.cashIncomeMDL,
        accruedIncomeMDL: prevValues.accruedIncomeMDL,
        govBondsYieldPct: prevValues.govBondsYieldPct,
        depositsYieldPct: prevValues.depositsYieldPct,
        bnmBaseRatePct: bnmBaseRate,
        isManualOverride: false,
      },
    });
    rawSnapshots.unshift(createdPrevSnapshot);
  }

  const assumptions = rawAssumptions.map(serializeAssumption);
  const spendings = rawSpendings.map(serializeSpending);
  const snapshots = rawSnapshots.map(serializeSnapshot);

  const spendingByMonth = new Map(spendings.map((s) => [s.month, s]));
  const snapshotByMonth = new Map(snapshots.map((s) => [s.month, s]));
  const spendingOverridesByMonth = new Map<string, number>();
  for (const s of spendings) {
    if (s.inflationOverridePct !== null && s.inflationOverridePct !== undefined) {
      spendingOverridesByMonth.set(s.month, s.inflationOverridePct);
    }
  }

  const allMonthKeys = Array.from(
    new Set([
      ...snapshots.map((s) => s.month),
      ...spendings.map((s) => s.month),
    ]),
  ).sort((a, b) => b.localeCompare(a));

  const currentAssumption =
    assumptions.find((a) => a.validToMonth === null) ??
    assumptions[assumptions.length - 1];

  const blendedPlanningInflationPct = computeCurrencyMatchedInflationPct(
    investments,
    exchangeRates,
    currentMonth,
    currentAssumption.valuePct,
  );

  const monthsMetrics: RealCapitalMonthMetrics[] = [];
  const planningMonthsMetrics: RealCapitalMonthMetrics[] = [];

  for (const monthKey of allMonthKeys) {
    const snapshot = snapshotByMonth.get(monthKey);
    if (!snapshot) continue;

    const spending = spendingByMonth.get(monthKey) ?? null;
    const assumption = findApplicableInflation(assumptions, monthKey);
    const monthMdlInflationPct =
      spending?.inflationOverridePct !== null &&
      spending?.inflationOverridePct !== undefined
        ? spending.inflationOverridePct
        : assumption.valuePct;
    const monthBlendedInflationPct = computeCurrencyMatchedInflationPct(
      investments,
      exchangeRates,
      monthKey,
      monthMdlInflationPct,
    );
    const monthNominalPrincipalMDL =
      investments.length > 0
        ? computeNominalPrincipalMDL(investments, exchangeRates, monthKey)
        : undefined;

    const targetPrincipalMDL = computeTargetPrincipal(
      settings.baselineMonth,
      settings.baselinePrincipalMDL,
      monthKey,
      assumptions,
      spendingOverridesByMonth,
    );
    const planningTargetPrincipalMDL = computeTargetPrincipal(
      settings.baselineMonth,
      settings.baselinePrincipalMDL,
      monthKey,
      assumptions,
      undefined,
      blendedPlanningInflationPct,
    );

    monthsMetrics.push(
      computeMonthMetrics({
        month: monthKey,
        snapshot,
        spending,
        assumption,
        targetPrincipalMDL,
        forceInflationPct: monthBlendedInflationPct,
        nominalPrincipalMDL: monthNominalPrincipalMDL,
      }),
    );

    planningMonthsMetrics.push(
      computeMonthMetrics({
        month: monthKey,
        snapshot,
        spending,
        assumption: currentAssumption,
        targetPrincipalMDL: planningTargetPrincipalMDL,
        forceInflationPct: blendedPlanningInflationPct,
        nominalPrincipalMDL: monthNominalPrincipalMDL,
      }),
    );
  }

  const averages = computeAverages(monthsMetrics);
  const planningAverages = computeAverages(planningMonthsMetrics);

  const activeSummaryMonth =
    monthsMetrics.find((m) => m.spending !== null) ?? monthsMetrics[0] ?? null;
  const activePlanningSummaryMonth =
    planningMonthsMetrics.find((m) => m.spending !== null) ??
    planningMonthsMetrics[0] ??
    null;

  const latestPrincipalForProjection =
    activeSummaryMonth?.totalPrincipalMDL ??
    computePortfolioSnapshotValues(investments, exchangeRates, currentMonth)
      .totalPrincipalMDL;

  const projection12M = computeProjections(
    latestPrincipalForProjection,
    planningMonthsMetrics,
    12,
    blendedPlanningInflationPct,
  );
  const projection3M = computeProjections(
    latestPrincipalForProjection,
    planningMonthsMetrics,
    3,
    blendedPlanningInflationPct,
  );

  const previewsByMonth: Record<string, AutoIncomePreview> = {};
  let cursor = currentMonth;
  for (let i = 0; i < 18; i++) {
    const existing = snapshotByMonth.get(cursor) ?? null;
    const assumptionForMonth = findApplicableInflation(assumptions, cursor);
    if (existing) {
      previewsByMonth[cursor] = {
        month: cursor,
        totalPrincipalMDL: existing.totalPrincipalMDL,
        autoMonthlyIncomeMDL: existing.autoMonthlyIncomeMDL,
        cashIncomeMDL: existing.cashIncomeMDL,
        accruedIncomeMDL: existing.accruedIncomeMDL,
        applicableInflationPct: assumptionForMonth.valuePct,
        existingSnapshot: existing,
      };
    } else {
      const liveValues = computePortfolioSnapshotValues(
        investments,
        exchangeRates,
        cursor,
      );
      previewsByMonth[cursor] = {
        month: cursor,
        totalPrincipalMDL: liveValues.totalPrincipalMDL,
        autoMonthlyIncomeMDL: liveValues.autoMonthlyIncomeMDL,
        cashIncomeMDL: liveValues.cashIncomeMDL,
        accruedIncomeMDL: liveValues.accruedIncomeMDL,
        applicableInflationPct: assumptionForMonth.valuePct,
        existingSnapshot: null,
      };
    }
    cursor = getPreviousMonthKey(cursor);
  }

  const showFirstWeekBanner =
    dayOfMonthUTC >= 1 &&
    dayOfMonthUTC <= 7 &&
    !spendingByMonth.has(previousMonth);

  return {
    currentMonth,
    previousMonth,
    dayOfMonthUTC,
    showFirstWeekBanner,
    settings: {
      expectedInflationAnnual: settings.expectedInflationAnnual,
      baselineMonth: settings.baselineMonth,
      baselinePrincipalMDL: settings.baselinePrincipalMDL,
    },
    currentAssumption,
    assumptions,
    monthsMetrics,
    planningMonthsMetrics,
    activeSummaryMonth,
    activePlanningSummaryMonth,
    averages,
    planningAverages,
    projection12M,
    projection3M,
    previewsByMonth,
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportContextFromDashboard } from '@/lib/real-capital-report/context-pure';
import { realCapitalReportSchema } from '@/lib/real-capital-report/schema';
import type { RealCapitalDashboardData } from '@/lib/real-capital/dashboard-data';
import {
  computeAverages,
  computeMonthMetrics,
  type InflationAssumptionDTO,
  type MonthlyPortfolioSnapshotDTO,
  type MonthlySpendingDTO,
  type RealCapitalProjection,
} from '@/utils/real-capital-calculations';

const assumption: InflationAssumptionDTO = {
  id: 'inf-1',
  valuePct: 7.3,
  validFromMonth: '2026-01',
  validToMonth: null,
  source: 'NBM 7.3%',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function makeSnap(month: string, extraIncomeMDL = 0): MonthlyPortfolioSnapshotDTO {
  return {
    id: `snap-${month}`,
    month,
    totalPrincipalMDL: 6_000_000,
    autoMonthlyIncomeMDL: 50_000,
    extraIncomeMDL,
    extraIncomeNote: extraIncomeMDL > 0 ? 'Bonus' : null,
    cashIncomeMDL: 22_000,
    accruedIncomeMDL: 28_000,
    govBondsYieldPct: 9.5,
    depositsYieldPct: 7.0,
    bnmBaseRatePct: 6.5,
    isManualOverride: extraIncomeMDL > 0,
    createdAt: `${month}-28T00:00:00.000Z`,
  };
}

function makeSpend(
  month: string,
  spentTotalMDL: number,
  confirmed = true,
): MonthlySpendingDTO {
  return {
    id: `spend-${month}`,
    month,
    spentTotalMDL,
    spentEssentialMDL: Math.round(spentTotalMDL * 0.7),
    spentDiscretionaryMDL: Math.round(spentTotalMDL * 0.3),
    note: null,
    inflationConfirmed: confirmed,
    inflationOverridePct: null,
    createdAt: `${month}-28T00:00:00.000Z`,
    updatedAt: `${month}-28T00:00:00.000Z`,
  };
}

const emptyProjection: RealCapitalProjection = {
  hasData: true,
  windowMonths: 3,
  monthsUsedCount: 3,
  expectedInflationPct: 7.3,
  avgAutoErosionRateAnnual: 0.01,
  isPreservedOrGrowing: false,
  projected5YearsMDL: 5_700_000,
  projected10YearsMDL: 5_400_000,
  projected20YearsMDL: 4_900_000,
  projected30YearsMDL: 4_400_000,
  remainingPctAfter30Years: 73.3,
};

function makeDashboardFixture(): RealCapitalDashboardData {
  // Required reinvestment at 7.3% on 6,000,000 = 36,500 MDL/mo
  // Sustainable = 50,000 - 36,500 = 13,500 MDL/mo
  const mDec = computeMonthMetrics({
    month: '2026-12',
    snapshot: makeSnap('2026-12'),
    spending: makeSpend('2026-12', 20_000, true), // realBalance = -6,500 (deficit)
    assumption,
    targetPrincipalMDL: 6_100_000,
  });
  const mNov = computeMonthMetrics({
    month: '2026-11',
    snapshot: makeSnap('2026-11'),
    spending: makeSpend('2026-11', 15_500, true), // realBalance = -2,000 (deficit)
    assumption,
    targetPrincipalMDL: 6_060_000,
  });
  const mOct = computeMonthMetrics({
    month: '2026-10',
    snapshot: makeSnap('2026-10'),
    spending: makeSpend('2026-10', 10_000, false), // realBalance = +3,500 (surplus, Preliminary)
    assumption,
    targetPrincipalMDL: 6_020_000,
  });

  const monthsMetrics = [mDec, mNov, mOct];
  const averages = computeAverages(monthsMetrics);

  return {
    currentMonth: '2026-12',
    previousMonth: '2026-11',
    dayOfMonthUTC: 16,
    showFirstWeekBanner: false,
    settings: {
      expectedInflationAnnual: 7.3,
      baselineMonth: '2026-09',
      baselinePrincipalMDL: 5_980_000,
    },
    currentAssumption: assumption,
    assumptions: [assumption],
    monthsMetrics,
    planningMonthsMetrics: monthsMetrics,
    activeSummaryMonth: mDec,
    activePlanningSummaryMonth: mDec,
    averages,
    planningAverages: averages,
    projection12M: emptyProjection,
    projection3M: emptyProjection,
    previewsByMonth: {},
  };
}

test('buildReportContextFromDashboard computes MoM deltas and consecutive deficit streaks accurately', () => {
  const fixture = makeDashboardFixture();
  const ctx = buildReportContextFromDashboard(fixture, {
    month: '2026-12',
    lens: 'planning',
  });

  assert.equal(ctx.selectedMonth.month, '2026-12');
  assert.equal(ctx.selectedMonth.status, 'Final');
  assert.equal(ctx.selectedMonth.realBalanceMonthlyMDL, -6500);
  assert.equal(ctx.trendSignals.consecutiveDeficitMonthsFromSelected, 2);
  assert.equal(ctx.trendSignals.consecutiveSurplusMonthsFromSelected, 0);
  assert.equal(ctx.trendSignals.deficitMonthsLast6M, 2);
  assert.equal(ctx.trendSignals.surplusMonthsLast6M, 1);
  assert.equal(ctx.trendSignals.finalizedMonthsCount, 2);
  assert.equal(ctx.trendSignals.preliminaryMonthsCount, 1);

  assert.ok(ctx.previousMonthDelta);
  assert.equal(ctx.previousMonthDelta.comparedToMonth, '2026-11');
  assert.equal(ctx.previousMonthDelta.spentDeltaMDL, 4500);
  assert.equal(ctx.previousMonthDelta.realBalanceDeltaMDL, -4500);
  assert.ok(
    ctx.trendSignals.selectedMonthSpendingRatioTo3MAvg !== null &&
      ctx.trendSignals.selectedMonthSpendingRatioTo3MAvg > 1.2,
  );
});

test('buildReportContextFromDashboard slices history from requested historical month', () => {
  const fixture = makeDashboardFixture();
  const ctx = buildReportContextFromDashboard(fixture, {
    month: '2026-10',
    lens: 'historical',
  });

  assert.equal(ctx.selectedMonth.month, '2026-10');
  assert.equal(ctx.selectedMonth.status, 'Preliminary');
  assert.equal(ctx.selectedMonth.realBalanceMonthlyMDL, 3500);
  assert.equal(ctx.previousMonthDelta, null);
  assert.equal(ctx.historySeries.length, 1);
});

test('realCapitalReportSchema validates structured AI report output and rejects invalid status', () => {
  const validReport = {
    healthStatus: 'caution',
    headline: 'Real purchasing power dipped slightly in December 2026.',
    executiveSummary:
      'Your portfolio earned 50,000 MDL in December, and 36,500 MDL was needed to offset 7.3% inflation. That left 13,500 MDL of sustainable spending, while actual spending was 20,000 MDL.',
    metricBreakdowns: [
      {
        metricKey: 'real_balance',
        title: 'Real Balance',
        formattedValue: '-6,500 MDL',
        plainMeaning: 'Spending exceeded your inflation-safe budget by 6,500 MDL.',
        status: 'critical',
      },
      {
        metricKey: 'sustainable_spending',
        title: 'Sustainable Spending',
        formattedValue: '13,500 MDL',
        plainMeaning: 'Monthly spending ceiling that keeps real capital intact.',
        status: 'good',
      },
      {
        metricKey: 'target_principal',
        title: 'Target Principal vs Actual',
        formattedValue: '6,000,000 vs 6,100,000 MDL',
        plainMeaning: 'Portfolio trails the inflation-adjusted target by 100,000 MDL.',
        status: 'warning',
      },
      {
        metricKey: 'cash_coverage',
        title: 'Cash Coverage',
        formattedValue: '1.10x',
        plainMeaning: 'Liquid cash income covered 110% of monthly spending.',
        status: 'good',
      },
    ],
    historicalTrendsAndRisks: [
      {
        title: 'Two consecutive deficit months',
        severity: 'warning',
        isRecurringTrend: true,
        explanation:
          'November (-2,000 MDL) and December (-6,500 MDL) both recorded negative real balance.',
      },
    ],
    actionableRecommendations: [
      {
        priority: 'high',
        action: 'Trim discretionary spending by 6,500 MDL/month toward 13,500 MDL total.',
        expectedImpact: 'Restores Real Balance to break-even (0 MDL) and stops erosion.',
      },
      {
        priority: 'medium',
        action: 'Review maturing deposits for higher-yield reinvestment.',
        expectedImpact: 'Raises monthly sustainable spending buffer.',
      },
    ],
    dataQualityNotes: ['History currently spans 3 recorded months.'],
  };

  assert.equal(realCapitalReportSchema.safeParse(validReport).success, true);

  const invalidReport = {
    ...validReport,
    healthStatus: 'unknown_status',
  };
  assert.equal(realCapitalReportSchema.safeParse(invalidReport).success, false);
});

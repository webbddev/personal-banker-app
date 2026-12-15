import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAverages,
  computeCurrencyMatchedInflationPct,
  computeMonthMetrics,
  computeNominalPrincipalMDL,
  computePortfolioSnapshotValues,
  computeProjections,
  computeTargetPrincipal,
  findApplicableInflation,
  InflationAssumptionDTO,
  MonthlyPortfolioSnapshotDTO,
  MonthlySpendingDTO,
} from '../real-capital-calculations';
import type { FinancialInstrument } from '@/types/investment-schema';

function makeSnapshot(
  month: string,
  overrides: Partial<MonthlyPortfolioSnapshotDTO> = {},
): MonthlyPortfolioSnapshotDTO {
  return {
    id: `snap-${month}`,
    month,
    totalPrincipalMDL: 7_137_437,
    autoMonthlyIncomeMDL: 57_427.05,
    extraIncomeMDL: 0,
    extraIncomeNote: null,
    cashIncomeMDL: 25_979,
    accruedIncomeMDL: 31_448.05,
    govBondsYieldPct: 9.9,
    depositsYieldPct: 6.76,
    bnmBaseRatePct: 9.0,
    isManualOverride: false,
    createdAt: '2026-12-31T23:59:59.000Z',
    ...overrides,
  };
}

function makeSpending(
  month: string,
  spentTotalMDL: number,
  inflationConfirmed = true,
  inflationOverridePct: number | null = null,
): MonthlySpendingDTO {
  return {
    id: `spend-${month}`,
    month,
    spentTotalMDL,
    spentEssentialMDL: 0,
    spentDiscretionaryMDL: 0,
    note: null,
    inflationConfirmed,
    inflationOverridePct,
    createdAt: '2027-01-03T10:00:00.000Z',
    updatedAt: '2027-01-03T10:00:00.000Z',
  };
}

function makeAssumption(
  valuePct: number,
  validFromMonth: string,
  validToMonth: string | null = null,
): InflationAssumptionDTO {
  return {
    id: `inf-${validFromMonth}`,
    valuePct,
    validFromMonth,
    validToMonth,
    source: 'Test',
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

test('December 2026 authoritative test cases with 7.30% inflation', () => {
  const snapshot = makeSnapshot('2026-12');
  const assumption = makeAssumption(7.3, '2026-12', null);

  // Spent = 20,000
  const m20k = computeMonthMetrics({
    month: '2026-12',
    snapshot,
    spending: makeSpending('2026-12', 20_000),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });

  assert.equal(Math.round(m20k.requiredReinvestmentMonthlyMDL), 43_419);
  assert.equal(Math.round(m20k.sustainableSpendingMonthlyMDL), 14_008);
  assert.equal(Math.round(m20k.realBalanceMonthlyMDL!), -5_992);
  assert.equal(Math.round(m20k.coveragePct!), 143);
  assert.equal(m20k.realWithdrawalRateAnnualPct!.toFixed(2), '3.36');
  assert.equal(m20k.realReturnAnnualPct.toFixed(2), '2.19');
  assert.equal(m20k.status, 'Final');

  // Spent = 14,008
  const m14k = computeMonthMetrics({
    month: '2026-12',
    snapshot,
    spending: makeSpending('2026-12', 14_008),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  assert.equal(Math.round(m14k.realBalanceMonthlyMDL!) + 0, 0);
  assert.equal(Math.round(m14k.coveragePct!), 100);

  // Spent = 25,979
  const m26k = computeMonthMetrics({
    month: '2026-12',
    snapshot,
    spending: makeSpending('2026-12', 25_979),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  assert.equal(Math.round(m26k.realBalanceMonthlyMDL!), -11_971);
  assert.equal(Math.round(m26k.coveragePct!), 185);

  // Spent = 50,000
  const m50k = computeMonthMetrics({
    month: '2026-12',
    snapshot,
    spending: makeSpending('2026-12', 50_000),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  assert.equal(Math.round(m50k.realBalanceMonthlyMDL!), -35_992);
});

test('High inflation 10.80% produces negative sustainable spending and null coverage', () => {
  const snapshot = makeSnapshot('2026-12');
  const assumption = makeAssumption(10.8, '2026-12', null);

  const metrics = computeMonthMetrics({
    month: '2026-12',
    snapshot,
    spending: makeSpending('2026-12', 20_000),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });

  // Exact formula: 7,137,437 * 10.80 / 100 / 12 = 64,236.933
  assert.equal(Math.round(metrics.requiredReinvestmentMonthlyMDL), 64_237);
  assert.equal(Math.round(metrics.sustainableSpendingMonthlyMDL), -6_810);
  assert.equal(Math.round(metrics.realBalanceMonthlyMDL!), -26_810);
  assert.equal(metrics.isSustainableNegative, true);
  assert.equal(metrics.coveragePct, null);
});

test('History stability test: changing inflation in Feb 2027 does not alter Dec 2026', () => {
  const assumptions: InflationAssumptionDTO[] = [
    makeAssumption(7.3, '2026-12', '2027-01'),
    makeAssumption(6.9, '2027-02', null),
  ];

  const decAssumption = findApplicableInflation(assumptions, '2026-12');
  const febAssumption = findApplicableInflation(assumptions, '2027-02');

  assert.equal(decAssumption.valuePct, 7.3);
  assert.equal(febAssumption.valuePct, 6.9);

  const decMetrics = computeMonthMetrics({
    month: '2026-12',
    snapshot: makeSnapshot('2026-12'),
    spending: makeSpending('2026-12', 20_000),
    assumption: decAssumption,
    targetPrincipalMDL: 7_137_437,
  });
  assert.equal(Math.round(decMetrics.realBalanceMonthlyMDL!), -5_992);

  const febMetrics = computeMonthMetrics({
    month: '2027-02',
    snapshot: makeSnapshot('2027-02'),
    spending: makeSpending('2027-02', 20_000),
    assumption: febAssumption,
    targetPrincipalMDL: computeTargetPrincipal(
      '2026-12',
      7_137_437,
      '2027-02',
      assumptions,
    ),
  });
  // With 6.90%: Required = 7,137,437 * 0.069 / 12 = 41,040.26 -> Sustainable = 16,386.79 -> RealBalance = -3,613
  assert.equal(Math.round(febMetrics.realBalanceMonthlyMDL!), -3_613);
});

test('Income snapshot + extra income + projection isolation test', () => {
  const snapshotDec = makeSnapshot('2026-12', {
    autoMonthlyIncomeMDL: 57_427.05,
    extraIncomeMDL: 5_000,
    extraIncomeNote: 'sold bike',
    isManualOverride: true,
  });
  const assumption = makeAssumption(7.3, '2026-12', null);

  const decMetrics = computeMonthMetrics({
    month: '2026-12',
    snapshot: snapshotDec,
    spending: makeSpending('2026-12', 20_000),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });

  assert.equal(decMetrics.totalMonthlyIncomeMDL, 62_427.05);
  assert.equal(Math.round(decMetrics.realBalanceMonthlyMDL!), -992);
  assert.equal(Math.round(decMetrics.realBalanceWithoutExtraMDL!), -5_992);

  // Projection MUST use auto income (57,427.05), NOT extra income (62,427.05)
  const projectionWithExtra = computeProjections(7_137_437, [decMetrics]);
  const decWithoutExtra = computeMonthMetrics({
    month: '2026-12',
    snapshot: makeSnapshot('2026-12'),
    spending: makeSpending('2026-12', 20_000),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  const projectionWithoutExtra = computeProjections(7_137_437, [decWithoutExtra]);

  assert.equal(
    projectionWithExtra.projected10YearsMDL,
    projectionWithoutExtra.projected10YearsMDL,
  );
  assert.equal(projectionWithExtra.isPreservedOrGrowing, false);
});

test('Zero spending is allowed and handled cleanly without NaN or Infinity', () => {
  const metrics = computeMonthMetrics({
    month: '2026-12',
    snapshot: makeSnapshot('2026-12'),
    spending: makeSpending('2026-12', 0, false),
    assumption: makeAssumption(7.3, '2026-12', null),
    targetPrincipalMDL: 7_137_437,
  });

  assert.equal(metrics.spentTotalMDL, 0);
  assert.equal(metrics.cashCoverage, null);
  assert.equal(metrics.status, 'Preliminary');
  assert.equal(Math.round(metrics.realBalanceMonthlyMDL!), 14_008);
});

test('Snapshot excludes expired investments (expirationDate <= end of snapshot month)', () => {
  const baseInv = {
    id: '1',
    organisationName: 'MAIB',
    relatedData: null,
    currency: 'MDL',
    interestRate: 7.0,
    incomeTax: 0,
    monthlyRent: null,
    propertyType: null,
    tenantName: null,
    userId: 'u1',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  const investments: FinancialInstrument[] = [
    {
      ...baseInv,
      id: 'active-deposit',
      investmentType: 'bankDeposit',
      investmentAmount: 100_000,
      expirationDate: new Date('2027-06-01T00:00:00Z'),
      expirationStatus: 'ACTIVE',
    },
    {
      ...baseInv,
      id: 'expired-by-date',
      investmentType: 'governmentBond',
      investmentAmount: 200_000,
      expirationDate: new Date('2026-12-17T00:00:00Z'), // matures during Dec 2026
      expirationStatus: 'ACTIVE',
    },
    {
      ...baseInv,
      id: 'active-bond',
      investmentType: 'governmentBond',
      investmentAmount: 300_000,
      expirationDate: new Date('2027-03-01T00:00:00Z'),
      expirationStatus: 'ACTIVE',
    },
  ];

  const snap = computePortfolioSnapshotValues(
    investments,
    { MDL: 1, EUR: 19.11, GBP: 23.12, USD: 17.45 },
    '2026-12',
  );

  // Only 100k deposit + 300k bond = 400k principal (200k Dec-17 maturity excluded)
  assert.equal(snap.totalPrincipalMDL, 400_000);
  assert.ok(snap.cashIncomeMDL > 0);
  assert.ok(snap.accruedIncomeMDL > 0);
});

test('Per-month inflationOverridePct overrides global assumption for that month only', () => {
  const assumption = makeAssumption(7.3, '2026-12', null);
  const overridden = computeMonthMetrics({
    month: '2026-11',
    snapshot: makeSnapshot('2026-11'),
    spending: makeSpending('2026-11', 20_000, true, 5.0),
    assumption,
    targetPrincipalMDL: 7_137_437,
  });

  // With 5.0% override: Required = 7,137,437 * 0.05 / 12 = 29,739.32 -> Sustainable = 27,687.73 -> RealBalance = +7,688
  assert.equal(overridden.requiredReinvestmentPctAnnual, 5.0);
  assert.equal(Math.round(overridden.realBalanceMonthlyMDL!), 7_688);
});

test('November 2026 Planning (6.90%) vs Historical Trailing (11.00%) lens', () => {
  const novSnapshot = makeSnapshot('2026-11', {
    totalPrincipalMDL: 7_137_426.43,
    autoMonthlyIncomeMDL: 55_845.28,
  });
  const novSpending = makeSpending('2026-11', 9_036, true, 11.0);
  const planningAssumption = makeAssumption(6.9, '2026-12', null);

  // Historical trailing 11.00%
  const historical = computeMonthMetrics({
    month: '2026-11',
    snapshot: novSnapshot,
    spending: novSpending,
    assumption: planningAssumption,
    targetPrincipalMDL: 7_137_426.43,
  });
  assert.equal(Math.round(historical.requiredReinvestmentMonthlyMDL), 65_426);
  assert.equal(Math.round(historical.sustainableSpendingMonthlyMDL), -9_581);
  assert.equal(Math.round(historical.realBalanceMonthlyMDL!), -18_617);
  assert.equal(historical.isSustainableNegative, true);

  // Planning forecast 6.90%
  const planning = computeMonthMetrics({
    month: '2026-11',
    snapshot: novSnapshot,
    spending: novSpending,
    assumption: planningAssumption,
    targetPrincipalMDL: 7_137_426.43,
    forceInflationPct: 6.9,
  });
  assert.equal(Math.round(planning.requiredReinvestmentMonthlyMDL), 41_040);
  assert.equal(Math.round(planning.sustainableSpendingMonthlyMDL), 14_805);
  assert.equal(Math.round(planning.realBalanceMonthlyMDL!), 5_769);
  assert.equal(planning.isSustainableNegative, false);
});

test('Aggregate Coverage in computeAverages does not drop negative sustainable months', () => {
  const assumption = makeAssumption(6.9, '2026-01', null);
  const nov = computeMonthMetrics({
    month: '2026-11',
    snapshot: makeSnapshot('2026-11', { autoMonthlyIncomeMDL: 55_845 }),
    spending: makeSpending('2026-11', 10_000, true, 11.0), // Sustainable = -9,581
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  const oct = computeMonthMetrics({
    month: '2026-10',
    snapshot: makeSnapshot('2026-10', { autoMonthlyIncomeMDL: 57_427 }),
    spending: makeSpending('2026-10', 10_000, true, 10.77), // Sustainable = -6,631
    assumption,
    targetPrincipalMDL: 7_137_437,
  });
  const sep = computeMonthMetrics({
    month: '2026-09',
    snapshot: makeSnapshot('2026-09', { autoMonthlyIncomeMDL: 55_845 }),
    spending: makeSpending('2026-09', 10_000, true, 8.0), // Sustainable = +8,262
    assumption,
    targetPrincipalMDL: 7_137_437,
  });

  // Aggregate sustainable over 3M = -9581 - 6631 + 8262 = -7950 <= 0 -> No sustainable!
  const avgs = computeAverages([nov, oct, sep]);
  assert.equal(avgs.avgCoverage3M, null);
  assert.equal(avgs.avgCoverage3MNoSustainable, true);
});

test('12M Smoothed Projection at 6.90% Planning Inflation shows Preserved / Growing', () => {
  const assumption = makeAssumption(6.9, '2026-01', null);
  const months = [
    '2026-11',
    '2026-10',
    '2026-09',
    '2026-08',
    '2026-07',
    '2026-06',
  ].map((m) =>
    computeMonthMetrics({
      month: m,
      snapshot: makeSnapshot(m),
      spending: makeSpending(m, 13_715, true, 11.0), // trailing override ignored in planning!
      assumption,
      targetPrincipalMDL: 7_137_437,
      forceInflationPct: 6.9,
    }),
  );

  const proj12M = computeProjections(7_137_437, months, 12, 6.9);
  assert.equal(proj12M.monthsUsedCount, 6);
  assert.equal(proj12M.expectedInflationPct, 6.9);
  assert.equal(proj12M.isPreservedOrGrowing, true);
});

test('Currency-matched inflation blends MDL and EUR rates by principal weight', () => {
  const baseInv = {
    id: '1',
    organisationName: 'Bank',
    relatedData: null,
    interestRate: 5.0,
    incomeTax: 0,
    monthlyRent: null,
    propertyType: null,
    tenantName: null,
    userId: 'u1',
    expirationDate: new Date('2028-01-01T00:00:00Z'),
    expirationStatus: 'ACTIVE' as const,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  const rates = { MDL: 1, EUR: 20, GBP: 23, USD: 18 };
  const investments: FinancialInstrument[] = [
    {
      ...baseInv,
      id: 'mdl-1',
      investmentType: 'bankDeposit',
      currency: 'MDL',
      investmentAmount: 200_000, // 50% of 400k
    },
    {
      ...baseInv,
      id: 'eur-1',
      investmentType: 'bankDeposit',
      currency: 'EUR',
      investmentAmount: 10_000, // 200k MDL = 50% of 400k
    },
  ];

  const blended = computeCurrencyMatchedInflationPct(
    investments,
    rates,
    '2026-12',
    7.3,
  );
  // (0.5 * 7.3) + (0.5 * 2.2) = 4.75
  assert.equal(blended, 4.75);
});

test('Projections with constant real spending reach full depletion when overspending', () => {
  // 1,000,000 MDL principal, 9.44% nominal auto yield at 7.3% inflation (~2% real),
  // spending 5,000 MDL/mo (60,000 MDL/yr = 6% real withdrawal -> ~4% deficit/yr).
  const assumption = makeAssumption(7.3, '2026-12', null);
  const snap = makeSnapshot('2026-12', {
    totalPrincipalMDL: 1_000_000,
    autoMonthlyIncomeMDL: 7_866.67,
  });
  const m = computeMonthMetrics({
    month: '2026-12',
    snapshot: snap,
    spending: makeSpending('2026-12', 5_000),
    assumption,
    targetPrincipalMDL: 1_000_000,
    forceInflationPct: 7.3,
  });

  const proj = computeProjections(1_000_000, [m], 12, 7.3);
  assert.equal(proj.isPreservedOrGrowing, false);
  assert.ok(proj.yearsUntilDepletion !== null && proj.yearsUntilDepletion! < 30);
  assert.equal(proj.projected30YearsMDL, 0);
  assert.equal(proj.remainingPctAfter30Years, 0);
});

test('Real estate principal is excluded from nominal inflation reinvestment charge', () => {
  const baseInv = {
    id: '1',
    organisationName: 'Asset',
    relatedData: null,
    interestRate: 7.0,
    incomeTax: 0,
    monthlyRent: null,
    propertyType: null,
    tenantName: null,
    userId: 'u1',
    expirationDate: new Date('2028-01-01T00:00:00Z'),
    expirationStatus: 'ACTIVE' as const,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  const rates = { MDL: 1, EUR: 20, GBP: 23, USD: 18 };
  const investments: FinancialInstrument[] = [
    {
      ...baseInv,
      id: 'dep-mdl',
      investmentType: 'bankDeposit',
      currency: 'MDL',
      investmentAmount: 1_000_000, // 1M MDL nominal
    },
    {
      ...baseInv,
      id: 're-eur',
      investmentType: 'realEstate',
      currency: 'EUR',
      investmentAmount: 115_000, // 2.3M MDL real asset
      interestRate: 0,
      monthlyRent: 297.5, // net 297.50 EUR = 5,950 MDL
    },
  ];

  // Nominal principal excludes the 115,000 EUR property (2,300,000 MDL)
  const nominalPrincipal = computeNominalPrincipalMDL(
    investments,
    rates,
    '2026-12',
  );
  assert.equal(nominalPrincipal, 1_000_000);

  // Currency-matched inflation weights only nominal assets (100% MDL -> 7.3%)
  const blended = computeCurrencyMatchedInflationPct(
    investments,
    rates,
    '2026-12',
    7.3,
  );
  assert.equal(blended, 7.3);

  const snapValues = computePortfolioSnapshotValues(
    investments,
    rates,
    '2026-12',
  );
  assert.equal(snapValues.totalPrincipalMDL, 3_300_000);

  const metrics = computeMonthMetrics({
    month: '2026-12',
    snapshot: makeSnapshot('2026-12', {
      totalPrincipalMDL: snapValues.totalPrincipalMDL,
      autoMonthlyIncomeMDL: snapValues.autoMonthlyIncomeMDL,
      cashIncomeMDL: snapValues.cashIncomeMDL,
      accruedIncomeMDL: snapValues.accruedIncomeMDL,
    }),
    spending: makeSpending('2026-12', 5_000),
    assumption: makeAssumption(7.3, '2026-12', null),
    targetPrincipalMDL: 3_300_000,
    forceInflationPct: blended,
    nominalPrincipalMDL: nominalPrincipal,
  });

  // Required reinvestment is charged ONLY on 1,000,000 MDL (1M * 7.3% / 12 = 6,083.33),
  // NOT on 3,300,000 MDL (20,075.00).
  assert.equal(Math.round(metrics.requiredReinvestmentMonthlyMDL), 6_083);
});

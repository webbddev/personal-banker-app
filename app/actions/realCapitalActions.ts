'use server';

import { revalidatePath } from 'next/cache';
import { checkUser } from '@/lib/checkUser';
import { prisma } from '@/lib/prisma';
import { getLatestRates } from '@/utils/exchange-rate-service';
import { fetchBnmBaseRate } from '@/utils/bnm-scraper';
import {
  computeAverages,
  computeMonthMetrics,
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
  round2,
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
  monthsMetrics: RealCapitalMonthMetrics[]; // historical / per-month accounting, sorted newest first
  planningMonthsMetrics: RealCapitalMonthMetrics[]; // evaluated at Expected Planning Inflation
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

async function getLatestBnmBaseRate(): Promise<number | null> {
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

async function ensureUserDefaults(userId: string, currentMonth: string) {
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

export async function getRealCapitalDashboardData(): Promise<RealCapitalDashboardData | null> {
  const user = await checkUser();
  if (!user) return null;

  const now = new Date();
  const currentMonth = getMonthKeyFromDate(now);
  const previousMonth = getPreviousMonthKey(currentMonth);
  const dayOfMonthUTC = now.getUTCDate();

  const { settings, assumptions: rawAssumptions } = await ensureUserDefaults(
    user.clerkUserId,
    currentMonth,
  );

  const [investments, exchangeRates, rawSpendings, rawSnapshots, bnmBaseRate] =
    await Promise.all([
      prisma.investment.findMany({
        where: { userId: user.clerkUserId },
      }),
      getLatestRates(),
      prisma.monthlySpending.findMany({
        where: { userId: user.clerkUserId },
        orderBy: { month: 'desc' },
      }),
      prisma.monthlyPortfolioSnapshot.findMany({
        where: { userId: user.clerkUserId },
        orderBy: { month: 'desc' },
      }),
      getLatestBnmBaseRate(),
    ]);

  // If the user has already started tracking and the previous closed month has
  // no snapshot yet, automatically freeze its snapshot on first visit after close.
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
        userId: user.clerkUserId,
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

  // Union of all recorded/snapshotted months sorted newest first
  const allMonthKeys = Array.from(
    new Set([
      ...snapshots.map((s) => s.month),
      ...spendings.map((s) => s.month),
    ]),
  ).sort((a, b) => b.localeCompare(a));

  const currentAssumption =
    assumptions.find((a) => a.validToMonth === null) ??
    assumptions[assumptions.length - 1];

  const monthsMetrics: RealCapitalMonthMetrics[] = [];
  const planningMonthsMetrics: RealCapitalMonthMetrics[] = [];

  for (const monthKey of allMonthKeys) {
    const snapshot = snapshotByMonth.get(monthKey);
    if (!snapshot) continue;

    const spending = spendingByMonth.get(monthKey) ?? null;
    const assumption = findApplicableInflation(assumptions, monthKey);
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
      currentAssumption.valuePct,
    );

    monthsMetrics.push(
      computeMonthMetrics({
        month: monthKey,
        snapshot,
        spending,
        assumption,
        targetPrincipalMDL,
      }),
    );

    planningMonthsMetrics.push(
      computeMonthMetrics({
        month: monthKey,
        snapshot,
        spending,
        assumption: currentAssumption,
        targetPrincipalMDL: planningTargetPrincipalMDL,
        forceInflationPct: currentAssumption.valuePct,
      }),
    );
  }

  const averages = computeAverages(monthsMetrics);
  const planningAverages = computeAverages(planningMonthsMetrics);

  // Pick active summary month: prefer latest month with spending, else latest snapshot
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
    currentAssumption.valuePct,
  );
  const projection3M = computeProjections(
    latestPrincipalForProjection,
    planningMonthsMetrics,
    3,
    currentAssumption.valuePct,
  );

  // Precompute previews for the last 18 months + currentMonth so modal month-switching is instant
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

export interface UpsertSpendingInput {
  mode: 'create' | 'edit';
  month: string;
  spentTotalMDL: number;
  spentEssentialMDL?: number | null;
  spentDiscretionaryMDL?: number | null;
  discretionaryProvided?: boolean;
  note?: string | null;
  extraIncomeMDL?: number;
  extraIncomeNote?: string | null;
  inflationConfirmed: boolean;
  inflationOverridePct?: number | null;
}

export async function upsertMonthlySpending(input: UpsertSpendingInput) {
  const user = await checkUser();
  if (!user) {
    return { success: false, error: 'User not authenticated.' };
  }

  try {
    if (!/^\d{4}-\d{2}$/.test(input.month)) {
      return { success: false, error: 'Invalid month format (expected YYYY-MM).' };
    }

    const spentTotalMDL = Number(input.spentTotalMDL);
    if (!Number.isFinite(spentTotalMDL) || spentTotalMDL < 0) {
      return {
        success: false,
        error: 'Total spent must be 0 or greater.',
      };
    }

    const essentialRaw =
      input.spentEssentialMDL === null || input.spentEssentialMDL === undefined
        ? null
        : Number(input.spentEssentialMDL);
    const discretionaryRaw =
      input.spentDiscretionaryMDL === null ||
      input.spentDiscretionaryMDL === undefined
        ? null
        : Number(input.spentDiscretionaryMDL);

    let spentEssentialMDL = 0;
    let spentDiscretionaryMDL = 0;

    if (essentialRaw !== null) {
      if (!Number.isFinite(essentialRaw) || essentialRaw < 0) {
        return {
          success: false,
          error: 'Essential spending cannot be negative.',
        };
      }
      spentEssentialMDL = round2(essentialRaw);
    }

    if (input.discretionaryProvided && discretionaryRaw !== null) {
      if (!Number.isFinite(discretionaryRaw) || discretionaryRaw < 0) {
        return {
          success: false,
          error: 'Discretionary spending cannot be negative.',
        };
      }
      spentDiscretionaryMDL = round2(discretionaryRaw);

      if (essentialRaw !== null) {
        if (Math.abs(spentEssentialMDL + spentDiscretionaryMDL - spentTotalMDL) > 0.01) {
          return {
            success: false,
            error:
              'Essential + Discretionary must equal Total Spent when both are filled.',
          };
        }
      }
    } else if (essentialRaw !== null) {
      if (spentEssentialMDL > spentTotalMDL + 0.01) {
        return {
          success: false,
          error: 'Essential spending cannot exceed Total Spent.',
        };
      }
      spentDiscretionaryMDL = round2(Math.max(0, spentTotalMDL - spentEssentialMDL));
    }

    const note = input.note ? input.note.trim().slice(0, 200) : null;
    const extraIncomeMDL = round2(Number(input.extraIncomeMDL ?? 0));
    if (!Number.isFinite(extraIncomeMDL) || extraIncomeMDL < 0) {
      return {
        success: false,
        error: 'Extra income cannot be negative.',
      };
    }
    const extraIncomeNote = input.extraIncomeNote
      ? input.extraIncomeNote.trim().slice(0, 200)
      : null;

    let inflationOverridePct: number | null = null;
    if (
      input.inflationOverridePct !== null &&
      input.inflationOverridePct !== undefined
    ) {
      const parsedInf = round2(Number(input.inflationOverridePct));
      if (!Number.isFinite(parsedInf) || parsedInf < 0 || parsedInf > 100) {
        return {
          success: false,
          error: 'Inflation rate must be between 0% and 100%.',
        };
      }
      inflationOverridePct = parsedInf;
    }

    const existingSpending = await prisma.monthlySpending.findUnique({
      where: {
        userId_month: {
          userId: user.clerkUserId,
          month: input.month,
        },
      },
    });

    if (input.mode === 'create' && existingSpending) {
      return {
        success: false,
        code: 'DUPLICATE_MONTH' as const,
        error: `Spending for ${input.month} already exists. Switch to Edit to update it.`,
      };
    }

    const currentMonth = getMonthKeyFromDate(new Date());
    const { settings } = await ensureUserDefaults(user.clerkUserId, currentMonth);

    // Ensure frozen snapshot exists for this month (create if missing; never overwrite auto fields!)
    let snapshot = await prisma.monthlyPortfolioSnapshot.findUnique({
      where: {
        userId_month: {
          userId: user.clerkUserId,
          month: input.month,
        },
      },
    });

    if (!snapshot) {
      const [investments, exchangeRates, bnmBaseRate] = await Promise.all([
        prisma.investment.findMany({ where: { userId: user.clerkUserId } }),
        getLatestRates(),
        getLatestBnmBaseRate(),
      ]);

      const snapValues = computePortfolioSnapshotValues(
        investments,
        exchangeRates,
        input.month,
      );

      snapshot = await prisma.monthlyPortfolioSnapshot.create({
        data: {
          userId: user.clerkUserId,
          month: input.month,
          totalPrincipalMDL: snapValues.totalPrincipalMDL,
          autoMonthlyIncomeMDL: snapValues.autoMonthlyIncomeMDL,
          extraIncomeMDL,
          extraIncomeNote,
          cashIncomeMDL: snapValues.cashIncomeMDL,
          accruedIncomeMDL: snapValues.accruedIncomeMDL,
          govBondsYieldPct: snapValues.govBondsYieldPct,
          depositsYieldPct: snapValues.depositsYieldPct,
          bnmBaseRatePct: bnmBaseRate,
          isManualOverride: extraIncomeMDL > 0,
        },
      });
    } else {
      // Only extra income override is editable; auto portfolio snapshot remains frozen!
      snapshot = await prisma.monthlyPortfolioSnapshot.update({
        where: { id: snapshot.id },
        data: {
          extraIncomeMDL,
          extraIncomeNote: extraIncomeMDL > 0 ? extraIncomeNote : null,
          isManualOverride: extraIncomeMDL > 0,
        },
      });
    }

    await prisma.monthlySpending.upsert({
      where: {
        userId_month: {
          userId: user.clerkUserId,
          month: input.month,
        },
      },
      create: {
        userId: user.clerkUserId,
        month: input.month,
        spentTotalMDL: round2(spentTotalMDL),
        spentEssentialMDL,
        spentDiscretionaryMDL,
        note: note || null,
        inflationConfirmed: Boolean(input.inflationConfirmed),
        inflationOverridePct,
      },
      update: {
        spentTotalMDL: round2(spentTotalMDL),
        spentEssentialMDL,
        spentDiscretionaryMDL,
        note: note || null,
        inflationConfirmed: Boolean(input.inflationConfirmed),
        inflationOverridePct,
      },
    });

    // Freeze baseline on the very first spending entry, and never shift on backfills
    if (
      settings.baselineMonth === null ||
      settings.baselinePrincipalMDL === null
    ) {
      await prisma.realCapitalSettings.update({
        where: { userId: user.clerkUserId },
        data: {
          baselineMonth: input.month,
          baselinePrincipalMDL: snapshot.totalPrincipalMDL,
        },
      });
    }

    revalidatePath('/real-capital');
    return { success: true };
  } catch (error) {
    console.error('upsertMonthlySpending error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save spending.',
    };
  }
}

export async function deleteMonthHistoryRecord(month: string) {
  const user = await checkUser();
  if (!user) {
    return { success: false, error: 'User not authenticated.' };
  }

  try {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return { success: false, error: 'Invalid month format.' };
    }

    await prisma.$transaction(async (tx) => {
      await tx.monthlySpending.deleteMany({
        where: { userId: user.clerkUserId, month },
      });
      await tx.monthlyPortfolioSnapshot.deleteMany({
        where: { userId: user.clerkUserId, month },
      });

      const remainingCount = await tx.monthlySpending.count({
        where: { userId: user.clerkUserId },
      });

      if (remainingCount === 0) {
        await tx.realCapitalSettings.updateMany({
          where: { userId: user.clerkUserId },
          data: {
            baselineMonth: null,
            baselinePrincipalMDL: null,
          },
        });
      }
    });

    revalidatePath('/real-capital');
    return { success: true };
  } catch (error) {
    console.error('deleteMonthHistoryRecord error:', error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Failed to delete monthly record.',
    };
  }
}

export async function deleteMonthlySpending(spendingId: string) {
  const user = await checkUser();
  if (!user) {
    return { success: false, error: 'User not authenticated.' };
  }

  try {
    const existing = await prisma.monthlySpending.findUnique({
      where: { id: spendingId },
    });

    if (!existing || existing.userId !== user.clerkUserId) {
      return {
        success: false,
        error: 'Spending record not found or permission denied.',
      };
    }

    return await deleteMonthHistoryRecord(existing.month);
  } catch (error) {
    console.error('deleteMonthlySpending error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete spending.',
    };
  }
}

export async function updateExpectedInflation(params: {
  valuePct: number;
  source?: string;
}) {
  const user = await checkUser();
  if (!user) {
    return { success: false, error: 'User not authenticated.' };
  }

  try {
    const valuePct = round2(Number(params.valuePct));
    if (!Number.isFinite(valuePct) || valuePct < 0 || valuePct > 100) {
      return {
        success: false,
        error: 'Expected inflation must be between 0% and 100%.',
      };
    }

    const currentMonth = getMonthKeyFromDate(new Date());
    const previousMonth = getPreviousMonthKey(currentMonth);
    const source =
      params.source?.trim() || 'Manual - user inflation expectation';

    await ensureUserDefaults(user.clerkUserId, currentMonth);

    const openAssumption = await prisma.inflationAssumption.findFirst({
      where: {
        userId: user.clerkUserId,
        validToMonth: null,
      },
      orderBy: { validFromMonth: 'desc' },
    });

    const valueChanged = openAssumption
      ? Math.abs(openAssumption.valuePct - valuePct) > 0.0001
      : true;

    if (openAssumption && openAssumption.validFromMonth === currentMonth) {
      // Check if any tracked/backfilled months exist prior to currentMonth without an explicit historical assumption
      const [earliestPriorAssumption, earliestSpending] = await Promise.all([
        prisma.inflationAssumption.findFirst({
          where: {
            userId: user.clerkUserId,
            validFromMonth: { lt: currentMonth },
          },
          orderBy: { validFromMonth: 'asc' },
        }),
        prisma.monthlySpending.findFirst({
          where: {
            userId: user.clerkUserId,
            month: { lt: currentMonth },
          },
          orderBy: { month: 'asc' },
        }),
      ]);

      if (!earliestPriorAssumption && earliestSpending) {
        // Freeze the prior rate for backfilled months (< currentMonth), and open a new assumption for currentMonth+
        await prisma.inflationAssumption.update({
          where: { id: openAssumption.id },
          data: {
            validFromMonth: earliestSpending.month,
            validToMonth: previousMonth,
          },
        });
        await prisma.inflationAssumption.create({
          data: {
            userId: user.clerkUserId,
            valuePct,
            validFromMonth: currentMonth,
            validToMonth: null,
            source,
          },
        });
      } else {
        // Same-month update with no unversioned prior history: update current-month open record in place
        await prisma.inflationAssumption.update({
          where: { id: openAssumption.id },
          data: {
            valuePct,
            source,
          },
        });
      }
    } else {
      if (openAssumption) {
        await prisma.inflationAssumption.update({
          where: { id: openAssumption.id },
          data: { validToMonth: previousMonth },
        });
      }

      await prisma.inflationAssumption.create({
        data: {
          userId: user.clerkUserId,
          valuePct,
          validFromMonth: currentMonth,
          validToMonth: null,
          source,
        },
      });
    }

    await prisma.realCapitalSettings.update({
      where: { userId: user.clerkUserId },
      data: {
        expectedInflationAnnual: valuePct,
      },
    });

    // If current month's spending was confirmed under the previous rate, mark it Preliminary until re-confirmed
    if (valueChanged) {
      await prisma.monthlySpending.updateMany({
        where: {
          userId: user.clerkUserId,
          month: currentMonth,
          inflationConfirmed: true,
        },
        data: {
          inflationConfirmed: false,
        },
      });
    }

    revalidatePath('/real-capital');
    return { success: true };
  } catch (error) {
    console.error('updateExpectedInflation error:', error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Failed to update expected inflation.',
    };
  }
}

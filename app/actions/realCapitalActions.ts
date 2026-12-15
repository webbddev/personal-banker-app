'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { checkUser } from '@/lib/checkUser';
import { prisma } from '@/lib/prisma';
import { getLatestRates } from '@/utils/exchange-rate-service';
import {
  computeRealCapitalDashboardData,
  ensureUserDefaults,
  getLatestBnmBaseRate,
  type AutoIncomePreview,
  type RealCapitalDashboardData,
} from '@/lib/real-capital/dashboard-data';
import { generateAndSaveRealCapitalReport } from '@/lib/real-capital-report/generator';
import {
  computePortfolioSnapshotValues,
  getMonthKeyFromDate,
  getPreviousMonthKey,
  round2,
} from '@/utils/real-capital-calculations';

export type { AutoIncomePreview, RealCapitalDashboardData };

export async function getRealCapitalDashboardData(): Promise<RealCapitalDashboardData | null> {
  const user = await checkUser();
  if (!user) return null;

  return computeRealCapitalDashboardData(user.clerkUserId);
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

    // Auto-generate baseline AI reports when a month is finalized (Final status)
    if (Boolean(input.inflationConfirmed)) {
      const userId = user.clerkUserId;
      const finalizedMonth = input.month;
      after(async () => {
        try {
          await Promise.allSettled([
            generateAndSaveRealCapitalReport({
              userId,
              month: finalizedMonth,
              lens: 'historical',
              language: 'en',
              triggerType: 'auto_finalize',
            }),
            generateAndSaveRealCapitalReport({
              userId,
              month: finalizedMonth,
              lens: 'planning',
              language: 'en',
              triggerType: 'auto_finalize',
            }),
          ]);
        } catch (autoErr) {
          console.error('Auto-finalize report generation failed:', autoErr);
        }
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
      await tx.realCapitalReport.deleteMany({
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

'use server';

import { checkUser } from '@/lib/checkUser';
import { prisma } from '@/lib/prisma';
import {
  buildRealCapitalReportContext,
  type RealCapitalReportContext,
} from '@/lib/real-capital-report/context-builder';
import {
  realCapitalReportSchema,
  type RealCapitalReportOutput,
  type ReportLanguage,
  type ReportLens,
} from '@/lib/real-capital-report/schema';

export interface SavedRealCapitalReportDTO {
  id: string;
  month: string;
  lens: ReportLens;
  language: ReportLanguage;
  monthStatus: string;
  triggerType: 'manual' | 'auto_finalize';
  modelId: string;
  report: RealCapitalReportOutput;
  context: RealCapitalReportContext;
  isStale: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedReportBadge {
  month: string;
  lens: ReportLens;
  language: ReportLanguage;
  triggerType: string;
  updatedAt: string;
}

export async function getSavedRealCapitalReport(params: {
  month: string;
  lens: ReportLens;
  language?: ReportLanguage;
}): Promise<{
  savedReport: SavedRealCapitalReportDTO | null;
  liveContext: RealCapitalReportContext | null;
}> {
  const user = await checkUser();
  if (!user) {
    return { savedReport: null, liveContext: null };
  }

  const language: ReportLanguage = params.language ?? 'en';

  const [row, spending, liveContext] = await Promise.all([
    prisma.realCapitalReport.findUnique({
      where: {
        userId_month_lens_language: {
          userId: user.clerkUserId,
          month: params.month,
          lens: params.lens,
          language,
        },
      },
    }),
    prisma.monthlySpending.findUnique({
      where: {
        userId_month: {
          userId: user.clerkUserId,
          month: params.month,
        },
      },
      select: { updatedAt: true },
    }),
    buildRealCapitalReportContext({
      month: params.month,
      lens: params.lens,
      userId: user.clerkUserId,
    }).catch(() => null),
  ]);

  if (!row) {
    return { savedReport: null, liveContext };
  }

  const parsedReport = realCapitalReportSchema.safeParse(row.reportJson);
  if (!parsedReport.success) {
    return { savedReport: null, liveContext };
  }

  const isStale = spending
    ? spending.updatedAt.getTime() > row.updatedAt.getTime() + 1500
    : false;

  return {
    savedReport: {
      id: row.id,
      month: row.month,
      lens: row.lens === 'historical' ? 'historical' : 'planning',
      language: row.language === 'ru' ? 'ru' : 'en',
      monthStatus: row.monthStatus,
      triggerType:
        row.triggerType === 'auto_finalize' ? 'auto_finalize' : 'manual',
      modelId: row.modelId,
      report: parsedReport.data,
      context: row.contextJson as unknown as RealCapitalReportContext,
      isStale,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    liveContext,
  };
}

export async function listSavedRealCapitalReportBadges(): Promise<
  SavedReportBadge[]
> {
  const user = await checkUser();
  if (!user) return [];

  const rows = await prisma.realCapitalReport.findMany({
    where: { userId: user.clerkUserId },
    select: {
      month: true,
      lens: true,
      language: true,
      triggerType: true,
      updatedAt: true,
    },
    orderBy: { month: 'desc' },
  });

  return rows.map((r) => ({
    month: r.month,
    lens: r.lens === 'historical' ? 'historical' : 'planning',
    language: r.language === 'ru' ? 'ru' : 'en',
    triggerType: r.triggerType,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

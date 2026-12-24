import { google } from '@ai-sdk/google';
import { generateText, Output } from 'ai';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';
import {
  buildRealCapitalReportContext,
  REAL_CAPITAL_METRIC_GLOSSARY,
  type RealCapitalReportContext,
} from './context-builder';
import {
  realCapitalReportSchema,
  type RealCapitalReportOutput,
  type ReportLanguage,
  type ReportLens,
} from './schema';

export const REPORT_MODEL_ID = 'gemini-3.6-flash';

export type ReportTriggerType = 'manual' | 'auto_finalize';

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function getLanguageInstruction(language: ReportLanguage): string {
  if (language === 'ru') {
    return 'OUTPUT LANGUAGE: Write ALL natural-language strings (headline, executiveSummary, metric titles, plainMeaning, trend titles, explanation, action, expectedImpact, dataQualityNotes) in clear, natural Russian. Keep currency codes (MDL) and numbers formatted cleanly (e.g. "12 450 MDL" or "+12,450 MDL").';
  }
  return 'OUTPUT LANGUAGE: Write ALL natural-language strings (headline, executiveSummary, metric titles, plainMeaning, trend titles, explanation, action, expectedImpact, dataQualityNotes) in clear, natural English. Keep currency codes (MDL) and numbers formatted cleanly (e.g. "+12,450 MDL").';
}

export function buildReportPrompts(
  context: RealCapitalReportContext,
  language: ReportLanguage = 'en',
): { system: string; prompt: string } {
  const system = `
You are a personal wealth & capital preservation advisor translating the "Real Capital Preservation" financial dashboard into clear, everyday language.

${getLanguageInstruction(language)}

${REAL_CAPITAL_METRIC_GLOSSARY}

STRICT ACCURACY & GROUNDING RULES:
1. ONLY cite numbers, percentages, dates, and month labels that appear explicitly in the provided JSON context. NEVER invent, estimate, or extrapolate unprinted numbers.
2. If a field is null (for example, spentTotalMDL is null when month status is "Waiting", or targetPrincipalMDL is null if no baseline is set), state clearly that it is not yet recorded instead of guessing 0.
3. Always distinguish between:
   - One-off spikes/dips (e.g., selectedMonthSpendingRatioTo3MAvg > 1.25 while 3M/6M averages remain healthy, or extraIncomeMDL > 0 inflating a single month) vs. sustained multi-month trends (consecutiveDeficitMonthsFromSelected >= 2 or negative 3M/6M/12M averages).
   - Liquid cash income (cashIncomeMDL) vs. accrued bond/eVMS income (accruedIncomeMDL) when commenting on cashCoverage.
   - Planning lens vs. Historical lens.
4. Keep explanations simple and empowering — explain *why* a number matters for long-term purchasing power without textbook jargon.
5. In metricBreakdowns, include all 6 canonical metrics if available in context: real_balance, sustainable_spending, target_principal, real_return_vs_withdrawal, cash_coverage, inflation_reinvestment.
`.trim();

  const prompt = `
Analyze the following Real Capital Preservation data snapshot for ${context.selectedMonth.monthLabel} (${context.selectedMonth.month}) under the "${context.lens}" lens and generate the structured report.

DATA CONTEXT (JSON):
${JSON.stringify(context, null, 2)}
`.trim();

  return { system, prompt };
}

export function buildReportChatSystemPrompt(params: {
  context: RealCapitalReportContext;
  report: RealCapitalReportOutput | null;
  language: ReportLanguage;
}): string {
  const { context, report, language } = params;

  return `
You are an interactive personal finance advisor answering follow-up questions about the user's "Real Capital Preservation" report for ${context.selectedMonth.monthLabel} (${context.selectedMonth.month}, ${context.lens} lens).

LANGUAGE RULE: Respond in the same language the user asks their question in (defaulting to ${language === 'ru' ? 'Russian' : 'English'} if unclear).

${REAL_CAPITAL_METRIC_GLOSSARY}

STRICT GROUNDING RULES:
1. Answer strictly using the verified numbers in the DATA CONTEXT and GENERATED REPORT below.
2. Never fabricate metrics, rates, or historical months not present in the context.
3. When explaining a calculation (e.g. why Real Balance is negative, how much spending reduction is needed for 100% coverage, or how Target Principal works), show the exact numbers from the context step by step in plain language.
4. Keep answers concise, structured with bullet points when helpful, and practical.

${
  report
    ? `GENERATED REPORT SUMMARY:\n${JSON.stringify(report, null, 2)}\n`
    : ''
}
VERIFIED DATA CONTEXT (JSON):
${JSON.stringify(context, null, 2)}
`.trim();
}

export async function saveRealCapitalReport(params: {
  userId: string;
  context: RealCapitalReportContext;
  report: RealCapitalReportOutput;
  triggerType: ReportTriggerType;
  language: ReportLanguage;
  modelId?: string;
}) {
  const {
    userId,
    context,
    report,
    triggerType,
    language,
    modelId = REPORT_MODEL_ID,
  } = params;

  console.log(
    `[RealCapitalReport] Saving report (model: ${modelId}, month: ${context.selectedMonth.month}, lens: ${context.lens}, language: ${language}, trigger: ${triggerType})`,
  );

  return prisma.realCapitalReport.upsert({
    where: {
      userId_month_lens_language: {
        userId,
        month: context.selectedMonth.month,
        lens: context.lens,
        language,
      },
    },
    create: {
      userId,
      month: context.selectedMonth.month,
      lens: context.lens,
      language,
      monthStatus: context.selectedMonth.status,
      triggerType,
      modelId,
      reportJson: toJsonValue(report),
      contextJson: toJsonValue(context),
    },
    update: {
      monthStatus: context.selectedMonth.status,
      triggerType,
      modelId,
      reportJson: toJsonValue(report),
      contextJson: toJsonValue(context),
    },
  });
}

export async function generateAndSaveRealCapitalReport(params: {
  userId: string;
  month: string;
  lens: ReportLens;
  language?: ReportLanguage;
  triggerType: ReportTriggerType;
}): Promise<{
  report: RealCapitalReportOutput;
  context: RealCapitalReportContext;
}> {
  const language = params.language ?? 'en';
  const context = await buildRealCapitalReportContext({
    month: params.month,
    lens: params.lens,
    userId: params.userId,
  });

  const { system, prompt } = buildReportPrompts(context, language);

  console.log(
    `[RealCapitalReport] Generating report with Google model: ${REPORT_MODEL_ID} (month: ${params.month}, lens: ${params.lens}, language: ${language}, trigger: ${params.triggerType})`,
  );

  const result = await generateText({
    model: google(REPORT_MODEL_ID),
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: 'LOW',
        },
      },
    },
    output: Output.object({
      schema: realCapitalReportSchema,
    }),
    system,
    prompt,
  });

  const report = result.output;

  await saveRealCapitalReport({
    userId: params.userId,
    context,
    report,
    triggerType: params.triggerType,
    language,
    modelId: REPORT_MODEL_ID,
  });

  return { report, context };
}

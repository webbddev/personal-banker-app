import { z } from 'zod';

export type ReportLens = 'planning' | 'historical';
export type ReportLanguage = 'en' | 'ru';

export const realCapitalReportSchema = z.object({
  healthStatus: z
    .enum(['healthy', 'caution', 'at_risk'])
    .describe(
      'Overall capital preservation verdict: "healthy" if real balance is positive or on target with no erosion trend; "caution" if near break-even, preliminary, or showing a one-off overspend; "at_risk" if spending consistently exceeds sustainable limits or real capital is eroding.',
    ),
  headline: z
    .string()
    .describe(
      'One concise, plain-language sentence summarizing the state of real purchasing power for the selected month.',
    ),
  executiveSummary: z
    .string()
    .describe(
      '3-4 clear, jargon-free sentences explaining what happened to real purchasing power, how monthly spending compared to sustainable spending, and whether the portfolio beat inflation.',
    ),
  metricBreakdowns: z
    .array(
      z.object({
        metricKey: z
          .enum([
            'real_balance',
            'sustainable_spending',
            'target_principal',
            'real_return_vs_withdrawal',
            'cash_coverage',
            'inflation_reinvestment',
          ])
          .describe('Canonical identifier of the financial metric.'),
        title: z
          .string()
          .describe('Human-readable metric title in the requested report language.'),
        formattedValue: z
          .string()
          .describe(
            'Exact formatted value(s) taken strictly from the provided JSON context (e.g., "+12,450 MDL" or "8.2% vs 7.3%"). Never invent numbers.',
          ),
        plainMeaning: z
          .string()
          .describe(
            'Simple 1-2 sentence explanation of what this metric means in everyday terms and how to interpret the current value.',
          ),
        status: z
          .enum(['good', 'warning', 'critical'])
          .describe('Status assessment of this specific metric.'),
      }),
    )
    .min(4)
    .max(6)
    .describe(
      'Breakdown of the key metrics from the Real Capital Preservation dashboard.',
    ),
  historicalTrendsAndRisks: z
    .array(
      z.object({
        title: z
          .string()
          .describe('Short title of the trend, risk, or positive signal.'),
        severity: z
          .enum(['info', 'warning', 'risk'])
          .describe('Severity level of the historical signal.'),
        isRecurringTrend: z
          .boolean()
          .describe(
            'True if supported by multiple consecutive months or 3M/6M/12M averages; false if it is an isolated one-month spike/dip.',
          ),
        explanation: z
          .string()
          .describe(
            'Clear explanation citing exact months and numbers from the history series, distinguishing one-off events from recurring trends.',
          ),
      }),
    )
    .min(1)
    .max(5)
    .describe(
      'Historical insights and risks across the recorded months, 3M/6M/12M averages, and 3M/12M projections.',
    ),
  actionableRecommendations: z
    .array(
      z.object({
        priority: z
          .enum(['high', 'medium', 'low'])
          .describe('Action priority based on urgency and impact on real capital.'),
        action: z
          .string()
          .describe(
            'Specific, practical step the user can take (quantified in MDL or % where data supports it).',
          ),
        expectedImpact: z
          .string()
          .describe(
            'Expected effect on Real Balance, Sustainable Spending, or Target Principal.',
          ),
      }),
    )
    .min(2)
    .max(4)
    .describe('Concrete practical steps to preserve or grow real capital.'),
  dataQualityNotes: z
    .array(z.string())
    .describe(
      'Important caveats such as Preliminary month status, missing spending entry, manual inflation override, extra one-off income, or fewer than 3 months of history.',
    ),
});

export type RealCapitalReportOutput = z.infer<typeof realCapitalReportSchema>;

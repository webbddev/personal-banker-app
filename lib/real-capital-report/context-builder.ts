import { checkUser } from '@/lib/checkUser';
import { computeRealCapitalDashboardData } from '@/lib/real-capital/dashboard-data';
import {
  buildReportContextFromDashboard,
  REAL_CAPITAL_METRIC_GLOSSARY,
  type MonthDelta,
  type RealCapitalReportContext,
  type ReportHistoryPoint,
  type TrendSignals,
} from './context-pure';
import type { ReportLens } from './schema';

export {
  buildReportContextFromDashboard,
  REAL_CAPITAL_METRIC_GLOSSARY,
  type MonthDelta,
  type RealCapitalReportContext,
  type ReportHistoryPoint,
  type TrendSignals,
};

/**
 * Loads authenticated dashboard data on the server and builds the report context.
 * Never trusts client-submitted numbers.
 */
export async function buildRealCapitalReportContext(options: {
  month?: string;
  lens: ReportLens;
  userId?: string;
}): Promise<RealCapitalReportContext> {
  let clerkUserId = options.userId;
  if (!clerkUserId) {
    const user = await checkUser();
    if (!user) {
      throw new Error('Unauthorized');
    }
    clerkUserId = user.clerkUserId;
  }

  const data = await computeRealCapitalDashboardData(clerkUserId);

  return buildReportContextFromDashboard(data, options);
}

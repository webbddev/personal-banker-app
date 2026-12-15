'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  ShieldCheck,
  Wallet,
  Scale,
  Target,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Calendar,
} from 'lucide-react';
import { formatAmount } from '@/utils/currency-formatter';
import { RealCapitalMonthMetrics } from '@/utils/real-capital-calculations';
import { cn } from '@/lib/utils';

interface RealCapitalSummaryCardsProps {
  summary: RealCapitalMonthMetrics | null;
  lens: 'planning' | 'historical';
  comparisonMonth?: RealCapitalMonthMetrics | null;
}

function CardInfoPopover({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label={`Explain ${title}`}
          className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
        >
          <HelpCircle className='h-3.5 w-3.5' />
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-72 text-xs space-y-1.5 p-3.5'>
        <p className='font-semibold text-foreground'>{title}</p>
        <p className='text-muted-foreground leading-relaxed'>{description}</p>
      </PopoverContent>
    </Popover>
  );
}

export function RealCapitalSummaryCards({
  summary,
  lens,
  comparisonMonth,
}: RealCapitalSummaryCardsProps) {
  if (!summary) return null;

  const cardClass = 'border border-border bg-card shadow-none rounded-lg';

  const statusBadgeClass =
    summary.status === 'Final'
      ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30'
      : summary.status === 'Preliminary'
        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
        : 'bg-muted text-muted-foreground border-border';

  const realBalance = summary.realBalanceMonthlyMDL;
  const isPositiveBalance = realBalance !== null && realBalance >= 0;

  return (
    <div className='space-y-3'>
      {/* Prominent active-month context bar */}
      <div className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2 text-xs'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='inline-flex items-center gap-1.5 rounded-md bg-background border border-border px-2.5 py-1 font-semibold text-foreground shadow-xs'>
            <Calendar className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0' />
            <span>{summary.monthLabel}</span>
          </span>
          <Badge
            variant='outline'
            className={cn('text-[11px] font-medium px-2 py-0.5', statusBadgeClass)}
          >
            {summary.status}
          </Badge>
          <span className='text-muted-foreground'>
            {summary.status === 'Final'
              ? 'Spending recorded & inflation confirmed'
              : summary.status === 'Preliminary'
                ? 'Confirm inflation in Edit modal to mark Final'
                : 'Waiting for spending'}
          </span>
        </div>

        <span className='inline-flex items-center gap-1.5 text-muted-foreground font-medium tabular-nums'>
          <ShieldCheck className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0' />
          {lens === 'planning'
            ? `Planning forecast (${summary.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)`
            : `Historical rate (${summary.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)`}
        </span>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch'>
        {/* Card 1: Real Balance This Month */}
        <Card className={`${cardClass} flex flex-col`}>
          <CardHeader className='pb-2'>
            <div className='flex items-center justify-between gap-2'>
              <div className='flex items-center gap-1.5'>
                <CardTitle className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Real Balance
                </CardTitle>
                <CardInfoPopover
                  title='Real Balance & Cash Coverage'
                  description='Shows how much purchasing power remains after subtracting inflation reinvestment and your actual spending. Cash coverage (e.g. 1.27x) compares only cash-available income (deposits + rent) to spending — even when cash covers spending, Real Balance can be negative if total return after inflation is lower than spending.'
                />
              </div>
              <Badge
                variant='outline'
                className={cn('text-[10px] font-medium px-2 py-0', statusBadgeClass)}
              >
                {summary.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className='flex-1 flex flex-col justify-between space-y-3'>
            <div>
              {realBalance !== null ? (
                <>
                  <p
                    className={cn(
                      'text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums',
                      isPositiveBalance
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-rose-500',
                    )}
                  >
                    {realBalance > 0 ? '+' : ''}
                    {formatAmount(realBalance, 'MDL')}
                  </p>
                  <p className='text-xs font-medium text-foreground/80 mt-0.5 tabular-nums'>
                    {lens === 'planning'
                      ? `Planning forecast (${summary.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)`
                      : `Month rate (${summary.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)`}
                  </p>
                </>
              ) : (
                <p className='text-lg font-medium text-muted-foreground'>
                  Waiting for spending
                </p>
              )}

              {summary.extraIncomeMDL > 0 &&
                summary.realBalanceWithoutExtraMDL !== null && (
                  <p className='text-xs text-muted-foreground tabular-nums mt-1'>
                    Without extra:{' '}
                    <span className='font-medium text-foreground/80'>
                      {summary.realBalanceWithoutExtraMDL > 0 ? '+' : ''}
                      {formatAmount(summary.realBalanceWithoutExtraMDL, 'MDL')}
                    </span>
                  </p>
                )}

              {comparisonMonth &&
                comparisonMonth.realBalanceMonthlyMDL !== null &&
                Math.abs(
                  comparisonMonth.requiredReinvestmentPctAnnual -
                    summary.requiredReinvestmentPctAnnual,
                ) > 0.01 && (
                  <p className='text-xs text-muted-foreground tabular-nums mt-1'>
                    At {lens === 'planning' ? 'month rate' : 'planning'} (
                    {comparisonMonth.requiredReinvestmentPctAnnual.toFixed(2)}%):{' '}
                    <span
                      className={cn(
                        'font-medium',
                        comparisonMonth.realBalanceMonthlyMDL >= 0
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-rose-500',
                      )}
                    >
                      {comparisonMonth.realBalanceMonthlyMDL > 0 ? '+' : ''}
                      {formatAmount(
                        comparisonMonth.realBalanceMonthlyMDL,
                        'MDL',
                      )}
                    </span>
                  </p>
                )}
            </div>

            {summary.spentTotalMDL !== null && (
              <div className='pt-2.5 border-t border-border/60 text-xs flex items-start gap-1.5'>
                {summary.cashCoversSpending && !isPositiveBalance ? (
                  <>
                    <AlertTriangle className='h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5' />
                    <span className='text-muted-foreground'>
                      Cash covers spending (
                      {summary.cashCoverage !== null
                        ? `${summary.cashCoverage.toFixed(2)}x`
                        : 'YES'}
                      ), but Real Balance is negative.
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className='h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5' />
                    <span className='text-muted-foreground'>
                      Cash coverage:{' '}
                      <span className='font-medium text-foreground tabular-nums'>
                        {summary.cashCoverage !== null
                          ? `${summary.cashCoverage.toFixed(2)}x`
                          : 'N/A'}
                      </span>{' '}
                      ({formatAmount(summary.snapshot.cashIncomeMDL, 'MDL')} cash)
                    </span>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 2: Sustainable Spending */}
        <Card className={`${cardClass} flex flex-col`}>
          <CardHeader className='pb-2'>
            <CardTitle className='flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
              <span className='flex items-center gap-1.5'>
                <span>Sustainable Spending</span>
                <CardInfoPopover
                  title='Sustainable Spending vs Required'
                  description='Required is the monthly portion of total portfolio return that must remain invested so your principal keeps up with expected inflation. Sustainable Spending is the safe monthly amount left over to spend without eroding real purchasing power.'
                />
              </span>
              <Wallet className='h-4 w-4 text-teal-600 dark:text-teal-400' />
            </CardTitle>
          </CardHeader>
          <CardContent className='flex-1 flex flex-col justify-between space-y-3'>
            <div>
              <p
                className={cn(
                  'text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums',
                  summary.isSustainableNegative
                    ? 'text-rose-500'
                    : 'text-foreground',
                )}
              >
                {formatAmount(summary.sustainableSpendingMonthlyMDL, 'MDL')}
              </p>
              {summary.isSustainableNegative && (
                <p className='text-xs text-rose-500 font-medium mt-1'>
                  No sustainable spending (inflation exceeds income)
                </p>
              )}
            </div>

            <div className='pt-2.5 border-t border-border/60 space-y-1 text-xs text-muted-foreground'>
              <div className='flex justify-between gap-2 tabular-nums'>
                <span>Total Income</span>
                <span className='font-medium text-foreground'>
                  {formatAmount(summary.totalMonthlyIncomeMDL, 'MDL')}
                </span>
              </div>
              <div className='flex justify-between gap-2 tabular-nums'>
                <span>
                  Required ({summary.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)
                </span>
                <span className='font-medium text-foreground'>
                  -{formatAmount(summary.requiredReinvestmentMonthlyMDL, 'MDL')}
                </span>
              </div>
              {summary.spentTotalMDL !== null && (
                <div className='flex justify-between gap-2 tabular-nums pt-1 border-t border-border/40'>
                  <span>Actual Spent</span>
                  <span
                    className={cn(
                      'font-semibold',
                      summary.spentTotalMDL <= summary.sustainableSpendingMonthlyMDL
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-rose-500',
                    )}
                  >
                    {formatAmount(summary.spentTotalMDL, 'MDL')}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Real Withdrawal Rate vs Real Return */}
        <Card className={`${cardClass} flex flex-col`}>
          <CardHeader className='pb-2'>
            <CardTitle className='flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
              <span className='flex items-center gap-1.5'>
                <span>Withdrawal vs Real Return</span>
                <CardInfoPopover
                  title='Withdrawal Rate vs Real Return'
                  description='Compares your annualized spending rate (Spent × 12 / Principal) against your real annual yield after inflation. If withdrawal exceeds real return, the difference erodes real capital each year. Coverage measures Spent / Sustainable Spending (100% = break-even).'
                />
              </span>
              <Scale className='h-4 w-4 text-muted-foreground' />
            </CardTitle>
          </CardHeader>
          <CardContent className='flex-1 flex flex-col justify-between space-y-3'>
            <div>
              <div className='flex items-baseline gap-2 tabular-nums'>
                <span
                  className={cn(
                    'text-2xl lg:text-3xl font-semibold tracking-tight',
                    summary.realWithdrawalRateAnnualPct !== null &&
                      summary.realWithdrawalRateAnnualPct > summary.realReturnAnnualPct
                      ? 'text-rose-500'
                      : 'text-teal-600 dark:text-teal-400',
                  )}
                >
                  {summary.realWithdrawalRateAnnualPct !== null
                    ? `${summary.realWithdrawalRateAnnualPct.toFixed(2)}%`
                    : '—'}
                </span>
                <span className='text-xs text-muted-foreground'>vs</span>
                <span
                  className={cn(
                    'text-xl lg:text-2xl font-semibold tracking-tight',
                    summary.realReturnAnnualPct >= 0
                      ? 'text-foreground'
                      : 'text-rose-500',
                  )}
                >
                  {summary.realReturnAnnualPct.toFixed(2)}%
                </span>
              </div>
              {summary.realWithdrawalRateAnnualPct !== null && (
                <p
                  className={cn(
                    'text-xs font-medium mt-1 tabular-nums',
                    summary.realWithdrawalRateAnnualPct >
                      summary.realReturnAnnualPct
                      ? 'text-rose-500'
                      : 'text-teal-600 dark:text-teal-400',
                  )}
                >
                  {summary.realWithdrawalRateAnnualPct >
                  summary.realReturnAnnualPct
                    ? `Eroding real capital by ${(
                        summary.realWithdrawalRateAnnualPct -
                        summary.realReturnAnnualPct
                      ).toFixed(2)}%/yr`
                    : `Real surplus of +${(
                        summary.realReturnAnnualPct -
                        summary.realWithdrawalRateAnnualPct
                      ).toFixed(2)}%/yr`}
                </p>
              )}
            </div>

            <div className='pt-2.5 border-t border-border/60 space-y-1 text-xs text-muted-foreground'>
              <div className='flex justify-between gap-2 tabular-nums'>
                <span>Nominal Yield</span>
                <span className='font-medium text-foreground'>
                  {summary.nominalYieldAnnualPct.toFixed(2)}%
                </span>
              </div>
              <div className='flex justify-between gap-2 tabular-nums'>
                <span>Coverage</span>
                <span className='font-medium text-foreground'>
                  {summary.isSustainableNegative
                    ? 'No sustainable spending'
                    : summary.coveragePct !== null
                      ? `${Math.round(summary.coveragePct)}%`
                      : '—'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Target Principal vs Actual */}
        <Card className={`${cardClass} flex flex-col`}>
          <CardHeader className='pb-2'>
            <CardTitle className='flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
              <span className='flex items-center gap-1.5'>
                <span>Target Principal vs Actual</span>
                <CardInfoPopover
                  title='Target Principal vs Actual'
                  description='Tracks your actual portfolio principal against your baseline principal grown by expected inflation since your first recorded month. In the baseline month Target equals Actual (Gap = 0); in future months a negative gap indicates real erosion.'
                />
              </span>
              <Target className='h-4 w-4 text-muted-foreground' />
            </CardTitle>
          </CardHeader>
          <CardContent className='flex-1 flex flex-col justify-between space-y-3'>
            <div>
              <p className='text-xl lg:text-2xl font-semibold tracking-tight tabular-nums text-foreground'>
                {formatAmount(summary.totalPrincipalMDL, 'MDL')}
              </p>
              <p className='text-xs text-muted-foreground tabular-nums mt-1'>
                Target:{' '}
                <span className='font-medium text-foreground/80'>
                  {summary.targetPrincipalMDL !== null
                    ? formatAmount(summary.targetPrincipalMDL, 'MDL')
                    : 'Not set'}
                </span>
              </p>
            </div>

            <div className='pt-2.5 border-t border-border/60 flex items-center justify-between gap-2 text-xs'>
              <span className='text-muted-foreground'>Real Principal Gap</span>
              {summary.realPrincipalGapMDL !== null ? (
                <span
                  className={cn(
                    'font-semibold tabular-nums',
                    summary.realPrincipalGapMDL >= 0
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-rose-500',
                  )}
                >
                  {summary.realPrincipalGapMDL > 0 ? '+' : ''}
                  {formatAmount(summary.realPrincipalGapMDL, 'MDL')}
                </span>
              ) : (
                <span className='text-muted-foreground'>—</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calculator, HelpCircle, ShieldCheck, TrendingDown } from 'lucide-react';
import { formatAmount } from '@/utils/currency-formatter';
import {
  RealCapitalAverages,
  RealCapitalProjection,
} from '@/utils/real-capital-calculations';
import { cn } from '@/lib/utils';

interface RealCapitalInsightsProps {
  averages: RealCapitalAverages;
  lens: 'planning' | 'historical';
  projection12M: RealCapitalProjection;
  projection3M: RealCapitalProjection;
}

function CoverageCell({
  pct,
  isNoSustainable,
  isBold = false,
}: {
  pct: number | null;
  isNoSustainable: boolean;
  isBold?: boolean;
}) {
  if (isNoSustainable) {
    return (
      <span className='text-right text-xs font-medium text-rose-500'>
        No sustainable
      </span>
    );
  }
  if (pct === null) {
    return (
      <span className='text-right tabular-nums text-muted-foreground'>—</span>
    );
  }
  return (
    <span
      className={cn(
        'text-right tabular-nums',
        isBold ? 'font-semibold' : 'font-medium',
        pct <= 100
          ? 'text-teal-600 dark:text-teal-400'
          : 'text-rose-500',
      )}
    >
      {Math.round(pct)}%
    </span>
  );
}

export function RealCapitalInsights({
  averages,
  lens,
  projection12M,
  projection3M,
}: RealCapitalInsightsProps) {
  const [projWindow, setProjWindow] = useState<'12M' | '3M'>('12M');
  const projection = projWindow === '12M' ? projection12M : projection3M;

  return (
    <div className='grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch'>
      {/* Averages Block */}
      <Card className='border border-border bg-card shadow-none rounded-lg flex flex-col'>
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span className='flex items-center gap-1.5'>
              <span>Rolling Averages</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type='button'
                    aria-label='Explain Rolling Averages'
                    className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                  >
                    <HelpCircle className='h-3.5 w-3.5' />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align='end'
                  className='w-72 text-xs space-y-1.5 p-3.5'
                >
                  <p className='font-semibold text-foreground'>
                    Rolling Averages
                  </p>
                  <p className='text-muted-foreground leading-relaxed'>
                    Smoothed averages across 3, 6, and 12 months. Avg Coverage
                    is computed as total Spent divided by total Sustainable
                    Spending across the whole window (without omitting negative
                    months).
                  </p>
                </PopoverContent>
              </Popover>
            </span>
            <Calculator className='h-5 w-5 text-muted-foreground' />
          </CardTitle>
          <CardDescription>
            {lens === 'planning'
              ? 'Planning forecast view across 3M / 6M / 12M (Coverage = Sum Spent ÷ Sum Sustainable)'
              : 'Historical per-month view across 3M / 6M / 12M (Coverage = Sum Spent ÷ Sum Sustainable)'}
          </CardDescription>
        </CardHeader>
        <CardContent className='flex-1 overflow-x-auto'>
          <div className='min-w-[440px]'>
            <div className='grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-3 border-b border-border/60 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
              <span>Metric</span>
              <span className='text-right'>3 Months</span>
              <span className='text-right'>6 Months</span>
              <span className='text-right'>12 Months</span>
            </div>

            <div className='divide-y divide-border/60 text-sm'>
              <div className='grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-3 py-3 items-center'>
                <span className='font-medium text-foreground'>Avg Spent</span>
                <span className='text-right tabular-nums text-muted-foreground'>
                  {averages.avgSpent3M !== null
                    ? formatAmount(averages.avgSpent3M, 'MDL')
                    : '—'}
                </span>
                <span className='text-right tabular-nums text-muted-foreground'>
                  {averages.avgSpent6M !== null
                    ? formatAmount(averages.avgSpent6M, 'MDL')
                    : '—'}
                </span>
                <span className='text-right font-semibold tabular-nums text-foreground'>
                  {averages.avgSpent12M !== null
                    ? formatAmount(averages.avgSpent12M, 'MDL')
                    : '—'}
                </span>
              </div>

              <div className='grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-3 py-3 items-center'>
                <span className='font-medium text-foreground'>
                  Avg Real Balance
                </span>
                {[
                  averages.avgRealBalance3M,
                  averages.avgRealBalance6M,
                  averages.avgRealBalance12M,
                ].map((val, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'text-right tabular-nums',
                      idx === 2 ? 'font-semibold' : 'font-medium',
                      val !== null && val >= 0
                        ? 'text-teal-600 dark:text-teal-400'
                        : val !== null
                          ? 'text-rose-500'
                          : 'text-muted-foreground',
                    )}
                  >
                    {val !== null
                      ? `${val > 0 ? '+' : ''}${formatAmount(val, 'MDL')}`
                      : '—'}
                  </span>
                ))}
              </div>

              <div className='grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-3 py-3 items-center'>
                <span className='font-medium text-foreground'>Avg Coverage</span>
                <CoverageCell
                  pct={averages.avgCoverage3M}
                  isNoSustainable={averages.avgCoverage3MNoSustainable}
                />
                <CoverageCell
                  pct={averages.avgCoverage6M}
                  isNoSustainable={averages.avgCoverage6MNoSustainable}
                />
                <CoverageCell
                  pct={averages.avgCoverage12M}
                  isNoSustainable={averages.avgCoverage12MNoSustainable}
                  isBold
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Projection Block — ALWAYS on Expected Planning Inflation */}
      <Card className='border border-border bg-card shadow-none rounded-lg flex flex-col'>
        <CardHeader className='space-y-2'>
          <div className='flex items-start justify-between gap-2'>
            <CardTitle className='flex items-center gap-1.5 text-lg font-semibold tracking-tight'>
              <span>Long-Term Real Principal Projection</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type='button'
                    aria-label='Explain Long-Term Projection'
                    className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                  >
                    <HelpCircle className='h-3.5 w-3.5' />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align='end'
                  className='w-72 text-xs space-y-1.5 p-3.5'
                >
                  <p className='font-semibold text-foreground'>
                    Why 12M Smoothed + Expected Inflation?
                  </p>
                  <p className='text-muted-foreground leading-relaxed'>
                    Projecting 30 years from a 3-month trailing CPI spike
                    distorts the trajectory. This card always evaluates your
                    auto portfolio income against your Expected Planning
                    Inflation ({projection.expectedInflationPct.toFixed(2)}%/yr)
                    over a smoothed 12-month horizon (with a 3M toggle for
                    sensitivity).
                  </p>
                </PopoverContent>
              </Popover>
            </CardTitle>

            <div className='flex items-center gap-2 shrink-0'>
              <div className='inline-flex rounded-md border border-border bg-muted/30 p-0.5'>
                <Button
                  type='button'
                  size='sm'
                  variant={projWindow === '12M' ? 'secondary' : 'ghost'}
                  className='h-6 px-2 text-[11px]'
                  onClick={() => setProjWindow('12M')}
                >
                  12M Smoothed
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={projWindow === '3M' ? 'secondary' : 'ghost'}
                  className='h-6 px-2 text-[11px]'
                  onClick={() => setProjWindow('3M')}
                >
                  3M Recent
                </Button>
              </div>
              {projection.isPreservedOrGrowing ? (
                <ShieldCheck className='h-5 w-5 text-teal-600 dark:text-teal-400' />
              ) : (
                <TrendingDown className='h-5 w-5 text-rose-500' />
              )}
            </div>
          </div>
          <CardDescription>
            {projection.hasData
              ? `Based on ${projection.monthsUsedCount}-month average spending, Expected Inflation (${projection.expectedInflationPct.toFixed(2)}%/yr), and auto income only`
              : 'Record at least one month of spending to project real principal trajectory'}
          </CardDescription>
        </CardHeader>
        <CardContent className='flex-1 flex flex-col justify-between space-y-4'>
          {!projection.hasData ? (
            <p className='text-sm text-muted-foreground'>
              No projection available yet.
            </p>
          ) : projection.isPreservedOrGrowing ? (
            <div className='rounded-lg border border-teal-500/30 bg-teal-500/10 p-4 space-y-2'>
              <p className='text-base font-semibold text-teal-600 dark:text-teal-400'>
                Preserved / Growing
              </p>
              <p className='text-xs text-muted-foreground'>
                At {projection.expectedInflationPct.toFixed(2)}%/yr expected
                inflation, your auto portfolio yield covers inflation and your{' '}
                {projection.monthsUsedCount}-month average spending. 100%+ of
                real principal is preserved over 5, 10, 20, and 30 years.
              </p>
            </div>
          ) : (
            <>
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
                <div className='rounded-lg border border-border bg-muted/20 p-3'>
                  <p className='text-[11px] uppercase tracking-wider text-muted-foreground font-medium'>
                    In 5 Years
                  </p>
                  <p className='text-base font-semibold tabular-nums text-foreground mt-1'>
                    {projection.projected5YearsMDL !== null
                      ? formatAmount(projection.projected5YearsMDL, 'MDL')
                      : '—'}
                  </p>
                </div>
                <div className='rounded-lg border border-border bg-muted/20 p-3'>
                  <p className='text-[11px] uppercase tracking-wider text-muted-foreground font-medium'>
                    In 10 Years
                  </p>
                  <p className='text-base font-semibold tabular-nums text-foreground mt-1'>
                    {projection.projected10YearsMDL !== null
                      ? formatAmount(projection.projected10YearsMDL, 'MDL')
                      : '—'}
                  </p>
                </div>
                <div className='rounded-lg border border-border bg-muted/20 p-3'>
                  <p className='text-[11px] uppercase tracking-wider text-muted-foreground font-medium'>
                    In 20 Years
                  </p>
                  <p className='text-base font-semibold tabular-nums text-rose-500 mt-1'>
                    {projection.projected20YearsMDL !== null
                      ? formatAmount(projection.projected20YearsMDL, 'MDL')
                      : '—'}
                  </p>
                </div>
              </div>

              <p className='text-xs text-muted-foreground border-t border-border/60 pt-3'>
                At this pace,{' '}
                {projection.yearsUntilDepletion !== null &&
                projection.yearsUntilDepletion !== undefined ? (
                  <>
                    real principal is depleted in{' '}
                    <span className='font-semibold text-rose-500 tabular-nums'>
                      {projection.yearsUntilDepletion}{' '}
                      {projection.yearsUntilDepletion === 1 ? 'year' : 'years'}
                    </span>{' '}
                  </>
                ) : (
                  <>
                    <span className='font-semibold text-foreground tabular-nums'>
                      {projection.remainingPctAfter30Years?.toFixed(1)}%
                    </span>{' '}
                    of your real principal remains after 30 years{' '}
                  </>
                )}
                (annual erosion rate:{' '}
                <span className='font-medium text-rose-500 tabular-nums'>
                  {((projection.avgAutoErosionRateAnnual ?? 0) * 100).toFixed(2)}%
                </span>
                , calculated using auto income, constant real spending, and{' '}
                {projection.expectedInflationPct.toFixed(2)}% blended inflation).
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

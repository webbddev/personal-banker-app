'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Landmark,
  Home,
  ShieldCheck,
  Briefcase,
  Coins,
  Wallet,
  Percent,
  Calendar,
  Clock,
  BarChart3,
} from 'lucide-react';
import { Investment } from '@/prisma/generated/prisma/client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Item, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item';
import {
  calculateDaysUntilExpiration,
  CurrencyTotals,
} from '@/utils/investment-calculations';
import { formatAmount } from '@/utils/currency-formatter';
import { ExportButton } from './ExportButton';
import { Button } from '@/components/ui/button';

export const description = 'An interactive bar chart of investments';

interface ChartBarInteractiveProps {
  data: Investment[];
  currencyTotals?: CurrencyTotals;
  monthlyReturns?: CurrencyTotals;
}

export function ChartBarInteractive({
  data,
  currencyTotals,
  monthlyReturns,
}: ChartBarInteractiveProps) {
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const chartConfig = {
    investmentAmount: {
      label: 'Active Investment',
      color: '#40C1AC',
    },
    expiringSoon: {
      label: 'Expiring Soon',
      color: '#16a34a',
    },
    expiringIn7Days: {
      label: 'Expiring in 7 Days',
      color: '#eab308',
    },
    expired: {
      label: 'Expired',
      color: '#ef4444',
    },
  } satisfies ChartConfig;

  const {
    chartData,
    hasExpired,
    isExpiringIn7Days,
    isExpiringSoon,
    isActiveInvestment,
  } = React.useMemo(() => {
    let expired = false;
    let expiring7 = false;
    let expiringSoon = false;
    let active = false;

    const mapped = data.map((investment) => {
      const expirationDate = new Date(investment.expirationDate);
      const daysUntilExpiration = calculateDaysUntilExpiration(expirationDate);
      const itemExpired = daysUntilExpiration <= 0;
      const itemExpiring7 =
        daysUntilExpiration > 0 && daysUntilExpiration <= 7;
      const itemExpiringSoon =
        daysUntilExpiration > 0 && daysUntilExpiration <= 30;

      let fill;
      if (itemExpired) {
        fill = 'var(--color-expired)';
        expired = true;
      } else if (itemExpiring7) {
        fill = 'var(--color-expiringIn7Days)';
        expiring7 = true;
      } else if (itemExpiringSoon) {
        fill = 'var(--color-expiringSoon)';
        expiringSoon = true;
      } else {
        fill = 'var(--color-investmentAmount)';
        active = true;
      }

      return {
        ...investment,
        expirationDateFormatted: expirationDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        fill,
      };
    });

    return {
      chartData: mapped,
      hasExpired: expired,
      isExpiringIn7Days: expiring7,
      isExpiringSoon: expiringSoon,
      isActiveInvestment: active,
    };
  }, [data]);

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev === null || prev === chartData.length - 1 ? 0 : prev + 1,
    );
  };

  const handleBack = () => {
    setActiveIndex((prev) =>
      prev === null || prev === 0 ? chartData.length - 1 : prev - 1,
    );
  };

  // ─── Keyboard Navigation ──────────────────────────────────────────
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only navigate if an input element is not focused
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        handleBack();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, chartData.length]);

  const activeItem = activeIndex !== null ? chartData[activeIndex] : null;
  const daysLeft = activeItem
    ? calculateDaysUntilExpiration(new Date(activeItem.expirationDate))
    : 0;
  const isSoon = daysLeft > 0 && daysLeft <= 30;
  const isUrgent = daysLeft > 0 && daysLeft <= 7;

  return (
    <Card className='h-full border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        {/* Changed from flex justify-between to flex-col to stack vertically */}
        <div className='flex flex-col gap-4'>
          <div>
            <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
              <span>Investment Portfolio Overview</span>
              <BarChart3 className='h-5 w-5 text-muted-foreground' />
            </CardTitle>
            <CardDescription>
              Each bar represents an investment, ordered by expiration date
            </CardDescription>
          </div>

          {/* Export Button container placed under description */}
          {/* w-full for mobile, sm:w-fit for desktop to avoid over-stretching */}
          <div className='w-full sm:w-fit'>
            <ExportButton
              investments={data}
              currencyTotals={currencyTotals}
              monthlyReturns={monthlyReturns}
              filename='investment-portfolio'
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className='aspect-auto h-[250px] md:h-[300px] lg:h-[350px] 2xl:h-[600px] w-full'
        >
          <BarChart
            accessibilityLayer
            data={chartData}
            margin={{
              top: 20,
              right: 40,
              bottom: 20,
              left: 10,
            }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey='expirationDateFormatted'
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              dataKey='investmentAmount'
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => `${value.toLocaleString()}`}
            />

            <Bar dataKey='investmentAmount' radius={4}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.fill}
                  onClick={() => setActiveIndex(index)}
                  className='cursor-pointer hover:opacity-80 transition-opacity'
                  opacity={
                    activeIndex === null || activeIndex === index ? 1 : 0.6
                  }
                  stroke={
                    activeIndex === index ? 'hsl(var(--foreground))' : 'none'
                  }
                  strokeWidth={activeIndex === index ? 2 : 0}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>

        {/* Mobile-friendly Navigation Arrows - Positioned right under the chart */}
        <div className='flex justify-center items-center gap-6 mt-4 mb-2'>
          <Button
            variant='outline'
            size='icon'
            onClick={handleBack}
            className='h-10 w-10 sm:h-11 sm:w-11 rounded-full border-border shadow-none transition-colors active:scale-95'
            aria-label='Previous investment'
          >
            <ChevronLeft className='h-5 w-5' />
          </Button>
          <div className='flex flex-col items-center min-w-[80px]'>
            <span className='text-[11px] font-medium text-muted-foreground uppercase tracking-wider'>
              Navigation
            </span>
            <span className='text-sm font-semibold tabular-nums'>
              {activeIndex !== null
                ? `${activeIndex + 1} / ${chartData.length}`
                : '- / -'}
            </span>
          </div>
          <Button
            variant='outline'
            size='icon'
            onClick={handleNext}
            className='h-10 w-10 sm:h-11 sm:w-11 rounded-full border-border shadow-none transition-colors active:scale-95'
            aria-label='Next investment'
          >
            <ChevronRight className='h-5 w-5' />
          </Button>
        </div>

        {/* Selected Investment Detail Card — Sidebar Accent */}
        <div
          className={cn(
            'mt-4 rounded-lg border border-border bg-card p-4 transition-all duration-300 border-l-4 max-w-[500px] mx-auto',
            activeIndex !== null
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2 pointer-events-none h-0 p-0 overflow-hidden border-l-0',
            daysLeft <= 0
              ? 'border-l-red-500'
              : isUrgent
                ? 'border-l-yellow-500'
                : isSoon
                  ? 'border-l-emerald-600'
                  : 'border-l-teal-500',
          )}
        >
          {activeIndex !== null && chartData[activeIndex] && (
            <div className='flex flex-col gap-3'>
              {/* Top Row: Eyebrow + Expiry Badge */}
              <div className='flex items-center justify-between gap-4'>
                <p className='text-[11px] font-medium text-muted-foreground uppercase tracking-wider'>
                  Selected Investment
                </p>
                <span
                  className={cn(
                    'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums',
                    daysLeft <= 0
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      : isUrgent
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                        : isSoon
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                          : 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
                  )}
                >
                  {daysLeft <= 0
                    ? 'Expired'
                    : `Expiring in ${daysLeft} Day${daysLeft === 1 ? '' : 's'}`}
                </span>
              </div>

              {/* Bottom Split: Institution (left) + Metrics (right) */}
              <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
                <div className='min-w-0 flex-1'>
                  <h3 className='text-lg font-semibold text-foreground whitespace-nowrap flex items-center gap-2'>
                    {(() => {
                      const iconProps = {
                        className: 'h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400',
                      };
                      switch (chartData[activeIndex].investmentType) {
                        case 'bankDeposit':
                          return <Landmark {...iconProps} />;
                        case 'realEstate':
                          return <Home {...iconProps} />;
                        case 'governmentBond':
                          return <ShieldCheck {...iconProps} />;
                        case 'corporateBond':
                          return <Briefcase {...iconProps} />;
                        default:
                          return <Coins {...iconProps} />;
                      }
                    })()}
                    <span>{chartData[activeIndex].organisationName}</span>
                  </h3>
                  {chartData[activeIndex].relatedData && (
                    <p className='text-xs text-muted-foreground mt-0.5 whitespace-nowrap'>
                      {chartData[activeIndex].relatedData}
                    </p>
                  )}
                </div>

                {/* Right: Compact Key-Value Stack */}
                <div className='ml-auto sm:ml-0 w-fit sm:w-auto sm:border-l sm:border-border/60 sm:pl-4 space-y-1.5 text-sm sm:min-w-[180px]'>
                  <div className='flex items-center justify-between gap-4'>
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground shrink-0'>
                      <Wallet className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400' />
                      Amount
                    </span>
                    <span className='font-semibold text-foreground tabular-nums whitespace-nowrap'>
                      {formatAmount(
                        Number(chartData[activeIndex].investmentAmount),
                        chartData[activeIndex].currency as string,
                      )}
                    </span>
                  </div>
                  <div className='flex items-center justify-between gap-4'>
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground shrink-0'>
                      <Percent className='h-3.5 w-3.5' />
                      Rate
                    </span>
                    <span className='font-semibold text-foreground tabular-nums whitespace-nowrap'>
                      {chartData[activeIndex].interestRate}%
                    </span>
                  </div>
                  <div className='flex items-center justify-between gap-4'>
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground shrink-0'>
                      <Calendar className='h-3.5 w-3.5' />
                      Expires
                    </span>
                    <span className='font-medium text-foreground tabular-nums whitespace-nowrap'>
                      {chartData[activeIndex].expirationDateFormatted}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* --------------- */}

        <div className='mx-auto mt-2 flex justify-center flex-wrap gap-y-0'>
          {hasExpired && (
            <Item variant='default' size='xs'>
              <ItemMedia>
                <div
                  className='h-3 w-3 rounded-sm'
                  style={{ backgroundColor: '#ef4444' }}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className='text-xs lg:text-sm'>Expired</ItemTitle>
              </ItemContent> 
            </Item>
          )}
          {isExpiringIn7Days && (
            <Item variant='default' size='xs'>
              <ItemMedia>
                <div
                  className='h-3 w-3 rounded-sm'
                  style={{ backgroundColor: '#eab308' }}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className='text-xs lg:text-sm'>
                  Expiring in 7 Days
                </ItemTitle>
              </ItemContent>
            </Item>
          )}
          {isExpiringSoon && (
            <Item variant='default' size='xs'>
              <ItemMedia>
                <div
                  className='h-3 w-3 rounded-sm'
                  style={{ backgroundColor: '#16a34a' }}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className='text-xs lg:text-sm'>
                  Expiring in 30 Days
                </ItemTitle>
              </ItemContent>
            </Item>
          )}
          {isActiveInvestment && (
            <Item variant='default' size='xs'>
              <ItemMedia>
                <div
                  className='h-3 w-3 rounded-sm'
                  style={{ backgroundColor: '#40C1AC' }}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className='text-xs lg:text-sm'>
                  Active Investments
                </ItemTitle>
              </ItemContent>
            </Item>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  TrendingUp,
  AlertTriangle,
  PieChart,
  CalendarClock,
  CalendarCheck2,
  ChevronDown,
  Landmark,
  Home,
  ShieldCheck,
  Briefcase,
  Coins,
  BarChart3,
} from 'lucide-react';
import {
  CurrencyTotals,
  MonthlyReturnsByInvestmentType,
  AverageInterestRatesByType,
  getExpiredInvestments,
  getInvestmentsExpiringIn7Days,
  getInvestmentsExpiringIn30Days,
  calculateDaysUntilExpiration,
  calculateConvertedTotalsByType,
} from '@/utils/investment-calculations';
import {
  formatAmount,
  ExchangeRates,
  convertCurrency,
} from '@/utils/currency-formatter';
// import { Investment } from '@prisma/client';
import { Investment } from '@/prisma/generated/prisma/client';
import { investmentTypeOptions } from '@/utils/investment-constants';
import { SendEmailReminderButton } from './SendEmailReminderButton';
import { SendTelegramReminderButton } from './SendTelegramReminderButton';

interface SectionCardsProps {
  monthlyReturns: CurrencyTotals;
  totalMonthlyRevenue: number;
  totalInvestments: number;
  expiringIn7Days: Investment[];
  expiringIn30Days: Investment[];
  monthlyReturnsByType: MonthlyReturnsByInvestmentType;
  totalInvestedByType: MonthlyReturnsByInvestmentType;
  expiredInvestments: Investment[];
  allInvestments?: Investment[];
  averageInterestRatesByType: AverageInterestRatesByType;
  exchangeRates: ExchangeRates;
}

const getInvestmentTypeLabel = (typeValue: string) => {
  const option = investmentTypeOptions.find((opt) => opt.value === typeValue);
  return option ? option.label : typeValue;
};

// Colors for our distribution chart
const CHART_COLORS = [
  { bg: 'bg-teal-600', text: 'text-teal-600 dark:text-teal-400' },
  { bg: 'bg-amber-600', text: 'text-amber-600 dark:text-amber-400' },
  { bg: 'bg-stone-500', text: 'text-stone-600 dark:text-stone-400' },
  { bg: 'bg-yellow-600', text: 'text-yellow-600 dark:text-yellow-400' },
  { bg: 'bg-rose-500', text: 'text-rose-500 dark:text-rose-400' },
  { bg: 'bg-cyan-600', text: 'text-cyan-600 dark:text-cyan-400' },
];

export function SectionCards({
  monthlyReturns,
  totalMonthlyRevenue,
  totalInvestments,
  expiringIn7Days: server7Days,
  expiringIn30Days: server30Days,
  monthlyReturnsByType,
  totalInvestedByType,
  expiredInvestments: serverExpired,
  allInvestments = [],
  averageInterestRatesByType,
  exchangeRates,
}: SectionCardsProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Recalculate these on the client to use the browser's timezone
  const localExpired = useMemo(
    () => getExpiredInvestments(allInvestments),
    [allInvestments],
  );
  const local7Days = useMemo(
    () => getInvestmentsExpiringIn7Days(allInvestments),
    [allInvestments],
  );
  const local30Days = useMemo(
    () => getInvestmentsExpiringIn30Days(allInvestments),
    [allInvestments],
  );

  // Use local versions when mounted, fallback to server props during SSR
  const currentExpired = mounted ? localExpired : serverExpired;
  const current7Days = mounted ? local7Days : server7Days;
  const current30Days = mounted ? local30Days : server30Days;

  // Sort investments chronologically (nearest maturity first)
  const sortedExpired = [...currentExpired].sort(
    (a, b) =>
      new Date(a.expirationDate).getTime() -
      new Date(b.expirationDate).getTime(),
  );
  const upcomingInvestments = [...current7Days, ...current30Days].sort(
    (a, b) =>
      new Date(a.expirationDate).getTime() -
      new Date(b.expirationDate).getTime(),
  );

  const cardClassName = 'border border-border bg-card shadow-none rounded-lg';

  // Pre-calculate breakdown data for the unified chart
  const sortedBreakdownData = Object.entries(
    calculateConvertedTotalsByType(monthlyReturnsByType, 'MDL', exchangeRates),
  )
    .filter(([, data]) => data.total > 0)
    .sort((a, b) => b[1].total - a[1].total);

  return (
    <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6 items-stretch'>
      {/* Card 1 - Monthly Revenue */}
      <Card
        className={`${cardClassName} md:col-span-2 xl:col-span-4 h-full flex flex-col`}
      >
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span>Monthly Revenue</span>
            <TrendingUp className='h-5 w-5 text-teal-600 dark:text-teal-400' />
          </CardTitle>
          <CardDescription>Total earnings this month</CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div>
            <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1'>
              Total (MDL Equivalent)
            </p>
            <p className='text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
              {formatAmount(totalMonthlyRevenue, 'MDL')}
            </p>
            <div className='mt-4 pt-3 border-t border-border/60'>
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5'>
                Equivalents
              </p>
              <div className='flex flex-wrap gap-x-3 gap-y-1'>
                {(['EUR', 'USD', 'GBP'] as const).map((currency) => (
                  <span
                    key={currency}
                    className='text-[11px] tabular-nums text-muted-foreground'
                    title={`${currency} Equivalent`}
                  >
                    <span className='opacity-70 mr-1'>{currency}</span>
                    <span className='font-medium text-foreground/80'>
                      {formatAmount(
                        convertCurrency(
                          totalMonthlyRevenue,
                          'MDL',
                          currency,
                          exchangeRates,
                        ),
                        currency,
                      )}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className='pt-3 border-t border-border/60 flex items-start justify-between gap-3'>
            <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground pt-0.5'>
              Returns by Currency
            </p>
            <div className='flex flex-col items-end gap-1 shrink-0'>
              {Object.entries(monthlyReturns)
                .filter(([, amount]) => amount > 0)
                .map(([currency, amount]) => (
                  <div
                    key={currency}
                    className='flex items-baseline justify-end gap-2.5 tabular-nums'
                  >
                    <span className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                      {currency}
                    </span>
                    <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-teal-600 dark:text-teal-400'>
                      +{formatAmount(amount, currency)}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* OPTION 3: Circular Progress Rings UI */}
          {sortedBreakdownData.length > 0 && (
            <div className='mt-3 pt-3 border-t border-border/60'>
              <div className='flex items-center justify-between mb-2'>
                <p className='text-[11px] uppercase tracking-wider text-muted-foreground font-medium'>
                  Returns Distribution
                </p>
                <PieChart className='h-3.5 w-3.5 text-muted-foreground' />
              </div>

              <div className='divide-y divide-border/60'>
                {sortedBreakdownData.map(([type, data], i) => {
                  const percentage =
                    totalMonthlyRevenue > 0
                      ? Math.round((data.total / totalMonthlyRevenue) * 100)
                      : 0;

                  const colors = CHART_COLORS[i % CHART_COLORS.length];
                  const breakdownEntries = Object.entries(
                    data.breakdown,
                  ).filter(([, amt]) => amt > 0);

                  // Math for the SVG circle stroke
                  const radius = 15;
                  const circumference = 2 * Math.PI * radius;
                  const strokeDashoffset =
                    circumference - (percentage / 100) * circumference;

                  return (
                    <div
                      key={type}
                      className='flex items-start gap-3 py-2.5 first:pt-0 last:pb-0'
                    >
                      {/* Circular Progress Indicator */}
                      <div className='relative flex items-center justify-center shrink-0 w-10 h-10'>
                        <svg className='w-10 h-10 transform -rotate-90'>
                          <circle
                            cx='20'
                            cy='20'
                            r={radius}
                            stroke='currentColor'
                            strokeWidth='3'
                            fill='transparent'
                            className='text-muted'
                          />
                          <circle
                            cx='20'
                            cy='20'
                            r={radius}
                            stroke='currentColor'
                            strokeWidth='3'
                            fill='transparent'
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap='round'
                            className={`${colors.text} transition-all duration-1000 ease-out`}
                          />
                        </svg>
                        <span className='absolute text-[9px] font-semibold tabular-nums text-foreground'>
                          {percentage}%
                        </span>
                      </div>

                      {/* Content */}
                      <div className='flex-1 flex items-start justify-between gap-3 min-h-[40px] pt-2'>
                        <span className='text-sm font-medium text-foreground leading-tight'>
                          {getInvestmentTypeLabel(type)}
                        </span>

                        <div className='flex flex-col items-end gap-1 shrink-0'>
                          {breakdownEntries.map(([currency, amount]) => (
                            <div
                              key={`${type}-${currency}`}
                              className='flex items-baseline justify-end gap-2.5 tabular-nums'
                            >
                              <span className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                                {currency}
                              </span>
                              <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-teal-600 dark:text-teal-400'>
                                +{formatAmount(amount, currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 2 - Upcoming Maturities */}
      <Card
        className={`${cardClassName} md:col-span-1 xl:col-span-4 h-full flex flex-col`}
      >
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span>Upcoming Maturities</span>
            <CalendarClock className='h-5 w-5 text-muted-foreground' />
          </CardTitle>
          <CardDescription>Current portfolio status</CardDescription>
        </CardHeader>

        <CardContent className='space-y-4 flex-1 flex flex-col'>
          <div className='grid grid-cols-2 gap-3 border-b border-border/60 pb-4'>
            <div className='min-w-0'>
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5'>
                <BarChart3 className='h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400' />
                <span>Total investments</span>
              </p>
              <p className='text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
                {totalInvestments}
              </p>
            </div>
            <div className='min-w-0'>
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5'>
                <CalendarClock className='h-3.5 w-3.5 shrink-0 text-yellow-700 dark:text-yellow-400' />
                <span>Expiring in 30 days</span>
              </p>
              <p className='text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
                {upcomingInvestments.length}
              </p>
            </div>
          </div>

          <div>
            <div className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 border-b border-border/60 px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
              <span>Instrument</span>
              <span className='text-right'>Principal</span>
              <span className='text-right'>Maturity</span>
            </div>

            {upcomingInvestments.length > 0 ? (
              <div className='overflow-hidden rounded-b-lg border-x border-b border-border/60'>
                {upcomingInvestments.map((investment, index) => {
                  const daysUntilMaturity = mounted
                    ? Math.max(
                        0,
                        calculateDaysUntilExpiration(investment.expirationDate),
                      )
                    : null;
                  const isUrgent7Days =
                    daysUntilMaturity !== null
                      ? daysUntilMaturity <= 7
                      : current7Days.some((item) => item.id === investment.id);

                  return (
                    <div
                      key={investment.id}
                      className={`grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 px-2 py-2 ${
                        isUrgent7Days
                          ? index % 2 === 0
                            ? 'bg-yellow-50/80 dark:bg-yellow-950/25'
                            : 'bg-yellow-50/40 dark:bg-yellow-950/15'
                          : index % 2 === 0
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                            : 'bg-emerald-50/40 dark:bg-emerald-950/15'
                      } ${
                        index > 0
                          ? isUrgent7Days
                            ? 'border-t border-yellow-200/60 dark:border-yellow-900/40'
                            : 'border-t border-emerald-200/60 dark:border-emerald-900/40'
                          : ''
                      }`}
                    >
                      <div className='min-w-0'>
                        <p className='break-words text-xs lg:text-sm font-medium text-foreground'>
                          {investment.organisationName}
                        </p>
                        <p className='break-words text-xs text-muted-foreground'>
                          {getInvestmentTypeLabel(investment.investmentType)}
                        </p>
                      </div>
                      <p className='min-w-0 break-words text-right text-xs lg:text-sm font-medium tabular-nums text-foreground'>
                        {formatAmount(
                          investment.investmentAmount,
                          investment.currency,
                        )}
                      </p>
                      <div className='min-w-0 text-right'>
                        <p
                          className={`flex items-start justify-end gap-1 break-words text-xs lg:text-sm font-medium tabular-nums ${
                            isUrgent7Days
                              ? 'text-yellow-800 dark:text-yellow-300'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <CalendarCheck2 className='mt-0.5 h-3 w-3 shrink-0' />
                          <span>
                            {mounted
                              ? new Date(
                                  investment.expirationDate,
                                ).toLocaleDateString('en-GB')
                              : ''}
                          </span>
                        </p>
                        {daysUntilMaturity !== null && (
                          <p
                            className={`text-xs tabular-nums ${
                              isUrgent7Days
                                ? 'text-yellow-700 dark:text-yellow-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {daysUntilMaturity}d left
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className='rounded-b-lg bg-muted/30 px-3 py-4 text-sm text-muted-foreground'>
                All clear. No instruments are maturing in the next 30 days.
              </p>
            )}
          </div>

          {sortedExpired.length > 0 && (
            <details className='group rounded-lg border border-border px-3 py-2 bg-card'>
              <summary className='flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-destructive'>
                <AlertTriangle className='h-3.5 w-3.5 shrink-0' />
                <span>Expired instruments</span>
                <span className='ml-auto text-sm font-semibold tabular-nums'>
                  {sortedExpired.length}
                </span>
                <ChevronDown className='h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180' />
              </summary>
              <div className='mt-2 space-y-2'>
                <div className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] gap-1 border-b border-border/60 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  <span>Instrument</span>
                  <span className='text-right'>Principal</span>
                  <span className='text-right'>Maturity</span>
                </div>
                {sortedExpired.map((investment) => (
                  <div
                    key={investment.id}
                    className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 border-t border-border/60 pt-2 text-xs lg:text-sm'
                  >
                    <div className='min-w-0'>
                      <p className='break-words font-medium'>
                        {investment.organisationName}
                      </p>
                      <p className='break-words text-muted-foreground'>
                        {getInvestmentTypeLabel(investment.investmentType)}
                      </p>
                    </div>
                    <p className='min-w-0 break-words text-right tabular-nums'>
                      {formatAmount(
                        investment.investmentAmount,
                        investment.currency,
                      )}
                    </p>
                    <p className='break-words text-right tabular-nums text-muted-foreground'>
                      {mounted
                        ? new Date(
                            investment.expirationDate,
                          ).toLocaleDateString('en-GB')
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            </details>
          )}

          {upcomingInvestments.length > 0 && (
            <div className='mt-auto flex flex-col gap-2 border-t border-border/60 pt-4 [&_button]:w-full'>
              <SendEmailReminderButton />
              <SendTelegramReminderButton />
            </div>
          )}
        </CardContent>
      </Card>
      {/* Card 3 - Revenue by Type */}
      <Card
        className={`${cardClassName} md:col-span-1 xl:col-span-4 h-full flex flex-col`}
      >
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span>Revenue by Type</span>
            <PieChart className='h-5 w-5 text-muted-foreground' />
          </CardTitle>
          <CardDescription>
            Monthly income from different investment types
          </CardDescription>
        </CardHeader>
        <CardContent>
          {Object.keys(monthlyReturnsByType).length > 0 ? (
            <div className='divide-y divide-border/60'>
              {(() => {
                // Accent color per type, cycled if there are more types than colors
                const TYPE_COLORS = [
                  'hsl(174 72% 40%)', // teal
                  'hsl(217 91% 60%)', // blue
                  'hsl(262 83% 65%)', // violet
                  'hsl(24 95% 55%)', // orange
                  'hsl(330 80% 60%)', // pink
                ];

                // Merge keys from both totalInvestedByType and monthlyReturnsByType
                // so real estate with investmentAmount=0 still shows returns
                const allTypes = Array.from(
                  new Set([
                    ...Object.keys(totalInvestedByType),
                    ...Object.keys(monthlyReturnsByType),
                  ]),
                );
                const totalsByCurrency: CurrencyTotals = {
                  MDL: 0,
                  EUR: 0,
                  GBP: 0,
                  USD: 0,
                };
                allTypes.forEach((type) => {
                  const investedTotals = totalInvestedByType[type];
                  if (!investedTotals) return;
                  (
                    Object.keys(totalsByCurrency) as (keyof CurrencyTotals)[]
                  ).forEach((currency) => {
                    totalsByCurrency[currency] += investedTotals[currency] || 0;
                  });
                });
                const totalCurrencies = Object.entries(totalsByCurrency).filter(
                  ([, amount]) => amount > 0,
                );

                return (
                  <>
                    {allTypes.map((type, index) => {
                  const investedTotals = totalInvestedByType[type] || {
                    MDL: 0,
                    EUR: 0,
                    GBP: 0,
                    USD: 0,
                  };
                  const returnTotals = monthlyReturnsByType[type] || {
                    MDL: 0,
                    EUR: 0,
                    GBP: 0,
                    USD: 0,
                  };
                  // Merge currencies: show if either invested > 0 or return > 0
                  const allCurrencies = Array.from(
                    new Set([
                      ...Object.keys(investedTotals),
                      ...Object.keys(returnTotals),
                    ]),
                  ).filter(
                    (currency) =>
                      (investedTotals as any)[currency] > 0 ||
                      (returnTotals as any)[currency] > 0,
                  );
                  if (allCurrencies.length === 0) return null;
                  const positionCount = allInvestments.filter(
                    (investment) => investment.investmentType === type,
                  ).length;
                  return (
                    <div key={type} className='py-3 first:pt-0 last:pb-0'>
                      {/* Type header: icon + label + position count */}
                      <div className='flex items-baseline justify-between gap-2'>
                        <div className='flex items-center gap-2'>
                          {(() => {
                            const color = TYPE_COLORS[index % TYPE_COLORS.length];
                            const iconProps = {
                              className: 'h-4 w-4 shrink-0',
                              style: { color },
                            };
                            switch (type) {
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
                          <h3 className='text-sm font-medium text-foreground'>
                            {getInvestmentTypeLabel(type)}
                          </h3>
                        </div>
                        <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground tabular-nums'>
                          {positionCount}{' '}
                          {positionCount === 1 ? 'position' : 'positions'}
                        </span>
                      </div>

                      {/* Currency rows */}
                      <div className='mt-2 ml-5 space-y-1.5'>
                        {allCurrencies.map((currency) => {
                          const investedAmount =
                            (investedTotals as any)[currency] || 0;
                          const returnAmount =
                            (returnTotals as any)[currency] || 0;
                          const avgRate =
                            averageInterestRatesByType[type]?.[currency];
                          return (
                            <div
                              key={currency}
                              className='flex items-start gap-3'
                            >
                              {/* Currency shown once, as a leading row label */}
                              <span className='mt-0.5 w-9 shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                                {currency}
                              </span>

                              <div className='min-w-0 flex-1 space-y-1'>
                                {/* Total Invested Row — only if invested > 0 */}
                                {investedAmount > 0 && (
                                  <div className='flex items-baseline justify-between gap-3'>
                                    <span className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                                      Invested
                                    </span>
                                    <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-foreground tabular-nums'>
                                      {formatAmount(investedAmount, currency)}
                                    </span>
                                  </div>
                                )}

                                {/* Yield Row (if applicable) */}
                                {returnAmount > 0 && (
                                  <div className='flex items-baseline justify-between gap-3'>
                                    <span className='flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                                      Yield
                                      {avgRate !== undefined && (
                                        <span className='text-teal-600 tabular-nums dark:text-teal-400'>
                                          · avg {avgRate.toFixed(2)}%
                                        </span>
                                      )}
                                    </span>
                                    <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-teal-600 tabular-nums dark:text-teal-400'>
                                      +{formatAmount(returnAmount, currency)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                    })}
                    {totalCurrencies.length > 0 && (
                      <div className='flex items-baseline justify-between gap-3 pt-3'>
                        <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                          Total Investments
                        </span>
                        <div className='flex flex-col items-end gap-1 tabular-nums'>
                          {totalCurrencies.map(([currency, amount]) => (
                            <div
                              key={currency}
                              className='flex items-baseline justify-end gap-2.5'
                            >
                              <span className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                                {currency}
                              </span>
                              <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-foreground'>
                                {formatAmount(amount, currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          ) : (
            <p className='text-center text-sm text-muted-foreground'>
              No revenue data by type
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

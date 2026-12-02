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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  TrendingUp,
  AlertTriangle,
  PieChart,
  CalendarClock,
  CalendarCheck2,
  ChevronDown,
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
  { bg: 'bg-blue-500', text: 'text-blue-500' },
  { bg: 'bg-emerald-500', text: 'text-emerald-500' },
  { bg: 'bg-violet-500', text: 'text-violet-500' },
  { bg: 'bg-amber-500', text: 'text-amber-500' },
  { bg: 'bg-rose-500', text: 'text-rose-500' },
  { bg: 'bg-cyan-500', text: 'text-cyan-500' },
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

  const cardClassName =
    'group relative overflow-hidden hover:shadow-lg transition-shadow duration-300';
  const hoverEffect =
    'absolute inset-0 bg-gradient-to-r from-blue-100 to-blue-200 dark:from-purple-600 dark:to-indigo-600 opacity-0 group-hover:opacity-10 transition-opacity duration-300 pointer-events-none';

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
        <div className={hoverEffect} />
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-xl lg:text-2xl'>
            <span>Monthly Revenue</span>
            <TrendingUp className='h-6 w-6 text-[#2F7A4D] dark:text-green-500' />
          </CardTitle>
          <CardDescription className='lg:text-base'>
            Total earnings this month
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div>
            <p className='text-xs lg:text-sm text-gray-500 uppercase mb-1 lg:mb-3'>
              Total (MDL Equivalent)
            </p>
            <p className='text-2xl lg:text-3xl font-bold'>
              {formatAmount(totalMonthlyRevenue, 'MDL')}
            </p>
            <div className='flex flex-wrap items-center gap-2 mt-3.5'>
              <span className='text-[10px] uppercase tracking-wider text-gray-400 font-semibold'>
                Equivalents:
              </span>
              <div className='flex flex-wrap gap-1.5'>
                {(['EUR', 'USD', 'GBP'] as const).map((currency) => (
                  <div
                    key={currency}
                    className='inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] text-gray-500 font-medium border border-gray-200/60 dark:border-gray-700/60'
                    title={`${currency} Equivalent`}
                  >
                    <span>{currency}</span>
                    <span className='text-gray-400'>≈</span>
                    <span className='text-gray-800 dark:text-gray-200 font-semibold'>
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
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className='space-y-1'>
            {Object.entries(monthlyReturns)
              .filter(([, amount]) => amount > 0)
              .map(([currency, amount]) => (
                <div
                  key={currency}
                  className='flex justify-between items-center'
                >
                  <span className='text-sm text-muted-foreground'>{`Returns in ${currency}`}</span>
                  <span className='text-sm font-semibold tracking-tight text-[#2F7A4D] dark:text-green-400'>
                    + {formatAmount(amount, currency)}
                  </span>
                </div>
              ))}
          </div>

          {/* OPTION 3: Circular Progress Rings UI */}
          {sortedBreakdownData.length > 0 && (
            <div className='mt-3 pt-3 border-t border-gray-100 dark:border-gray-800/50'>
              <div className='flex items-center justify-between mb-2'>
                <p className='text-xs uppercase tracking-wider text-gray-500 font-semibold'>
                  Returns Distribution
                </p>
                <PieChart className='h-3.5 w-3.5 text-gray-400' />
              </div>

              <div className='space-y-1'>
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
                    <div key={type} className='flex items-start gap-3'>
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
                            className='text-gray-100 dark:text-gray-800'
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
                        <span className='absolute text-[9px] font-bold text-gray-700 dark:text-gray-300'>
                          {percentage}%
                        </span>
                      </div>

                      {/* Content */}
                      <div className='flex-1 flex flex-col justify-center min-h-[40px] gap-0.5'>
                        {breakdownEntries.map(([currency, amount], index) => (
                          <div
                            key={`${type}-${currency}`}
                            className='flex items-center justify-between'
                          >
                            <div className='flex items-center gap-2'>
                              <span
                                className={`text-sm ${index === 0 ? 'text-gray-800 dark:text-gray-200 font-medium' : 'text-gray-400'}`}
                              >
                                {index === 0
                                  ? getInvestmentTypeLabel(type)
                                  : '↳'}
                              </span>
                              {breakdownEntries.length > 1 && (
                                <span className='rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 px-1 py-0.5 text-[9px] font-medium text-gray-500'>
                                  {currency}
                                </span>
                              )}
                            </div>

                            <span
                              className={`text-sm tracking-tight ${index === 0 ? 'font-semibold text-[#2F7A4D] dark:text-green-400' : 'font-medium text-[#3A7A52] dark:text-green-400/80'}`}
                            >
                              +{formatAmount(amount, currency)}
                            </span>
                          </div>
                        ))}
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
        <div className={hoverEffect} />
        <CardHeader>
          <CardTitle className='text-xl lg:text-2xl'>
            Upcoming Maturities
          </CardTitle>
          <CardDescription className='lg:text-base'>
            Current portfolio status
          </CardDescription>
        </CardHeader>

        <CardContent className='space-y-4 flex-1 flex flex-col'>
          <div className='grid grid-cols-2 gap-3 border-b border-gray-200 pb-4 dark:border-gray-800'>
            <div className='min-w-0'>
              <p className='text-xs lg:text-sm text-gray-500 uppercase mb-1 lg:mb-3'>
                Total investments
              </p>
              <p className='text-2xl lg:text-3xl font-bold'>
                {totalInvestments}
              </p>
            </div>
            <div className='min-w-0'>
              <p className='text-xs lg:text-sm text-gray-500 uppercase mb-1 lg:mb-3 flex items-center gap-2'>
                <CalendarClock className='h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400' />
                <span>Expiring in 30 days</span>
              </p>
              <p className='text-2xl lg:text-3xl font-bold'>
                {upcomingInvestments.length}
              </p>
            </div>
          </div>

          <div>
            <div className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 border-b border-gray-200 px-1 text-xs lg:text-sm font-medium text-muted-foreground dark:border-gray-800'>
              <span>Instrument</span>
              <span className='text-right'>Principal</span>
              <span className='text-right'>Maturity</span>
            </div>

            {upcomingInvestments.length > 0 ? (
              <div className='overflow-hidden rounded-b-lg'>
                {upcomingInvestments.map((investment, index) => {
                  const daysUntilMaturity = mounted
                    ? Math.max(
                        0,
                        calculateDaysUntilExpiration(investment.expirationDate),
                      )
                    : null;

                  return (
                    <div
                      key={investment.id}
                      className={`grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 px-1 py-2 ${
                        index % 2 === 0
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
                          : 'bg-emerald-50/40 dark:bg-emerald-950/20'
                      } ${index > 0 ? 'border-t border-emerald-100 dark:border-emerald-900/50' : ''}`}
                    >
                      <div className='min-w-0'>
                        <p className='break-words text-xs lg:text-sm font-medium'>
                          {investment.organisationName}
                        </p>
                        <p className='break-words text-xs lg:text-sm text-muted-foreground'>
                          {getInvestmentTypeLabel(investment.investmentType)}
                        </p>
                      </div>
                      <p className='min-w-0 break-words text-right text-xs lg:text-sm'>
                        {formatAmount(
                          investment.investmentAmount,
                          investment.currency,
                        )}
                      </p>
                      <div className='min-w-0 text-right'>
                        <p className='flex items-start justify-end gap-1 break-words text-xs lg:text-sm text-emerald-700 dark:text-emerald-400'>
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
                          <p className='text-xs lg:text-sm text-emerald-600 dark:text-emerald-400'>
                            {daysUntilMaturity}d left
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className='rounded-b-lg bg-slate-50 px-2 py-4 text-gray-500 lg:text-base dark:bg-slate-800 dark:text-slate-300'>
                All clear. No instruments are maturing in the next 30 days.
              </p>
            )}
          </div>

          {sortedExpired.length > 0 && (
            <details className='group rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700'>
              <summary className='flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-red-600 lg:text-base'>
                <AlertTriangle className='h-3 w-3 shrink-0' />
                <span>Expired instruments</span>
                <span className='ml-auto text-sm font-semibold lg:text-base'>
                  {sortedExpired.length}
                </span>
                <ChevronDown className='h-3 w-3 shrink-0 transition-transform group-open:rotate-180' />
              </summary>
              <div className='mt-2 space-y-2'>
                <div className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] gap-1 border-b border-slate-100 pb-2 text-xs lg:text-sm dark:border-slate-700'>
                  <span>Instrument</span>
                  <span className='text-right'>Principal</span>
                  <span className='text-right'>Maturity</span>
                </div>
                {sortedExpired.map((investment) => (
                  <div
                    key={investment.id}
                    className='grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-1 border-t border-slate-100 pt-2 text-xs lg:text-sm dark:border-slate-700'
                  >
                    <div className='min-w-0'>
                      <p className='break-words font-medium'>
                        {investment.organisationName}
                      </p>
                      <p className='break-words text-muted-foreground'>
                        {getInvestmentTypeLabel(investment.investmentType)}
                      </p>
                    </div>
                    <p className='min-w-0 break-words text-right'>
                      {formatAmount(
                        investment.investmentAmount,
                        investment.currency,
                      )}
                    </p>
                    <p className='break-words text-right text-muted-foreground'>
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
            <div className='mt-auto flex flex-col gap-2 border-t border-gray-200 pt-4 dark:border-gray-800 [&_button]:w-full'>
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
        <div className={hoverEffect} />
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-xl lg:text-2xl'>
            <span>Revenue by Type</span>
            <PieChart className='h-6 w-6 text-yellow-500' />
          </CardTitle>
          <CardDescription className='lg:text-base'>
            Monthly income from different investment types
          </CardDescription>
        </CardHeader>
        <CardContent>
          {Object.keys(monthlyReturnsByType).length > 0 ? (
            <div className='flex flex-col space-y-4'>
              {(() => {
                // Merge keys from both totalInvestedByType and monthlyReturnsByType
                // so real estate with investmentAmount=0 still shows returns
                const allTypes = Array.from(
                  new Set([
                    ...Object.keys(totalInvestedByType),
                    ...Object.keys(monthlyReturnsByType),
                  ]),
                );
                return allTypes.map((type) => {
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
                    <div
                      key={type}
                      className='space-y-2 border-b border-gray-800/30 pb-4 last:border-0 last:pb-0'
                    >
                      <div className='flex items-end justify-between'>
                        <h3 className='text-sm lg:text-base font-semibold text-gray-400'>
                          {getInvestmentTypeLabel(type)}
                        </h3>
                        <span className='text-sm lg:text-base text-gray-400'>
                          {positionCount}{' '}
                          {positionCount === 1 ? 'position' : 'positions'}
                        </span>
                      </div>
                      <Table>
                        <TableBody>
                          {allCurrencies.map((currency) => {
                            const investedAmount =
                              (investedTotals as any)[currency] || 0;
                            const returnAmount =
                              (returnTotals as any)[currency] || 0;
                            return (
                              <React.Fragment key={currency}>
                                {/* Total Invested Row — only if invested > 0 */}
                                {investedAmount > 0 && (
                                  <TableRow className='border-b-0 hover:bg-transparent'>
                                    <TableCell className='text-xs lg:text-sm text-gray-500 py-1 px-0'>
                                      Total Invested ({currency})
                                    </TableCell>
                                    <TableCell className='text-xs lg:text-sm font-bold py-1 px-0 text-right'>
                                      {formatAmount(investedAmount, currency)}
                                    </TableCell>
                                  </TableRow>
                                )}

                                {/* Returns Row (if applicable) */}
                                {returnAmount > 0 && (
                                  <TableRow className='border-b-0 hover:bg-transparent'>
                                    <TableCell className='text-sm text-muted-foreground py-0 px-0 pl-3'>
                                      <div className='flex items-center gap-2'>
                                        <span>Returns</span>
                                        {averageInterestRatesByType[type]?.[
                                          currency
                                        ] !== undefined && (
                                          <span className='inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100/80 text-[#7A4A00] border border-amber-300/70 dark:bg-yellow-500/10 dark:text-yellow-500 dark:border-yellow-500/20 text-[10px] font-medium'>
                                            avg.{' '}
                                            {averageInterestRatesByType[type][
                                              currency
                                            ].toFixed(2)}
                                            %
                                          </span>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell className='text-sm font-semibold tracking-tight text-[#2F7A4D] dark:text-green-400 py-0 px-0 text-right'>
                                      + {formatAmount(returnAmount, currency)}
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  );
                });
              })()}
            </div>
          ) : (
            <p className='text-center text-gray-500 lg:text-base'>
              No revenue data by type
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Briefcase } from 'lucide-react';
import { 
  formatAmount, 
  convertCurrency, 
  ExchangeRates,
  SupportedCurrencyCode 
} from '@/utils/currency-formatter';
import { CurrencyTotals } from '@/utils/investment-calculations';

interface PortfolioSummaryCardProps {
  totalCapitalMDL: number;
  capitalBreakdown: CurrencyTotals;
  monthlyRevenueMDL: number;
  monthlyReturnsBreakdown: CurrencyTotals;
  exchangeRates: ExchangeRates;
}

export function PortfolioSummaryCard({
  totalCapitalMDL,
  capitalBreakdown,
  monthlyRevenueMDL,
  monthlyReturnsBreakdown,
  exchangeRates
}: PortfolioSummaryCardProps) {
  
  const getEquivalents = (mdlAmount: number) => {
    return [
      { code: 'EUR' as SupportedCurrencyCode, value: convertCurrency(mdlAmount, 'MDL', 'EUR', exchangeRates) },
      { code: 'GBP' as SupportedCurrencyCode, value: convertCurrency(mdlAmount, 'MDL', 'GBP', exchangeRates) },
      { code: 'USD' as SupportedCurrencyCode, value: convertCurrency(mdlAmount, 'MDL', 'USD', exchangeRates) },
    ];
  };

  const revenueEquivalents = getEquivalents(monthlyRevenueMDL);
  const capitalEquivalents = getEquivalents(totalCapitalMDL);

  // Filter out currencies with 0 returns for cleaner look
  const activeReturns = Object.entries(monthlyReturnsBreakdown)
    .filter(([_, amount]) => amount > 0)
    .map(([code, amount]) => ({ code: code as SupportedCurrencyCode, amount }));

  // Filter out currencies with 0 capital for cleaner look
  const activeCapital = Object.entries(capitalBreakdown)
    .filter(([_, amount]) => amount > 0)
    .map(([code, amount]) => ({ code: code as SupportedCurrencyCode, amount }));

  return (
    <Card className='h-full border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
          <span>Current Portfolio</span>
          <Briefcase className='h-5 w-5 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Baseline earnings and invested capital
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-6'>
        {/* Monthly Revenue Section */}
        <div>
          <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1'>
            Monthly Revenue (MDL Equivalent)
          </p>
          <p className='text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
            {formatAmount(monthlyRevenueMDL, 'MDL')}
          </p>

          <div className='mt-4 pt-3 border-t border-border/60'>
            <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5'>
              Equivalents
            </p>
            <div className='flex flex-wrap gap-x-3 gap-y-1'>
              {revenueEquivalents.map((eq) => (
                <span
                  key={eq.code}
                  className='text-[11px] tabular-nums text-muted-foreground'
                  title={`${eq.code} Equivalent`}
                >
                  <span className='opacity-70 mr-1'>{eq.code}</span>
                  <span className='font-medium text-foreground/80'>
                    {formatAmount(eq.value, eq.code)}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {activeReturns.length > 0 && (
            <div className='mt-4 pt-3 border-t border-border/60 flex items-start justify-between gap-3'>
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground pt-0.5'>
                Returns by Currency
              </p>
              <div className='flex flex-col items-end gap-1 shrink-0'>
                {activeReturns.map((ret) => (
                  <div
                    key={ret.code}
                    className='flex items-baseline justify-end gap-2.5 tabular-nums'
                  >
                    <span className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                      {ret.code}
                    </span>
                    <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-teal-600 dark:text-teal-400'>
                      +{formatAmount(ret.amount, ret.code)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Investment Totals Section */}
        <div className='pt-5 border-t border-border'>
          <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1'>
            Total Investments (MDL Equivalent)
          </p>
          <p className='text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
            {formatAmount(totalCapitalMDL, 'MDL')}
          </p>

          <div className='mt-4 pt-3 border-t border-border/60'>
            <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5'>
              Equivalents
            </p>
            <div className='flex flex-wrap gap-x-3 gap-y-1'>
              {capitalEquivalents.map((eq) => (
                <span
                  key={eq.code}
                  className='text-[11px] tabular-nums text-muted-foreground'
                  title={`${eq.code} Equivalent`}
                >
                  <span className='opacity-70 mr-1'>{eq.code}</span>
                  <span className='font-medium text-foreground/80'>
                    {formatAmount(eq.value, eq.code)}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {activeCapital.length > 0 && (
            <div className='mt-4 pt-3 border-t border-border/60 flex items-start justify-between gap-3'>
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground pt-0.5'>
                Invested by Currency
              </p>
              <div className='flex flex-col items-end gap-1 shrink-0'>
                {activeCapital.map((cap) => (
                  <div
                    key={cap.code}
                    className='flex items-baseline justify-end gap-2.5 tabular-nums'
                  >
                    <span className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground'>
                      {cap.code}
                    </span>
                    <span className='min-w-[88px] text-right text-sm font-semibold tracking-tight text-foreground'>
                      {formatAmount(cap.amount, cap.code)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

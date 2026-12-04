'use client';

import { useState, useMemo } from 'react';
import { SidebarInset } from '@/components/ui/sidebar';
import { SiteHeader } from '@/components/site-header';
import { SimulatorSidebar } from '@/components/wealth-growth/SimulatorSidebar';
import { PortfolioSummaryCard } from '@/components/wealth-growth/PortfolioSummaryCard';
import { GrowthChart } from '@/components/wealth-growth/GrowthChart';
import { YearlyTable } from '@/components/wealth-growth/YearlyTable';
import {
  TrendingUp,
  Wallet,
  PiggyBank,
  Settings2,
  LineChart as LineChartIcon,
  Table as TableIcon,
} from 'lucide-react';
import {
  calculateProjection,
  SimulationParams,
} from '@/utils/simulator-calculations';
import { CurrencyTotals } from '@/utils/investment-calculations';
import {
  convertCurrency,
  formatAmount,
  SupportedCurrencyCode,
  ExchangeRates,
} from '@/utils/currency-formatter';

interface WealthGrowthClientProps {
  initialCapital: number;
  capitalBreakdown: CurrencyTotals;
  currentMonthlyReturns: number;
  monthlyReturnsBreakdown: CurrencyTotals;
  exchangeRates: ExchangeRates;
}

export default function WealthGrowthClient({
  initialCapital,
  capitalBreakdown,
  currentMonthlyReturns,
  monthlyReturnsBreakdown,
  exchangeRates,
}: WealthGrowthClientProps) {
  const [displayCurrency, setDisplayCurrency] =
    useState<SupportedCurrencyCode>('MDL');
  const [isSyncEnabled, setIsSyncEnabled] = useState(true);
  const [params, setParams] = useState<SimulationParams>({
    startingCapital: initialCapital,
    monthlyIncome: currentMonthlyReturns || 20000,
    monthlyExpenses: 15000,
    annualReturnRate: 8,
    inflationRate: 5,
    incomeGrowthRate: 3,
    taxRate: 10,
    years: 20,
    oneTimeEvents: [],
  });

  const projection = useMemo(() => calculateProjection(params), [params]);

  const finalPoint = projection[projection.length - 1];

  const formatValue = (val: number) => {
    const converted = convertCurrency(
      val,
      'MDL',
      displayCurrency,
      exchangeRates,
    );
    return formatAmount(converted, displayCurrency);
  };

  return (
    <SidebarInset className='w-full'>
      <SiteHeader title='Wealth Growth Simulator' />
      <div className='flex flex-1 flex-col py-6 px-4 lg:px-8 w-full max-w-[1680px] mx-auto space-y-6'>
        {/* Top Section: Portfolio Summary & Parameters Side-by-Side on MD+ screens */}
        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
          <PortfolioSummaryCard
            totalCapitalMDL={initialCapital}
            capitalBreakdown={capitalBreakdown}
            monthlyRevenueMDL={currentMonthlyReturns}
            monthlyReturnsBreakdown={monthlyReturnsBreakdown}
            exchangeRates={exchangeRates}
          />
          <SimulatorSidebar
            params={params}
            setParams={setParams}
            isSyncEnabled={isSyncEnabled}
            setIsSyncEnabled={setIsSyncEnabled}
            dbCapital={initialCapital}
            currentMonthlyReturns={currentMonthlyReturns}
            displayCurrency={displayCurrency}
            setDisplayCurrency={setDisplayCurrency}
            exchangeRates={exchangeRates}
          />
        </div>

        {/* Main Visuals Section */}
        <div className='space-y-6'>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='p-5 bg-card rounded-lg border border-border'>
              <div className='flex items-center justify-between mb-2'>
                <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Projected Total (Nominal)
                </p>
                <Wallet className='w-4 h-4 text-muted-foreground' />
              </div>
              <p className='text-2xl font-semibold tracking-tight tabular-nums text-foreground'>
                {formatValue(finalPoint.nominalTotal)}
              </p>
            </div>
            <div className='p-5 bg-card rounded-lg border border-border'>
              <div className='flex items-center justify-between mb-2'>
                <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Adjusted for Inflation
                </p>
                <PiggyBank className='w-4 h-4 text-muted-foreground' />
              </div>
              <p className='text-2xl font-semibold tracking-tight tabular-nums text-foreground'>
                {formatValue(finalPoint.realTotal)}
              </p>
            </div>
            <div className='p-5 bg-card rounded-lg border border-border'>
              <div className='flex items-center justify-between mb-2'>
                <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Final Monthly Passive Income
                </p>
                <TrendingUp className='w-4 h-4 text-teal-600 dark:text-teal-400' />
              </div>
              <p className='text-2xl font-semibold tracking-tight tabular-nums text-teal-600 dark:text-teal-400'>
                {formatValue(finalPoint.passiveIncome)}
              </p>
            </div>
          </div>

          <div className='w-full'>
            <GrowthChart
              data={projection}
              displayCurrency={displayCurrency}
              exchangeRates={exchangeRates}
            />
          </div>

          <div className='w-full'>
            <YearlyTable
              data={projection}
              displayCurrency={displayCurrency}
              exchangeRates={exchangeRates}
            />
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}

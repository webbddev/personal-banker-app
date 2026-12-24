import { SectionCards } from '@/components/section-cards';
import { SiteHeader } from '@/components/site-header';
import { SidebarInset } from '@/components/ui/sidebar';

// Ensure fresh data on every request — market data is updated by cron jobs
export const dynamic = 'force-dynamic';

import { ChartBarInteractive } from '@/components/ChartBarInteractive';
import { getAllInvestments } from '@/app/actions/investmentActions';
import { getCachedLatestAuctions } from '@/lib/market-data-cache';
import {
  calculateMonthlyReturns,
  getInvestmentsExpiringIn30Days,
  getInvestmentsExpiringIn7Days,
  calculateCurrencyTotals,
  calculateMonthlyReturnsByInvestmentType,
  calculateTotalMonthlyRevenueInMDL,
  getExpiredInvestments,
  calculateAverageInterestRatesByType,
  calculateTotalInvestedByInvestmentType,
  calculateConvertedTotalsByType,
} from '@/utils/investment-calculations';
import { getLatestRates } from '@/utils/exchange-rate-service';
import { ChartPieLabel } from '@/components/ChartPieLabel';
import { ChartPieInteractive } from '@/components/ChartPieInteractive';
import { ExchangeRatesDisplay } from '@/components/ExchangeRatesDisplay';
import { InvestmentExpirationCalendar } from '@/components/InvestmentExpirationCalendar';
import { MarketIntelligenceChart } from '@/components/MarketIntelligenceChart';
import { getMarketIntelligenceData } from '@/app/actions/marketIntelligenceActions';
import { AuctionsTable } from '@/components/market-intelligence/AuctionsTable';
// import { WorldClock } from '@/components/WorldClock';

export default async function DashboardPage() {
  const [allInvestments, exchangeRates, latestAuctions, marketData] =
    await Promise.all([
      getAllInvestments(),
      getLatestRates(),
      getCachedLatestAuctions(),
      getMarketIntelligenceData(),
    ]);

  const investments = [...allInvestments].sort(
    (a, b) => a.expirationDate.getTime() - b.expirationDate.getTime(),
  );
  const investmentsByCurrency = allInvestments.reduce(
    (acc: Record<string, number>, investment) => {
      const currency = investment.currency;
      acc[currency] = (acc[currency] || 0) + investment.investmentAmount;
      return acc;
    },
    {},
  );
  const monthlyReturns = calculateMonthlyReturns(allInvestments);
  const currencyTotals = calculateCurrencyTotals(allInvestments);

  const monthlyReturnsByType =
    calculateMonthlyReturnsByInvestmentType(allInvestments);
  const totalInvestedByType =
    calculateTotalInvestedByInvestmentType(allInvestments);

  // Correctly calculate totals in MDL equivalent for the pie chart proportions
  const convertedTotalsByType = calculateConvertedTotalsByType(
    totalInvestedByType,
    'MDL',
    exchangeRates,
  );

  // Transform for the chart component
  const pieChartData = Object.entries(convertedTotalsByType).map(
    ([type, data]) => ({
      type,
      total: data.total,
      breakdown: data.breakdown,
    }),
  );

  const totalMonthlyRevenue = calculateTotalMonthlyRevenueInMDL(
    monthlyReturns,
    exchangeRates,
  );
  const totalInvestments = allInvestments.length;
  const expiringIn7Days = getInvestmentsExpiringIn7Days(allInvestments);
  const expiringIn30Days = getInvestmentsExpiringIn30Days(allInvestments);
  const expiredInvestments = getExpiredInvestments(allInvestments);
  const averageInterestRatesByType =
    calculateAverageInterestRatesByType(allInvestments);

  return (
    <SidebarInset className='w-full min-w-0'>
      <SiteHeader title='Dashboard' />
      <div className='flex flex-1 flex-col w-full min-w-0'>
        <div className='flex flex-1 flex-col gap-2 w-full min-w-0'>
          <div className='flex flex-col gap-6 py-6 px-4 lg:px-8 w-full max-w-[1680px] mx-auto'>
            {/* Row 1: Primary Financial KPIs (5 / 4 / 3 cols at xl) */}
            <div className='w-full'>
              <SectionCards
                monthlyReturns={monthlyReturns}
                totalMonthlyRevenue={totalMonthlyRevenue}
                totalInvestments={totalInvestments}
                expiringIn7Days={expiringIn7Days}
                expiringIn30Days={expiringIn30Days}
                monthlyReturnsByType={monthlyReturnsByType}
                totalInvestedByType={totalInvestedByType}
                expiredInvestments={expiredInvestments}
                allInvestments={allInvestments}
                averageInterestRatesByType={averageInterestRatesByType}
                exchangeRates={exchangeRates}
              />
            </div>

            {/* Rows 2-4: 12-column responsive grid */}
            <div className='w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6 items-stretch'>
              {/* Row 2: Portfolio Overview (8 cols) + Upcoming Expirations Calendar (4 cols) */}
              <div className='md:col-span-2 xl:col-span-8'>
                <ChartBarInteractive
                  data={investments}
                  currencyTotals={currencyTotals}
                  monthlyReturns={monthlyReturns}
                />
              </div>
              <div className='md:col-span-2 xl:col-span-4'>
                <InvestmentExpirationCalendar investments={allInvestments} />
              </div>

              {/* Row 3: Investments by Type (4 cols) + Currency Exposure (5 cols) + Live Exchange Rates (3 cols) */}
              <div className='md:col-span-1 xl:col-span-4'>
                <ChartPieLabel data={pieChartData as any} />
              </div>
              <div className='md:col-span-1 xl:col-span-5'>
                <ChartPieInteractive
                  data={investmentsByCurrency}
                  exchangeRates={exchangeRates}
                />
              </div>
              <div className='md:col-span-2 xl:col-span-3'>
                <ExchangeRatesDisplay />
              </div>

              {/* Row 4: Market Intelligence Chart (6 cols) + Auctions Table (6 cols) */}
              <div className='md:col-span-2 xl:col-span-6 flex flex-col'>
                <MarketIntelligenceChart data={marketData} />
              </div>
              <div className='md:col-span-2 xl:col-span-6 flex flex-col'>
                <AuctionsTable initialData={latestAuctions} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}

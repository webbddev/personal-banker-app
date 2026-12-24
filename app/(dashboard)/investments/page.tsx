import { columns } from './columns';
import { InvestmentsTable } from './data-table';
import { CurrencyEquivalentTotal } from '@/components/CurrencyEquivalentTotal';
import { MonthlyReturnsDisplay } from '@/components/MonthlyReturnsDisplay';
import { DeleteDialog } from '@/components/DeleteDialog';
import { ViewInvestmentDialog } from '@/components/ViewInvestmentDialog';
import { SiteHeader } from '@/components/site-header';
import { SidebarInset } from '@/components/ui/sidebar';
import { getAllInvestments } from '@/app/actions/investmentActions';
import { checkUser } from '@/lib/checkUser';
import {
  calculateCurrencyTotals,
  calculateMonthlyReturns,
  CurrencyTotals,
} from '@/utils/investment-calculations';
import { getLatestRates } from '@/utils/exchange-rate-service';
// import { ExchangeRatesDisplay } from '@/components/ExchangeRatesDisplay';
import { PageContentWrapper } from '@/components/PageContentWrapper';
import { EditInvestmentDialog } from '@/components/EditInvestmentDialog';
import { CreateInvestmentDialog } from '@/components/CreateInvestmentDialog';

export default async function InvestmentsPage() {
  const [investments, exchangeRates, user] = await Promise.all([
    getAllInvestments(),
    getLatestRates(),
    checkUser(),
  ]);

  const instrumentsCount = investments.length;
  const investorName =
    user?.name ||
    user?.email?.split('@')[0] ||
    'Investment Portfolio User';

  const currencyTotals: CurrencyTotals = calculateCurrencyTotals(investments);
  const monthlyReturns: CurrencyTotals = calculateMonthlyReturns(investments);

  return (
    <SidebarInset className='w-full'>
      <PageContentWrapper>
        <SiteHeader title='Investments' />
        <div className='flex flex-1 flex-col w-full min-w-0'>
          <div className='flex flex-1 flex-col gap-6 py-6 px-4 lg:px-8 w-full max-w-[1400px] mx-auto'>
            {/* Monthly Returns Summary Strip */}
            <section className='space-y-2.5'>
              <div className='flex items-center justify-between'>
                <h2 className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  Monthly Returns
                </h2>
                <span className='inline-flex items-center rounded-md border border-border bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground'>
                  {instrumentsCount}{' '}
                  {instrumentsCount === 1 ? 'instrument' : 'instruments'}
                </span>
              </div>
              <MonthlyReturnsDisplay
                totals={monthlyReturns}
                exchangeRates={exchangeRates}
              />
            </section>

            <hr className='border-0 border-t border-[#E8E2D6] dark:border-white/5 my-0' />

            {/* Investments Table */}
            <section className='w-full space-y-2.5'>
              <h2 className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                All Investments
              </h2>
              <InvestmentsTable
                columns={columns}
                data={investments}
                currencyTotals={currencyTotals}
                monthlyReturns={monthlyReturns}
                investorName={investorName}
              />
            </section>

            <hr className='border-0 border-t border-[#E8E2D6] dark:border-white/5 my-0' />

            {/* Currency Breakdown */}
            <section className='space-y-2.5'>
              <h2 className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                Portfolio Breakdown by Currency
              </h2>
              <CurrencyEquivalentTotal
                totals={currencyTotals}
                exchangeRates={exchangeRates}
              />
            </section>
          </div>
        </div>
      </PageContentWrapper>

      {/* Dialogs */}
      <DeleteDialog />
      <ViewInvestmentDialog />
      <EditInvestmentDialog />
      <CreateInvestmentDialog />
    </SidebarInset>
  );
}

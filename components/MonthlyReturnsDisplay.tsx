'use client';

import {
  formatAmount,
  ExchangeRates,
  convertCurrency,
} from '@/utils/currency-formatter';
import type { CurrencyTotals } from '@/utils/investment-calculations';

type MonthlyReturnsDisplayProps = {
  totals: CurrencyTotals;
  exchangeRates: ExchangeRates;
};

const CURRENCIES: Array<keyof CurrencyTotals> = ['MDL', 'EUR', 'GBP', 'USD'];

export function MonthlyReturnsDisplay({
  totals,
  exchangeRates,
}: MonthlyReturnsDisplayProps) {
  const returnData = CURRENCIES.filter((currency) => totals[currency] > 0).map(
    (currency) => ({
      currency,
      value: totals[currency],
    }),
  );

  const totalInMDL = returnData.reduce((sum, item) => {
    return (
      sum + convertCurrency(item.value, item.currency, 'MDL', exchangeRates)
    );
  }, 0);

  if (returnData.length === 0) {
    return (
      <div className='p-6 text-center border border-dashed rounded-lg border-border bg-card/50'>
        <p className='text-sm text-muted-foreground'>
          No monthly returns to display for your current active investments.
        </p>
      </div>
    );
  }

  const gridColsClass =
    returnData.length === 1
      ? 'grid-cols-1'
      : returnData.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : returnData.length === 3
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div
      className={`grid ${gridColsClass} border border-border rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-border bg-card overflow-hidden`}
    >
      {returnData.map((item) => {
        const valueInMDL = convertCurrency(
          item.value,
          item.currency,
          'MDL',
          exchangeRates,
        );
        const shareOfTotal =
          totalInMDL > 0 ? (valueInMDL / totalInMDL) * 100 : 0;

        return (
          <div key={item.currency} className='p-5 flex flex-col justify-between'>
            <div>
              <div className='flex items-center justify-between mb-2'>
                <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  {item.currency} · Monthly Yield
                </span>
                <span className='text-xs font-medium tabular-nums text-teal-600 dark:text-teal-400'>
                  {shareOfTotal.toFixed(0)}%
                </span>
              </div>
              <p className='text-2xl font-semibold tracking-tight tabular-nums text-foreground'>
                {formatAmount(item.value, item.currency)}
              </p>
            </div>

            <div className='mt-4 pt-3 border-t border-border/60'>
              <p className='text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5'>
                Equivalents
              </p>
              <div className='flex flex-wrap gap-x-3 gap-y-1'>
                {CURRENCIES.filter((c) => c !== item.currency).map(
                  (targetCurrency) => (
                    <span
                      key={targetCurrency}
                      className='text-[11px] tabular-nums text-muted-foreground'
                    >
                      <span className='opacity-70 mr-1'>{targetCurrency}</span>
                      <span className='font-medium text-foreground/80'>
                        {formatAmount(
                          convertCurrency(
                            item.value,
                            item.currency,
                            targetCurrency,
                            exchangeRates,
                          ),
                          targetCurrency,
                        )}
                      </span>
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

import { getLatestRates } from '@/utils/exchange-rate-service';
import { getCachedLatestBnmBaseRate } from '@/lib/market-data-cache';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import Image from 'next/image';
import { ExchangeRatesList } from './ExchangeRatesList';

export async function ExchangeRatesDisplay() {
  // 1. Fetch data on the server (Secure and fast)
  const [rates, baseRate] = await Promise.all([
    getLatestRates(),
    getCachedLatestBnmBaseRate(),
  ]);

  return (
    <Card className='h-full flex flex-col border border-border bg-card shadow-none rounded-lg'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-lg font-semibold tracking-tight'>
          Live Exchange Rates
        </CardTitle>
        <CardDescription className='flex items-center gap-2'>
          Base currency:{' '}
          <Image src='/flags/md.svg' alt='MDL flag' width={20} height={15} />
          MDL
        </CardDescription>
      </CardHeader>

      {/* 2. Pass the data to the Client Component for interactivity */}
      <ExchangeRatesList rates={rates} />

      {/* 3. Display the National Base Rate */}
      {baseRate !== null && (
        <div className='p-4 pt-3 mt-auto border-t border-border/60'>
          <div className='flex items-center justify-between rounded-lg p-3 bg-card border border-border/60'>
            <div className='flex items-center gap-4'>
              {/* Use the MD flag icon here similar to currencies but for BNM */}
              <div className='relative h-10 w-10 shrink-0'>
                <Image
                  src='/flags/md.svg'
                  alt='MDL flag'
                  fill
                  className='rounded-full object-cover border border-border/60 bg-white p-0.5'
                />
              </div>
              <div className='min-w-0'>
                <p className='font-semibold text-sm truncate text-foreground'>
                  BNM Base Rate
                </p>
                <p className='text-xs text-muted-foreground truncate'>
                  National Bank of Moldova
                </p>
              </div>
            </div>
            <div className='text-right shrink-0'>
              <p className='text-lg font-semibold tabular-nums text-foreground'>
                {baseRate.toFixed(2)}%
              </p>
              <p className='text-[10px] text-muted-foreground uppercase tracking-wider'>
                Interest
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

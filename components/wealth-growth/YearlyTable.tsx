import { Table as TableIcon } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ProjectionPoint } from '@/utils/simulator-calculations';
import {
  convertCurrency,
  formatAmount,
  ExchangeRates,
  SupportedCurrencyCode,
} from '@/utils/currency-formatter';

interface YearlyTableProps {
  data: ProjectionPoint[];
  displayCurrency: SupportedCurrencyCode;
  exchangeRates: ExchangeRates;
}

export function YearlyTable({
  data,
  displayCurrency,
  exchangeRates,
}: YearlyTableProps) {
  const formatValue = (val: number) => {
    const converted = convertCurrency(
      val,
      'MDL',
      displayCurrency,
      exchangeRates
    );
    return formatAmount(converted, displayCurrency);
  };

  return (
    <Card className='w-full border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
          <span>Detailed Growth Breakdown ({displayCurrency})</span>
          <TableIcon className='w-5 h-5 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Year-by-year projection of your wealth
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className='rounded-lg border border-border bg-card overflow-hidden'>
          <Table>
            <TableHeader className='bg-muted/30'>
              <TableRow className='border-b border-border hover:bg-transparent'>
                <TableHead className='w-[100px] h-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Year
                </TableHead>
                <TableHead className='h-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Total Contributions
                </TableHead>
                <TableHead className='h-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Total Interest
                </TableHead>
                <TableHead className='h-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Ending Balance
                </TableHead>
                <TableHead className='h-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right'>
                  Passive Income / Mo
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((point) => (
                <TableRow
                  key={point.year}
                  className='border-b border-border/60 hover:bg-muted/40 transition-colors'
                >
                  <TableCell className='px-3 py-2 text-sm font-medium'>
                    {point.year === 0 ? 'Start' : `Year ${point.year}`}
                  </TableCell>
                  <TableCell className='px-3 py-2 text-sm tabular-nums text-muted-foreground'>
                    {formatValue(point.totalContributions)}
                  </TableCell>
                  <TableCell className='px-3 py-2 text-sm tabular-nums text-muted-foreground'>
                    {formatValue(point.totalInterest)}
                  </TableCell>
                  <TableCell className='px-3 py-2 text-sm font-semibold tabular-nums'>
                    {formatValue(point.nominalTotal)}
                  </TableCell>
                  <TableCell className='px-3 py-2 text-sm text-right tabular-nums text-teal-600 dark:text-teal-400 font-semibold'>
                    {formatValue(point.passiveIncome)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

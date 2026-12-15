'use client';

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
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { HelpCircle, History, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatAmount } from '@/utils/currency-formatter';
import { RealCapitalMonthMetrics } from '@/utils/real-capital-calculations';
import { cn } from '@/lib/utils';

interface RealCapitalHistoryTableProps {
  monthsMetrics: RealCapitalMonthMetrics[];
  onSelectMonth: (metric: RealCapitalMonthMetrics) => void;
  onOpenReport?: (month: string) => void;
  savedReportMonths?: Set<string>;
}

function ColumnInfoPopover({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label={`Explain ${title}`}
          className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
        >
          <HelpCircle className='h-3 w-3' />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align='end'
        className='w-64 text-xs normal-case tracking-normal font-normal space-y-1 p-3'
      >
        <p className='font-semibold text-foreground'>{title}</p>
        <p className='text-muted-foreground leading-relaxed'>{description}</p>
      </PopoverContent>
    </Popover>
  );
}

export function RealCapitalHistoryTable({
  monthsMetrics,
  onSelectMonth,
  onOpenReport,
  savedReportMonths,
}: RealCapitalHistoryTableProps) {
  return (
    <Card className='border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
          <span>History</span>
          <History className='h-5 w-5 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Historical accounting by month (saved per-month inflation rates).
          Click any month to enter or edit spending and inflation.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className='rounded-lg border border-border bg-card overflow-x-auto'>
          <Table>
            <TableHeader className='bg-muted/30'>
              <TableRow className='border-b border-border hover:bg-transparent'>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                  Month
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right'>
                  Income (Auto + Extra)
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right whitespace-nowrap'>
                  <span className='inline-flex items-center justify-end gap-1'>
                    <span>Required for Inflation</span>
                    <ColumnInfoPopover
                      title='Required for Inflation'
                      description='Monthly amount (Principal × Inflation% / 12) that must stay invested so your portfolio keeps its real purchasing power.'
                    />
                  </span>
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right whitespace-nowrap'>
                  <span className='inline-flex items-center justify-end gap-1'>
                    <span>Sustainable</span>
                    <ColumnInfoPopover
                      title='Sustainable Spending'
                      description='Income minus Required for Inflation — the safe monthly spending limit without eroding real capital.'
                    />
                  </span>
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right whitespace-nowrap'>
                  <span className='inline-flex items-center justify-end gap-1'>
                    <span>Spent</span>
                    <ColumnInfoPopover
                      title='Spent'
                      description='Total monthly spending you recorded for this month.'
                    />
                  </span>
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right whitespace-nowrap'>
                  <span className='inline-flex items-center justify-end gap-1'>
                    <span>Real Balance</span>
                    <ColumnInfoPopover
                      title='Real Balance'
                      description='Sustainable minus Spent. Positive (green) means real purchasing power grew; negative (red) means real principal eroded.'
                    />
                  </span>
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right whitespace-nowrap'>
                  <span className='inline-flex items-center justify-end gap-1'>
                    <span>Coverage</span>
                    <ColumnInfoPopover
                      title='Coverage'
                      description='Spent ÷ Sustainable × 100%. 100% is break-even, below 100% is a real surplus, and above 100% exceeds your sustainable limit.'
                    />
                  </span>
                </TableHead>
                <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right'>
                  Status
                </TableHead>
                {onOpenReport && (
                  <TableHead className='h-9 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-right'>
                    Report
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthsMetrics.map((row) => {
                const statusClass =
                  row.status === 'Final'
                    ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30'
                    : row.status === 'Preliminary'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      : 'bg-muted text-muted-foreground border-border';

                return (
                  <TableRow
                    key={row.month}
                    onClick={() => onSelectMonth(row)}
                    className='border-b border-border/60 hover:bg-muted/40 transition-colors cursor-pointer'
                  >
                    <TableCell className='px-3 py-2.5 text-sm font-medium whitespace-nowrap'>
                      {row.monthLabel}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-sm text-right tabular-nums whitespace-nowrap'>
                      <div className='font-medium text-foreground'>
                        {formatAmount(row.totalMonthlyIncomeMDL, 'MDL')}
                      </div>
                      {row.extraIncomeMDL > 0 && (
                        <div className='flex items-center justify-end gap-1.5 mt-0.5'>
                          <Badge
                            variant='outline'
                            className='text-[10px] px-1.5 py-0 border-teal-500/30 text-teal-600 dark:text-teal-400'
                          >
                            incl. extra
                          </Badge>
                          <span className='text-[11px] text-muted-foreground'>
                            +{formatAmount(row.extraIncomeMDL, 'MDL')}
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-sm text-right tabular-nums text-muted-foreground whitespace-nowrap'>
                      <div>
                        {formatAmount(row.requiredReinvestmentMonthlyMDL, 'MDL')}
                      </div>
                      <div className='text-[11px] flex items-center justify-end gap-1'>
                        <span>
                          ({row.requiredReinvestmentPctAnnual.toFixed(2)}%/yr)
                        </span>
                        {row.spending?.inflationOverridePct !== null &&
                          row.spending?.inflationOverridePct !== undefined && (
                            <span className='text-[10px] text-amber-500/90'>
                              month
                            </span>
                          )}
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        'px-3 py-2.5 text-sm text-right font-medium tabular-nums whitespace-nowrap',
                        row.isSustainableNegative
                          ? 'text-rose-500'
                          : 'text-foreground',
                      )}
                    >
                      {formatAmount(row.sustainableSpendingMonthlyMDL, 'MDL')}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-sm text-right tabular-nums whitespace-nowrap'>
                      {row.spentTotalMDL !== null
                        ? formatAmount(row.spentTotalMDL, 'MDL')
                        : '—'}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-sm text-right tabular-nums whitespace-nowrap'>
                      {row.realBalanceMonthlyMDL !== null ? (
                        <div>
                          <span
                            className={cn(
                              'font-semibold',
                              row.realBalanceMonthlyMDL >= 0
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-rose-500',
                            )}
                          >
                            {row.realBalanceMonthlyMDL > 0 ? '+' : ''}
                            {formatAmount(row.realBalanceMonthlyMDL, 'MDL')}
                          </span>
                          {row.extraIncomeMDL > 0 &&
                            row.realBalanceWithoutExtraMDL !== null && (
                              <div className='text-[11px] text-muted-foreground'>
                                Real Balance without extra:{' '}
                                {row.realBalanceWithoutExtraMDL > 0 ? '+' : ''}
                                {formatAmount(
                                  row.realBalanceWithoutExtraMDL,
                                  'MDL',
                                )}
                              </div>
                            )}
                        </div>
                      ) : (
                        <span className='text-muted-foreground'>—</span>
                      )}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-sm text-right tabular-nums whitespace-nowrap'>
                      {row.spentTotalMDL === null ? (
                        <span className='text-muted-foreground'>—</span>
                      ) : row.isSustainableNegative ? (
                        <span className='text-xs text-rose-500 font-medium'>
                          No sustainable spending
                        </span>
                      ) : row.coveragePct !== null ? (
                        <span>{Math.round(row.coveragePct)}%</span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className='px-3 py-2.5 text-right whitespace-nowrap'>
                      <Badge
                        variant='outline'
                        className={cn(
                          'text-[10px] font-medium px-2 py-0.5',
                          statusClass,
                        )}
                      >
                        {row.status}
                      </Badge>
                    </TableCell>
                    {onOpenReport && (
                      <TableCell
                        className='px-3 py-2.5 text-right whitespace-nowrap'
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type='button'
                          size='sm'
                          variant='ghost'
                          className='h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground'
                          onClick={() => onOpenReport(row.month)}
                          title={
                            savedReportMonths?.has(row.month)
                              ? 'View saved AI report'
                              : 'Generate AI report'
                          }
                        >
                          <Sparkles
                            className={cn(
                              'h-3.5 w-3.5',
                              savedReportMonths?.has(row.month)
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-muted-foreground',
                            )}
                          />
                          <span className='hidden sm:inline'>
                            {savedReportMonths?.has(row.month) ? 'View' : 'AI'}
                          </span>
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

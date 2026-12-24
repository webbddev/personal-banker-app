'use client';

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
} from '@/components/ui/chart';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { BarChart3, HelpCircle, LineChart as LineChartIcon } from 'lucide-react';
import { formatAmount } from '@/utils/currency-formatter';
import { RealCapitalMonthMetrics } from '@/utils/real-capital-calculations';

interface RealCapitalChartsProps {
  monthsMetrics: RealCapitalMonthMetrics[];
}

const barChartConfig = {
  realBalance: {
    label: 'Real Balance',
    color: '#10B981',
  },
} satisfies ChartConfig;

const lineChartConfig = {
  spent: {
    label: 'Spent',
    color: 'hsl(var(--foreground))',
  },
  sustainable: {
    label: 'Sustainable',
    color: '#40C1AC',
  },
} satisfies ChartConfig;

function formatCompactMDL(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${(val / 1_000).toFixed(0)}k`;
  return String(Math.round(val));
}

export function RealCapitalCharts({ monthsMetrics }: RealCapitalChartsProps) {
  // Last 12 months with recorded spending, sorted chronologically (oldest -> newest)
  const chartData = useMemo(
    () =>
      [...monthsMetrics]
        .filter((m) => m.spentTotalMDL !== null)
        .slice(0, 12)
        .reverse()
        .map((m) => ({
          month: m.monthShortLabel,
          fullMonth: m.monthLabel,
          realBalance: Math.round((m.realBalanceMonthlyMDL ?? 0) * 100) / 100,
          spent: Math.round((m.spentTotalMDL ?? 0) * 100) / 100,
          sustainable: Math.round(m.sustainableSpendingMonthlyMDL * 100) / 100,
        })),
    [monthsMetrics],
  );

  if (chartData.length === 0) {
    return null;
  }

  return (
    <div className='grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch'>
      {/* Chart 1: Real Balance by Month (Bar Chart) */}
      <Card className='border border-border bg-card shadow-none rounded-lg flex flex-col'>
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span className='flex items-center gap-1.5'>
              <span>Real Balance by Month</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type='button'
                    aria-label='Explain Real Balance by Month'
                    className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                  >
                    <HelpCircle className='h-3.5 w-3.5' />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align='end'
                  className='w-72 text-xs space-y-1.5 p-3.5'
                >
                  <p className='font-semibold text-foreground'>
                    Real Balance by Month
                  </p>
                  <p className='text-muted-foreground leading-relaxed'>
                    Each bar shows how much purchasing power you gained or lost
                    that month: Total Monthly Income minus Required Inflation
                    Reinvestment minus Actual Spending. Green bars grow real
                    wealth; red bars indicate capital erosion.
                  </p>
                </PopoverContent>
              </Popover>
            </span>
            <BarChart3 className='h-5 w-5 text-muted-foreground' />
          </CardTitle>
          <CardDescription>
            Last 12 recorded months (green = surplus, red = principal erosion)
          </CardDescription>
        </CardHeader>
        <CardContent className='flex-1'>
          <ChartContainer
            config={barChartConfig}
            className='aspect-auto h-[280px] w-full'
          >
            <BarChart
              accessibilityLayer
              data={chartData}
              margin={{ top: 16, right: 16, bottom: 8, left: 4 }}
            >
              <CartesianGrid vertical={false} strokeDasharray='4 4' />
              <XAxis
                dataKey='month'
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
                tickFormatter={formatCompactMDL}
              />
              <ReferenceLine y={0} stroke='hsl(var(--border))' strokeWidth={1.5} />
              <ChartTooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload;
                  const val = Number(row.realBalance);
                  return (
                    <div className='rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs shadow-sm'>
                      <p className='font-semibold text-foreground mb-1'>
                        {row.fullMonth}
                      </p>
                      <p
                        className={
                          val >= 0
                            ? 'font-semibold tabular-nums text-teal-600 dark:text-teal-400'
                            : 'font-semibold tabular-nums text-rose-500'
                        }
                      >
                        {val > 0 ? '+' : ''}
                        {formatAmount(val, 'MDL')}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey='realBalance' radius={4}>
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`bar-${idx}`}
                    fill={entry.realBalance >= 0 ? '#10B981' : '#F43F5E'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Chart 2: Spent vs Sustainable (Line Chart) */}
      <Card className='border border-border bg-card shadow-none rounded-lg flex flex-col'>
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span className='flex items-center gap-1.5'>
              <span>Spent vs Sustainable</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type='button'
                    aria-label='Explain Spent vs Sustainable'
                    className='text-muted-foreground/70 hover:text-foreground transition-colors rounded-full p-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                  >
                    <HelpCircle className='h-3.5 w-3.5' />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align='end'
                  className='w-72 text-xs space-y-1.5 p-3.5'
                >
                  <p className='font-semibold text-foreground'>
                    Spent vs Sustainable
                  </p>
                  <p className='text-muted-foreground leading-relaxed'>
                    Solid line shows your actual monthly spending. Dashed teal
                    line shows the safe monthly limit after reserving inflation
                    reinvestment. When Spent stays below Sustainable, real
                    capital grows; when it rises above, the gap equals your
                    monthly real erosion.
                  </p>
                </PopoverContent>
              </Popover>
            </span>
            <LineChartIcon className='h-5 w-5 text-teal-600 dark:text-teal-400' />
          </CardTitle>
          <CardDescription>
            Monthly spending compared against inflation-adjusted sustainable limit
          </CardDescription>
        </CardHeader>
        <CardContent className='flex-1 space-y-3'>
          <div className='flex items-center gap-5 text-xs text-muted-foreground'>
            <div className='flex items-center gap-2'>
              <span className='h-0.5 w-5 bg-foreground inline-block' />
              <span>Spent</span>
            </div>
            <div className='flex items-center gap-2'>
              <span className='h-0.5 w-5 border-t-2 border-dashed border-[#40C1AC] inline-block' />
              <span>Sustainable</span>
            </div>
          </div>

          <ChartContainer
            config={lineChartConfig}
            className='aspect-auto h-[250px] w-full'
          >
            <LineChart
              accessibilityLayer
              data={chartData}
              margin={{ top: 12, right: 16, bottom: 8, left: 4 }}
            >
              <CartesianGrid vertical={false} strokeDasharray='4 4' />
              <XAxis
                dataKey='month'
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
                tickFormatter={formatCompactMDL}
              />
              <ReferenceLine y={0} stroke='hsl(var(--border))' strokeWidth={1.5} />
              <ChartTooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload;
                  return (
                    <div className='rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs space-y-1.5 shadow-sm'>
                      <p className='font-semibold text-foreground border-b border-border/60 pb-1'>
                        {row.fullMonth}
                      </p>
                      <div className='flex justify-between gap-4 tabular-nums'>
                        <span className='text-muted-foreground'>Spent</span>
                        <span className='font-semibold text-foreground'>
                          {formatAmount(row.spent, 'MDL')}
                        </span>
                      </div>
                      <div className='flex justify-between gap-4 tabular-nums'>
                        <span className='text-muted-foreground'>Sustainable</span>
                        <span className='font-semibold text-teal-600 dark:text-teal-400'>
                          {formatAmount(row.sustainable, 'MDL')}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Line
                type='monotone'
                dataKey='spent'
                stroke='hsl(var(--foreground))'
                strokeWidth={2.5}
                dot={{ r: 3, fill: 'hsl(var(--foreground))' }}
                activeDot={{ r: 5 }}
              />
              <Line
                type='monotone'
                dataKey='sustainable'
                stroke='#40C1AC'
                strokeWidth={2.5}
                strokeDasharray='6 4'
                dot={{ r: 3, fill: '#40C1AC' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}

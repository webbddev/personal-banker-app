import {
  LineChart as LineChartIcon,
  TrendingUp,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ProjectionPoint } from '@/utils/simulator-calculations';
import {
  convertCurrency,
  ExchangeRates,
  SupportedCurrencyCode,
} from '@/utils/currency-formatter';

interface GrowthChartProps {
  data: ProjectionPoint[];
  displayCurrency: SupportedCurrencyCode;
  exchangeRates: ExchangeRates;
}

export function GrowthChart({
  data,
  displayCurrency,
  exchangeRates,
}: GrowthChartProps) {
  const formatYAxis = (value: number) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
    return value.toString();
  };

  const convertedData = data.map((point) => ({
    ...point,
    nominalTotal: convertCurrency(
      point.nominalTotal,
      'MDL',
      displayCurrency,
      exchangeRates
    ),
    realTotal: convertCurrency(
      point.realTotal,
      'MDL',
      displayCurrency,
      exchangeRates
    ),
    passiveIncome: convertCurrency(
      point.passiveIncome,
      'MDL',
      displayCurrency,
      exchangeRates
    ),
  }));

  const formatTooltipNumber = (val: number) =>
    Number(val ?? 0).toLocaleString(undefined, {
      maximumFractionDigits: 0,
    });

  return (
    <Card className='w-full h-full border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
          <span>Wealth Projection ({displayCurrency})</span>
          <LineChartIcon className='w-5 h-5 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Visualizing nominal vs. inflation-adjusted growth
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className='h-[350px] w-full'>
          <ResponsiveContainer width='100%' height='100%'>
            <LineChart
              data={convertedData}
              margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray='3 3'
                vertical={false}
                stroke='hsl(var(--muted-foreground) / 0.1)'
              />
              <XAxis
                dataKey='year'
                stroke='hsl(var(--muted-foreground))'
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke='hsl(var(--muted-foreground))'
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxis}
              />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: false }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0]?.payload as
                    | (ProjectionPoint & {
                        nominalTotal: number;
                        realTotal: number;
                        passiveIncome: number;
                      })
                    | undefined;
                  if (!point) return null;

                  return (
                    <div className='rounded-lg border border-border bg-card px-3.5 py-2.5 text-card-foreground'>
                      <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground pb-2 mb-2 border-b border-border/60'>
                        {point.year === 0 ? 'Start (Year 0)' : `Year: ${point.year}`}
                      </p>
                      <div className='space-y-1.5 tabular-nums'>
                        <div className='flex items-baseline justify-between gap-5'>
                          <div className='flex items-center gap-2'>
                            <span
                              className='h-2 w-2 rounded-full shrink-0'
                              style={{ backgroundColor: 'hsl(var(--primary))' }}
                            />
                            <span className='text-xs text-muted-foreground whitespace-nowrap'>
                              Nominal Value
                            </span>
                          </div>
                          <span className='text-xs font-semibold text-foreground whitespace-nowrap'>
                            {formatTooltipNumber(point.nominalTotal)} {displayCurrency}
                          </span>
                        </div>

                        <div className='flex items-baseline justify-between gap-5'>
                          <div className='flex items-center gap-2'>
                            <span
                              className='h-2 w-2 rounded-full shrink-0'
                              style={{
                                backgroundColor: 'hsl(var(--muted-foreground))',
                              }}
                            />
                            <span className='text-xs text-muted-foreground whitespace-nowrap'>
                              Real Value (Inflation Adj.)
                            </span>
                          </div>
                          <span className='text-xs font-semibold text-foreground whitespace-nowrap'>
                            {formatTooltipNumber(point.realTotal)} {displayCurrency}
                          </span>
                        </div>

                        <div className='flex items-baseline justify-between gap-5 pt-1.5 mt-1.5 border-t border-border/60'>
                          <span className='text-xs text-muted-foreground whitespace-nowrap'>
                            Monthly Passive Income
                          </span>
                          <span className='text-xs font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap'>
                            +{formatTooltipNumber(point.passiveIncome)} {displayCurrency} / mo
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend verticalAlign='top' height={36} />
              <Line
                name='Nominal Value'
                type='monotone'
                dataKey='nominalTotal'
                stroke='hsl(var(--primary))'
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                name='Real Value (Inflation Adj.)'
                type='monotone'
                dataKey='realTotal'
                stroke='hsl(var(--muted-foreground))'
                strokeWidth={2}
                strokeDasharray='5 5'
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

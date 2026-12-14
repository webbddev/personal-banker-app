'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  TrendingUp,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Wallet,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { MarketIntelligenceDataPoint } from '@/app/actions/marketIntelligenceActions';
import { cn } from '@/lib/utils';

// ─── Line colors matching the spec ───────────────────────────────
const COLORS = {
  mdlGovBondAvg: '#10B981', // Emerald - Hero Line
  mdlDepositAvg: '#6366F1', // Indigo - Deposits
  inflation: '#F43F5E', // Rose - Danger Line
  baseRate: '#F59E0B', // Amber - Benchmark
} as const;

const LINE_CONFIG = [
  {
    key: 'mdlGovBondAvg' as const,
    label: 'MDL Gov. Bonds Avg.',
    color: COLORS.mdlGovBondAvg,
    strokeWidth: 3,
    strokeDasharray: undefined as string | undefined,
    description: 'Average interest rate of your MDL government bonds',
  },
  {
    key: 'mdlDepositAvg' as const,
    label: 'MDL Deposits Avg.',
    color: COLORS.mdlDepositAvg,
    strokeWidth: 2.5,
    strokeDasharray: undefined as string | undefined,
    description: 'Average interest rate of your MDL bank deposits',
  },
  {
    key: 'inflation' as const,
    label: 'Inflation (Annual)',
    color: COLORS.inflation,
    strokeWidth: 2,
    strokeDasharray: '8 4',
    description: 'Annual inflation rate from BNM',
  },
  {
    key: 'baseRate' as const,
    label: 'BNM Base Rate',
    color: COLORS.baseRate,
    strokeWidth: 2,
    strokeDasharray: '3 3',
    description: 'National Bank of Moldova base interest rate',
  },
];

type LineKey = (typeof LINE_CONFIG)[number]['key'];

interface MarketIntelligenceChartProps {
  data: MarketIntelligenceDataPoint[];
}

// ─── Custom Tooltip ──────────────────────────────────────────────
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;

  let formattedLabel = label;
  try {
    formattedLabel = format(parseISO(label), 'MMMM yyyy');
  } catch {
    formattedLabel = label;
  }

  let inflationVal: number | null = null;
  let govBondVal: number | null = null;
  let depositVal: number | null = null;

  payload.forEach((p: any) => {
    if (p.dataKey === 'inflation') inflationVal = p.value;
    if (p.dataKey === 'mdlGovBondAvg') govBondVal = p.value;
    if (p.dataKey === 'mdlDepositAvg') depositVal = p.value;
  });

  return (
    <div className='rounded-lg border border-border bg-card px-4 py-3'>
      <p className='text-xs font-semibold text-muted-foreground mb-2 border-b border-border pb-2'>
        {formattedLabel}
      </p>
      <div className='space-y-1.5'>
        {payload.map((p: any) => {
          const config = LINE_CONFIG.find((c) => c.key === p.dataKey);
          if (!config) return null;
          return (
            <div
              key={p.dataKey}
              className='flex items-center justify-between gap-6'
            >
              <div className='flex items-center gap-2'>
                <span
                  className='inline-block h-2.5 w-2.5 rounded-full'
                  style={{ backgroundColor: config.color }}
                />
                <span className='text-xs text-muted-foreground'>
                  {config.label}
                </span>
              </div>
              <span
                className='text-sm font-mono font-semibold'
                style={{ color: config.color }}
              >
                {p.value != null ? `${p.value.toFixed(2)}%` : '—'}
              </span>
            </div>
          );
        })}

        {/* Real Rate calculation */}
        {inflationVal != null && (govBondVal != null || depositVal != null) && (
          <div className='border-t border-border dark:border-slate-700/50 pt-2 mt-2 space-y-1'>
            {govBondVal != null && (
              <div className='flex items-center justify-between gap-6'>
                <span className='text-xs text-muted-foreground/70'>
                  Real Rate (Bonds)
                </span>
                <span
                  className={`text-sm font-mono font-semibold tabular-nums ${
                    govBondVal - inflationVal >= 0
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-rose-500'
                  }`}
                >
                  {(govBondVal - inflationVal).toFixed(2)}%
                </span>
              </div>
            )}
            {depositVal != null && (
              <div className='flex items-center justify-between gap-6'>
                <span className='text-xs text-muted-foreground/70'>
                  Real Rate (Deposits)
                </span>
                <span
                  className={`text-sm font-mono font-semibold tabular-nums ${
                    depositVal - inflationVal >= 0
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-rose-500'
                  }`}
                >
                  {(depositVal - inflationVal).toFixed(2)}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Smart X-Axis Date Formatting ────────────────────────────────
function formatXAxisTick(dateStr: string, dataLength: number): string {
  try {
    const date = parseISO(dateStr);
    if (dataLength > 120) return format(date, 'yyyy');
    if (dataLength > 48) {
      const quarter = Math.floor(date.getMonth() / 3) + 1;
      return `Q${quarter} ${format(date, 'yy')}`;
    }
    if (dataLength > 24) return format(date, "MMM ''yy");
    return format(date, 'MMM yyyy');
  } catch {
    return dateStr;
  }
}

// ─── Section Header Component ────────────────────────────────────
function SectionHeader({
  icon: Icon,
  label,
  colorClass,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  colorClass: string;
}) {
  return (
    <div className='flex items-center gap-2 mb-2'>
      <Icon className={`h-3.5 w-3.5 ${colorClass}`} />
      <span
        className={`text-[11px] font-medium uppercase tracking-wider ${colorClass}`}
      >
        {label}
      </span>
      <span className='h-px flex-1 bg-border/60' />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ─── Data Summary Table (shows selected month's data) ────────────
// ═══════════════════════════════════════════════════════════════════
function DataSummaryTable({
  point,
  dateLabel,
}: {
  point: MarketIntelligenceDataPoint;
  dateLabel: string;
}) {
  const govBondVal = point.mdlGovBondAvg;
  const depositVal = point.mdlDepositAvg;
  const inflationVal = point.inflation;
  const baseRateVal = point.baseRate;

  const realRateBonds =
    govBondVal != null && inflationVal != null
      ? govBondVal - inflationVal
      : null;
  const realRateDeposits =
    depositVal != null && inflationVal != null
      ? depositVal - inflationVal
      : null;

  const portfolioRows = [
    {
      label: 'MDL Gov. Bonds',
      color: COLORS.mdlGovBondAvg,
      nominal: govBondVal,
      realRate: realRateBonds,
    },
    {
      label: 'MDL Deposits',
      color: COLORS.mdlDepositAvg,
      nominal: depositVal,
      realRate: realRateDeposits,
    },
  ];

  const marketMetrics = [
    {
      label: 'Inflation (Annual)',
      value: inflationVal,
      color: COLORS.inflation,
    },
    {
      label: 'BNM Base Rate',
      value: baseRateVal,
      color: COLORS.baseRate,
    },
  ];

  return (
    <div className='w-full space-y-4'>
      {/* Period label */}
      <p className='text-[11px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2'>
        <span className='h-px flex-1 bg-border/60' />
        {dateLabel}
        <span className='h-px flex-1 bg-border/60' />
      </p>

      {/* ─── MARKET BENCHMARKS ─── */}
      <div className='max-w-[540px]'>
        <SectionHeader
          icon={Landmark}
          label='Market Benchmarks'
          colorClass='text-muted-foreground'
        />
        <div className='md:ml-20 rounded-lg border border-border bg-card grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/60'>
          {marketMetrics.map((m) => (
            <div
              key={m.label}
              className='flex items-center justify-between gap-3 px-3.5 py-2.5'
            >
              <div className='flex items-center gap-2'>
                <span
                  className='h-2.5 w-2.5 rounded-full shrink-0'
                  style={{ backgroundColor: m.color }}
                />
                <span className='text-sm font-medium text-muted-foreground'>
                  {m.label}
                </span>
              </div>
              {m.value != null ? (
                <span className='text-sm font-semibold tabular-nums text-foreground'>
                  {m.value.toFixed(2)}%
                </span>
              ) : (
                <span className='text-sm tabular-nums text-muted-foreground/40'>
                  —
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ─── YOUR PORTFOLIO ─── */}
      <div className='max-w-[540px]'>
        <SectionHeader
          icon={Wallet}
          label='Your Portfolio'
          colorClass='text-muted-foreground'
        />
        <div className=' md:ml-20 rounded-lg border border-border bg-card overflow-hidden'>
          <div className='hidden sm:grid grid-cols-[1fr_auto_auto] items-center gap-4 bg-muted/30 px-3.5 py-2 border-b border-border text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
            <span>Instrument</span>
            <span className='w-[76px] text-right'>Avg. Yield</span>
            <span className='w-[76px] text-right'>Real Rate</span>
          </div>
          <div className='divide-y divide-border/60'>
            {portfolioRows.map((row) => (
              <div
                key={row.label}
                className='flex flex-col gap-2 sm:grid sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4 px-3.5 py-2.5'
              >
                <div className='flex items-center gap-2 min-w-0'>
                  <span
                    className='h-2.5 w-2.5 rounded-full shrink-0'
                    style={{ backgroundColor: row.color }}
                  />
                  <span className='text-sm font-medium text-foreground'>
                    {row.label}
                  </span>
                </div>

                <div className='grid grid-cols-2 gap-3 pl-4.5 sm:contents'>
                  <div className='flex items-baseline justify-between gap-2 sm:block sm:w-[76px] sm:text-right'>
                    <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:hidden'>
                      Avg. Yield
                    </span>
                    {row.nominal != null ? (
                      <span className='text-sm font-semibold tabular-nums text-foreground'>
                        {row.nominal.toFixed(2)}%
                      </span>
                    ) : (
                      <span className='text-sm tabular-nums text-muted-foreground/40'>
                        —
                      </span>
                    )}
                  </div>

                  <div className='flex items-baseline justify-between gap-2 sm:block sm:w-[76px] sm:text-right'>
                    <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:hidden'>
                      Real Rate
                    </span>
                    {row.realRate != null ? (
                      <span
                        className={cn(
                          'text-sm font-semibold tabular-nums',
                          row.realRate >= 0
                            ? 'text-teal-600 dark:text-teal-400'
                            : 'text-rose-500',
                        )}
                      >
                        {row.realRate >= 0 ? '+' : ''}
                        {row.realRate.toFixed(2)}%
                      </span>
                    ) : (
                      <span className='text-sm tabular-nums text-muted-foreground/40'>
                        —
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ─── Main Component ──────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════
export function MarketIntelligenceChart({
  data,
}: MarketIntelligenceChartProps) {
  const [visibleLines, setVisibleLines] = React.useState<Set<LineKey>>(
    new Set(LINE_CONFIG.map((l) => l.key)),
  );

  const [activeIndex, setActiveIndex] = React.useState<number>(
    data.length > 0 ? data.length - 1 : 0,
  );

  React.useEffect(() => {
    if (data.length > 0) {
      setActiveIndex(data.length - 1);
    }
  }, [data]);

  const handleNext = () => {
    setActiveIndex((prev) => (prev >= data.length - 1 ? 0 : prev + 1));
  };

  const handleBack = () => {
    setActiveIndex((prev) => (prev <= 0 ? data.length - 1 : prev - 1));
  };

  const toggleLine = (key: LineKey) => {
    setVisibleLines((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size > 1) next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const tickInterval = React.useMemo(() => {
    if (data.length > 120) return 11;
    if (data.length > 48) return 5;
    if (data.length > 24) return 2;
    return 0;
  }, [data.length]);

  const selectedPoint = data[activeIndex] ?? data[data.length - 1];
  let selectedDateLabel = '';
  if (selectedPoint) {
    try {
      selectedDateLabel = format(parseISO(selectedPoint.date), 'MMMM yyyy');
    } catch {
      selectedDateLabel = selectedPoint.date;
    }
  }

  // ─── Keyboard Navigation ──────────────────────────────────────────
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only navigate if an input element is not focused
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        handleBack();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, data.length]); // Dependencies to ensure current handlers are used

  if (data.length === 0) {
    return (
      <Card className='border border-border bg-card shadow-none rounded-lg'>
        <CardHeader>
          <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
            <span>Market Intelligence</span>
            <TrendingUp className='h-5 w-5 text-teal-600 dark:text-teal-400' />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className='text-muted-foreground text-sm'>
            No market data available. Run the seed script to load historical
            data.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className='flex flex-col h-full overflow-hidden border border-border bg-card shadow-none rounded-lg'>
      <CardHeader className='pb-2'>
        <div className='flex items-start justify-between w-full'>
          <div className='w-full'>
            <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
              <span>Market Intelligence</span>
              <TrendingUp className='h-5 w-5 text-teal-600 dark:text-teal-400' />
            </CardTitle>
            <CardDescription className='mt-1'>
              MDL portfolio performance against National Bank of Moldova (BNM)
              benchmarks
            </CardDescription>
          </div>
        </div>

        {/* ─── Improved Interactive Legend ──────────────────── */}
        <div className='flex flex-wrap gap-2 mt-4 mb-2'>
          {LINE_CONFIG.map((line) => {
            const isVisible = visibleLines.has(line.key);
            return (
              <button
                key={line.key}
                onClick={() => toggleLine(line.key)}
                className={cn(
                  'group flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                  isVisible
                    ? 'border-border bg-card text-foreground'
                    : 'border-border/50 bg-muted/20 text-muted-foreground opacity-60 hover:opacity-100',
                )}
                title={line.description}
              >
                <div
                  className='h-2.5 w-2.5 rounded-full'
                  style={{
                    backgroundColor: line.color,
                  }}
                />
                <span>{line.label}</span>
                <div className='ml-1 opacity-40 group-hover:opacity-100 transition-opacity'>
                  {isVisible ? (
                    <Eye className='h-3.5 w-3.5' />
                  ) : (
                    <EyeOff className='h-3.5 w-3.5' />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className='flex-1'>
        <div className='flex flex-col gap-8'>
          {/* ─── Full Width Data Table ── */}
          <div className='w-full'>
            <DataSummaryTable
              point={selectedPoint}
              dateLabel={selectedDateLabel}
            />
          </div>

          {/* ─── Chart Area ─── */}
          <div className='w-full'>
            <div
              className='overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0'
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              <div className='min-w-[600px] sm:min-w-0 h-[350px] md:h-[400px] lg:h-[450px] 2xl:h-[600px] w-full relative'>
                <ResponsiveContainer width='100%' height='100%' debounce={220}>
                  <LineChart
                    data={data}
                    margin={{ top: 20, right: 20, left: -20, bottom: 20 }}
                    onClick={(props) => {
                      if (typeof props.activeTooltipIndex === 'number') {
                        setActiveIndex(props.activeTooltipIndex);
                      }
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray='4 4'
                      vertical={false}
                      stroke='rgba(148, 163, 184, 0.05)'
                    />

                    <XAxis
                      dataKey='date'
                      stroke='rgba(148, 163, 184, 0.3)'
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      interval={tickInterval}
                      tickFormatter={(val) => formatXAxisTick(val, data.length)}
                      angle={-45}
                      textAnchor='end'
                      height={60}
                      dy={10}
                    />

                    <YAxis
                      stroke='rgba(148, 163, 184, 0.3)'
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) => `${val}%`}
                      domain={['auto', 'auto']}
                    />

                    {/* Vertical Tracker Line matching navigation */}
                    <ReferenceLine
                      x={selectedPoint?.date}
                      stroke='rgba(16, 185, 129, 0.3)'
                      strokeWidth={2}
                      strokeDasharray='5 5'
                      label={{
                        position: 'top',
                        value: 'Selected Period',
                        fill: 'rgba(16, 185, 129, 0.6)',
                        fontSize: 10,
                        fontWeight: 'bold',
                      }}
                    />

                    <ReferenceLine
                      y={0}
                      stroke='rgba(148, 163, 184, 0.15)'
                      strokeWidth={2}
                    />

                    <Tooltip
                      content={<CustomTooltip />}
                      cursor={{
                        stroke: 'rgba(16, 185, 129, 0.2)',
                        strokeWidth: 2,
                      }}
                    />

                    {LINE_CONFIG.map((line) => (
                      <Line
                        key={line.key}
                        type='monotone'
                        dataKey={line.key}
                        name={line.label}
                        stroke={line.color}
                        strokeWidth={line.strokeWidth}
                        strokeDasharray={line.strokeDasharray}
                        dot={false}
                        activeDot={{
                          r: 6,
                          fill: line.color,
                          stroke: 'white',
                          strokeWidth: 3,
                        }}
                        animationDuration={1000}
                        connectNulls
                        hide={!visibleLines.has(line.key)}
                      />
                    ))}

                    {/* Selected Point Markers */}
                    {LINE_CONFIG.map((line) => {
                      if (
                        !visibleLines.has(line.key) ||
                        selectedPoint[line.key] === null
                      )
                        return null;
                      return (
                        <ReferenceLine
                          key={`marker-${line.key}`}
                          x={selectedPoint.date}
                          y={selectedPoint[line.key] as number}
                          stroke='none'
                          label={(props: any) => {
                            const { x, y } = props;
                            if (typeof x !== 'number' || typeof y !== 'number')
                              return <g />;
                            return (
                              <circle
                                cx={x}
                                cy={y}
                                r={4}
                                fill={line.color}
                                stroke='white'
                                strokeWidth={2}
                                className='shadow-sm transition-all duration-300'
                              />
                            );
                          }}
                        />
                      );
                    })}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* ─── High-Fidelity Navigation ── */}
        <div className='flex flex-col items-center gap-4 mt-8 mb-4'>
          <div className='flex items-center gap-8 bg-muted/20 px-6 py-3 rounded-lg border border-border'>
            <Button
              variant='ghost'
              size='icon'
              onClick={handleBack}
              className='h-10 w-10 rounded-full hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400 transition-colors active:scale-95'
              aria-label='Previous month'
            >
              <ChevronLeft className='h-6 w-6' />
            </Button>

            <div className='flex flex-col items-center min-w-[150px]'>
              <span className='text-[10px] font-medium text-teal-600 dark:text-teal-400 uppercase tracking-[0.2em] mb-1'>
                {selectedDateLabel}
              </span>
              <div className='flex items-baseline gap-1 tabular-nums'>
                <span className='text-2xl font-semibold text-teal-600 dark:text-teal-400'>
                  {activeIndex + 1}
                </span>
                <span className='text-sm font-medium text-muted-foreground/60'>
                  / {data.length}
                </span>
              </div>
            </div>

            <Button
              variant='ghost'
              size='icon'
              onClick={handleNext}
              className='h-10 w-10 rounded-full hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400 transition-colors active:scale-95'
              aria-label='Next month'
            >
              <ChevronRight className='h-6 w-6' />
            </Button>
          </div>
          <p className='text-[10px] text-muted-foreground font-medium uppercase tracking-widest opacity-60 text-center'>
            Use arrows or click the chart to step through historical performance
          </p>
          <p className='text-xs text-muted-foreground text-center'>
            <Link
              href='/real-capital'
              className='hover:text-teal-600 dark:hover:text-teal-400 transition-colors underline-offset-4 hover:underline'
            >
              See your Real Balance →
            </Link>
          </p>
        </div>
      </CardContent>

      <CardFooter className='flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/60 pt-4 mt-auto'>
        <div className='flex items-center gap-2 ml-2'>
          <div className='h-1.5 w-1.5 rounded-full bg-teal-500' />
          <p className='text-[11px] font-medium text-muted-foreground uppercase tracking-wider'>
            Live Market Updates: Synchronized
          </p>
        </div>
        <p className='text-[10px] text-muted-foreground font-medium'>
          © {new Date().getFullYear()} Personal Banker Intelligence &bull; Data
          provided by BNM.md
        </p>
      </CardFooter>
    </Card>
  );
}

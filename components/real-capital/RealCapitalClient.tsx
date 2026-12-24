'use client';

import { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { SidebarInset } from '@/components/ui/sidebar';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, CalendarClock, ShieldCheck, Sparkles } from 'lucide-react';
import { RealCapitalDashboardData } from '@/app/actions/realCapitalActions';
import {
  listSavedRealCapitalReportBadges,
  type SavedReportBadge,
} from '@/app/actions/realCapitalReportActions';
import {
  formatMonthLabel,
  RealCapitalMonthMetrics,
} from '@/utils/real-capital-calculations';
import { RealCapitalSummaryCards } from './RealCapitalSummaryCards';
import { RealCapitalCharts } from './RealCapitalCharts';
import { RealCapitalHistoryTable } from './RealCapitalHistoryTable';
import { RealCapitalInsights } from './RealCapitalInsights';
import { InflationSettingsCard } from './InflationSettingsCard';
import type { ReportLens } from '@/lib/real-capital-report/schema';

const SpendingModal = dynamic(
  () => import('./SpendingModal').then((mod) => mod.SpendingModal),
  { ssr: false },
);
const RealCapitalReportSheet = dynamic(
  () =>
    import('./RealCapitalReportSheet').then(
      (mod) => mod.RealCapitalReportSheet,
    ),
  { ssr: false },
);

interface RealCapitalClientProps {
  data: RealCapitalDashboardData;
  initialReportBadges?: SavedReportBadge[];
}

export function RealCapitalClient({
  data,
  initialReportBadges = [],
}: RealCapitalClientProps) {
  const [lens, setLens] = useState<'planning' | 'historical'>('planning');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [modalInitialMonth, setModalInitialMonth] = useState(
    data.previousMonth,
  );
  const [editingMetric, setEditingMetric] =
    useState<RealCapitalMonthMetrics | null>(null);

  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [reportMonth, setReportMonth] = useState<string>(
    data.activePlanningSummaryMonth?.month ??
      data.monthsMetrics[0]?.month ??
      data.previousMonth,
  );
  const [reportLens, setReportLens] = useState<ReportLens>('planning');
  const [reportBadges, setReportBadges] =
    useState<SavedReportBadge[]>(initialReportBadges);

  const savedReportMonths = useMemo(
    () => new Set(reportBadges.map((b) => b.month)),
    [reportBadges],
  );

  const refreshReportBadges = useCallback(async () => {
    try {
      const badges = await listSavedRealCapitalReportBadges();
      setReportBadges(badges);
    } catch (err) {
      console.error('Failed to refresh report badges:', err);
    }
  }, []);

  const openAddModal = (targetMonth: string = data.previousMonth) => {
    setModalMode('create');
    setModalInitialMonth(targetMonth);
    setEditingMetric(null);
    setModalOpen(true);
  };

  const openEditModal = (metric: RealCapitalMonthMetrics) => {
    setModalMode(metric.spending ? 'edit' : 'create');
    setModalInitialMonth(metric.month);
    setEditingMetric(metric);
    setModalOpen(true);
  };

  const hasAnySpending = data.monthsMetrics.some((m) => m.spending !== null);

  const activeSummary =
    lens === 'planning'
      ? data.activePlanningSummaryMonth
      : data.activeSummaryMonth;
  const comparisonSummary =
    lens === 'planning'
      ? data.activeSummaryMonth
      : data.activePlanningSummaryMonth;
  const activeMetricsForCharts =
    lens === 'planning' ? data.planningMonthsMetrics : data.monthsMetrics;
  const activeAverages =
    lens === 'planning' ? data.planningAverages : data.averages;

  const openReportSheet = (targetMonth?: string) => {
    const resolvedMonth =
      targetMonth ??
      activeSummary?.month ??
      data.monthsMetrics[0]?.month ??
      data.previousMonth;
    setReportMonth(resolvedMonth);
    setReportLens(lens);
    setReportSheetOpen(true);
  };

  return (
    <SidebarInset className='w-full min-w-0'>
      <SiteHeader title='Real Capital Preservation' />
      <div className='flex flex-1 flex-col w-full min-w-0'>
        <div className='flex flex-col gap-6 py-6 px-4 lg:px-8 w-full max-w-[1680px] mx-auto'>
          {/* Page Header Row */}
          <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
            <div>
              <h2 className='text-xl font-semibold tracking-tight text-foreground flex items-center gap-2'>
                <ShieldCheck className='h-5 w-5 text-teal-600 dark:text-teal-400' />
                Real Capital Preservation
              </h2>
              <p className='text-sm text-muted-foreground mt-0.5'>
                Track purchasing power after expected inflation and monthly
                spending
              </p>
            </div>

            <div className='flex flex-col sm:flex-row items-stretch sm:items-center gap-2'>
              <div className='inline-flex rounded-lg border border-border bg-card p-1'>
                <Button
                  type='button'
                  size='sm'
                  variant={lens === 'planning' ? 'secondary' : 'ghost'}
                  className='h-8 px-3 text-xs'
                  onClick={() => setLens('planning')}
                >
                  Planning ({data.currentAssumption.valuePct.toFixed(2)}%)
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={lens === 'historical' ? 'secondary' : 'ghost'}
                  className='h-8 px-3 text-xs'
                  onClick={() => setLens('historical')}
                >
                  Historical (Per-Month)
                </Button>
              </div>

              <Button
                type='button'
                variant='outline'
                onClick={() => openReportSheet()}
                disabled={data.monthsMetrics.length === 0}
                className='gap-1.5 sm:w-auto w-full border-teal-500/40 hover:bg-teal-500/10'
              >
                <Sparkles className='h-4 w-4 text-teal-600 dark:text-teal-400' />
                AI Report
              </Button>

              <Button
                onClick={() => openAddModal(data.previousMonth)}
                className='gap-1.5 sm:w-auto w-full'
              >
                <Plus className='h-4 w-4' />
                Add Spending
              </Button>
            </div>
          </div>

          {/* 1st–7th day reminder banner — ONLY on Real Capital page */}
          {data.showFirstWeekBanner && (
            <div className='rounded-lg border border-teal-500/30 bg-teal-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
              <div className='flex items-center gap-2.5 text-sm'>
                <CalendarClock className='h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0' />
                <span className='text-foreground font-medium'>
                  Add spending for {formatMonthLabel(data.previousMonth)}?
                </span>
              </div>
              <Button
                size='sm'
                variant='outline'
                onClick={() => openAddModal(data.previousMonth)}
                className='border-teal-500/40 hover:bg-teal-500/15 sm:w-auto w-full'
              >
                + Add {formatMonthLabel(data.previousMonth)}
              </Button>
            </div>
          )}

          {/* Empty State vs Active Dashboard */}
          {!hasAnySpending && data.monthsMetrics.length === 0 ? (
            <Card className='border border-border bg-card shadow-none rounded-lg'>
              <CardContent className='py-12 flex flex-col items-center text-center space-y-4'>
                <div className='h-12 w-12 rounded-full bg-teal-500/10 flex items-center justify-center'>
                  <ShieldCheck className='h-6 w-6 text-teal-600 dark:text-teal-400' />
                </div>
                <div className='space-y-1 max-w-md'>
                  <p className='text-base font-medium text-foreground'>
                    No spending recorded yet. Add your first month to see Real
                    Balance.
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    Enter your monthly total spending to measure whether your
                    portfolio yield preserves real purchasing power after{' '}
                    {data.settings.expectedInflationAnnual.toFixed(2)}% expected
                    inflation.
                  </p>
                </div>
                <Button onClick={() => openAddModal(data.previousMonth)}>
                  <Plus className='mr-2 h-4 w-4' />
                  Add First Month
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <RealCapitalSummaryCards
                summary={activeSummary}
                lens={lens}
                comparisonMonth={comparisonSummary}
              />

              <RealCapitalCharts monthsMetrics={activeMetricsForCharts} />

              <RealCapitalHistoryTable
                monthsMetrics={data.monthsMetrics}
                onSelectMonth={openEditModal}
                onOpenReport={(month) => openReportSheet(month)}
                savedReportMonths={savedReportMonths}
              />

              <RealCapitalInsights
                averages={activeAverages}
                lens={lens}
                projection12M={data.projection12M}
                projection3M={data.projection3M}
              />
            </>
          )}

          {/* Bottom Expected Inflation Settings Block */}
          <InflationSettingsCard
            settings={data.settings}
            currentAssumption={data.currentAssumption}
          />
        </div>
      </div>

      {modalOpen && (
        <SpendingModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          mode={modalMode}
          initialMonth={modalInitialMonth}
          editingMetric={editingMetric}
          allMonthsMetrics={data.monthsMetrics}
          previewsByMonth={data.previewsByMonth}
          defaultInflationPct={data.settings.expectedInflationAnnual}
          onSwitchToEdit={(existingMetric) => {
            setModalMode('edit');
            setModalInitialMonth(existingMetric.month);
            setEditingMetric(existingMetric);
          }}
        />
      )}

      {reportSheetOpen && (
        <RealCapitalReportSheet
          open={reportSheetOpen}
          onOpenChange={setReportSheetOpen}
          month={reportMonth}
          onMonthChange={setReportMonth}
          lens={reportLens}
          onLensChange={setReportLens}
          monthsMetrics={
            reportLens === 'planning'
              ? data.planningMonthsMetrics
              : data.monthsMetrics
          }
          onReportSaved={refreshReportBadges}
        />
      )}
    </SidebarInset>
  );
}

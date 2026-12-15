'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { experimental_useObject as useObject, useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Response } from '@/components/ai-elements/response';
import {
  getSavedRealCapitalReport,
  type SavedRealCapitalReportDTO,
} from '@/app/actions/realCapitalReportActions';
import type { RealCapitalReportContext } from '@/lib/real-capital-report/context-builder';
import {
  realCapitalReportSchema,
  type RealCapitalReportOutput,
  type ReportLanguage,
  type ReportLens,
} from '@/lib/real-capital-report/schema';
import type { RealCapitalMonthMetrics } from '@/utils/real-capital-calculations';
import {
  exportRealCapitalReportToExcel,
  exportRealCapitalReportToPDF,
  hasNonLatinCharacters,
} from '@/utils/real-capital-export';
import { cn } from '@/lib/utils';

interface RealCapitalReportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: string;
  onMonthChange: (month: string) => void;
  lens: ReportLens;
  onLensChange: (lens: ReportLens) => void;
  monthsMetrics: RealCapitalMonthMetrics[];
  onReportSaved?: () => void;
}

const STARTER_QUESTIONS: Record<ReportLanguage, string[]> = {
  en: [
    'Why is my real balance positive or negative this month?',
    'How much would I need to adjust spending to reach 100% coverage?',
    'Is this month a one-off spike or a recurring trend?',
    'Explain Target Principal vs my current portfolio value',
  ],
  ru: [
    'Почему реальный баланс такой в этом месяце?',
    'На сколько нужно скорректировать расходы для 100% покрытия?',
    'Это разовый всплеск или устойчивый тренд?',
    'Объясни разницу между Target Principal и текущим капиталом',
  ],
};

function HealthBadge({ status }: { status?: 'healthy' | 'caution' | 'at_risk' }) {
  if (!status) return null;

  if (status === 'healthy') {
    return (
      <Badge
        variant='outline'
        className='bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30 gap-1'
      >
        <ShieldCheck className='h-3.5 w-3.5' />
        Healthy
      </Badge>
    );
  }

  if (status === 'caution') {
    return (
      <Badge
        variant='outline'
        className='bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1'
      >
        <AlertTriangle className='h-3.5 w-3.5' />
        Caution
      </Badge>
    );
  }

  return (
    <Badge
      variant='outline'
      className='bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1'
    >
      <ShieldAlert className='h-3.5 w-3.5' />
      At Risk
    </Badge>
  );
}

function getMetricStatusClasses(status?: 'good' | 'warning' | 'critical') {
  if (status === 'good') {
    return {
      border: 'border-teal-500/30',
      dot: 'bg-teal-500',
      badge: 'text-teal-600 dark:text-teal-400 bg-teal-500/10',
    };
  }
  if (status === 'warning') {
    return {
      border: 'border-amber-500/30',
      dot: 'bg-amber-500',
      badge: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
    };
  }
  return {
    border: 'border-rose-500/30',
    dot: 'bg-rose-500',
    badge: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
  };
}

function getMessageText(message: {
  parts?: Array<{ type: string; text?: string }>;
  content?: string;
}): string {
  if (Array.isArray(message.parts)) {
    return message.parts
      .filter((p) => p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
  }
  return typeof message.content === 'string' ? message.content : '';
}

export function RealCapitalReportSheet({
  open,
  onOpenChange,
  month,
  onMonthChange,
  lens,
  onLensChange,
  monthsMetrics,
  onReportSaved,
}: RealCapitalReportSheetProps) {
  const [language, setLanguage] = useState<ReportLanguage>('en');
  const [activeTab, setActiveTab] = useState<'report' | 'chat'>('report');
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savedReport, setSavedReport] =
    useState<SavedRealCapitalReportDTO | null>(null);
  const [liveContext, setLiveContext] =
    useState<RealCapitalReportContext | null>(null);
  const [isExporting, setIsExporting] = useState<'pdf' | 'excel' | null>(null);
  const [chatInput, setChatInput] = useState('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadSaved = useCallback(async () => {
    if (!month) return;
    setLoadingSaved(true);
    try {
      const res = await getSavedRealCapitalReport({ month, lens, language });
      setSavedReport(res.savedReport);
      setLiveContext(res.liveContext);
    } catch (err) {
      console.error('Failed to load saved report:', err);
    } finally {
      setLoadingSaved(false);
    }
  }, [month, lens, language]);

  const {
    object: streamedReport,
    submit: submitGenerate,
    isLoading: isGenerating,
    error: generateError,
    stop: stopGenerate,
    clear: clearStreamed,
  } = useObject({
    api: '/api/real-capital/report',
    schema: realCapitalReportSchema,
    onFinish: async ({ error }) => {
      if (!error) {
        await loadSaved();
        onReportSaved?.();
      }
    },
  });

  const chatTransport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/real-capital/report/chat',
      }),
    [],
  );

  const {
    messages: chatMessages,
    sendMessage,
    status: chatStatus,
    error: chatError,
    setMessages: setChatMessages,
  } = useChat({
    transport: chatTransport,
  });

  const isChatLoading =
    chatStatus === 'submitted' || chatStatus === 'streaming';

  const clearStreamedRef = useRef(clearStreamed);
  clearStreamedRef.current = clearStreamed;
  const setChatMessagesRef = useRef(setChatMessages);
  setChatMessagesRef.current = setChatMessages;

  // Fetch saved report whenever Sheet opens or (month, lens, language) changes
  useEffect(() => {
    if (!open || !month) return;
    clearStreamedRef.current();
    setChatMessagesRef.current([]);
    void loadSaved();
  }, [open, month, lens, language, loadSaved]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  // Prefer live streamed object while generating or right after stream finishes
  const displayReport = streamedReport ?? savedReport?.report ?? null;
  const isCompleteReport = useMemo(() => {
    if (!displayReport) return false;
    return realCapitalReportSchema.safeParse(displayReport).success;
  }, [displayReport]);

  const activeContext = liveContext ?? savedReport?.context ?? null;

  const selectedMonthMeta = useMemo(
    () => monthsMetrics.find((m) => m.month === month) ?? null,
    [monthsMetrics, month],
  );

  const handleGenerate = () => {
    if (!month) return;
    setActiveTab('report');
    submitGenerate({ month, lens, language });
  };

  const handleExportExcel = async () => {
    if (!isCompleteReport || !activeContext) return;
    const parsed = realCapitalReportSchema.safeParse(displayReport);
    if (!parsed.success) return;

    setIsExporting('excel');
    try {
      await exportRealCapitalReportToExcel({
        report: parsed.data,
        context: activeContext,
        language,
      });
      toast.success('Excel report exported');
    } catch (err) {
      console.error('Excel export failed:', err);
      toast.error('Failed to export Excel report');
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPDF = async () => {
    if (!isCompleteReport || !activeContext) return;
    const parsed = realCapitalReportSchema.safeParse(displayReport);
    if (!parsed.success) return;

    if (
      language === 'ru' ||
      hasNonLatinCharacters(parsed.data.executiveSummary) ||
      hasNonLatinCharacters(parsed.data.headline)
    ) {
      toast.info(
        'PDF export uses a Latin-only font. Switch language to EN and regenerate for PDF, or use Excel (.xlsx) for Russian reports.',
      );
      return;
    }

    setIsExporting('pdf');
    try {
      await exportRealCapitalReportToPDF({
        report: parsed.data,
        context: activeContext,
      });
      toast.success('PDF report exported');
    } catch (err) {
      console.error('PDF export failed:', err);
      toast.error('Failed to export PDF report');
    } finally {
      setIsExporting(null);
    }
  };

  const handleSendChat = (textToSend?: string) => {
    const query = (textToSend ?? chatInput).trim();
    if (!query || isChatLoading || !month) return;

    const completeReport: RealCapitalReportOutput | undefined = (() => {
      const parsed = realCapitalReportSchema.safeParse(displayReport);
      return parsed.success ? parsed.data : undefined;
    })();

    sendMessage(
      { text: query },
      {
        body: {
          month,
          lens,
          language,
          report: completeReport,
        },
      },
    );
    if (!textToSend) {
      setChatInput('');
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='w-full sm:max-w-2xl lg:max-w-3xl p-0 flex flex-col gap-0 overflow-hidden'
      >
        {/* Header */}
        <SheetHeader className='px-6 pt-6 pb-4 border-b border-border bg-card/50 shrink-0'>
          <div className='flex items-start justify-between gap-4 pr-6'>
            <div>
              <SheetTitle className='flex items-center gap-2 text-lg font-semibold'>
                <Sparkles className='h-4 w-4 text-teal-600 dark:text-teal-400' />
                Capital Preservation Report
              </SheetTitle>
              <SheetDescription className='mt-1 text-xs'>
                Plain-language interpretation of real balance, sustainable
                spending, inflation drag, and multi-month trends.
              </SheetDescription>
            </div>
            <HealthBadge
              status={
                displayReport?.healthStatus as
                  | 'healthy'
                  | 'caution'
                  | 'at_risk'
                  | undefined
              }
            />
          </div>

          {/* Controls Row */}
          <div className='flex flex-wrap items-center gap-2 pt-3'>
            <Select
              value={month}
              onValueChange={onMonthChange}
              disabled={isGenerating}
            >
              <SelectTrigger className='h-8 w-[170px] text-xs'>
                <SelectValue placeholder='Select month' />
              </SelectTrigger>
              <SelectContent>
                {monthsMetrics.map((m) => (
                  <SelectItem key={m.month} value={m.month} className='text-xs'>
                    {m.monthLabel} ({m.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className='inline-flex rounded-md border border-border bg-background p-0.5'>
              <Button
                type='button'
                size='sm'
                variant={lens === 'planning' ? 'secondary' : 'ghost'}
                className='h-7 px-2.5 text-xs'
                disabled={isGenerating}
                onClick={() => onLensChange('planning')}
              >
                Planning
              </Button>
              <Button
                type='button'
                size='sm'
                variant={lens === 'historical' ? 'secondary' : 'ghost'}
                className='h-7 px-2.5 text-xs'
                disabled={isGenerating}
                onClick={() => onLensChange('historical')}
              >
                Historical
              </Button>
            </div>

            <div className='inline-flex rounded-md border border-border bg-background p-0.5'>
              <Button
                type='button'
                size='sm'
                variant={language === 'en' ? 'secondary' : 'ghost'}
                className='h-7 px-2 text-xs'
                disabled={isGenerating}
                onClick={() => setLanguage('en')}
              >
                EN
              </Button>
              <Button
                type='button'
                size='sm'
                variant={language === 'ru' ? 'secondary' : 'ghost'}
                className='h-7 px-2 text-xs'
                disabled={isGenerating}
                onClick={() => setLanguage('ru')}
              >
                RU
              </Button>
            </div>

            <div className='flex-1' />

            {isGenerating ? (
              <Button
                type='button'
                size='sm'
                variant='destructive'
                className='h-8 text-xs gap-1.5'
                onClick={stopGenerate}
              >
                <Square className='h-3 w-3' />
                Stop
              </Button>
            ) : (
              <Button
                type='button'
                size='sm'
                className='h-8 text-xs gap-1.5'
                onClick={handleGenerate}
                disabled={!month || loadingSaved}
              >
                {displayReport ? (
                  <>
                    <RefreshCw className='h-3.5 w-3.5' />
                    Regenerate
                  </>
                ) : (
                  <>
                    <Sparkles className='h-3.5 w-3.5' />
                    Generate Report
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Metadata & Export Row */}
          <div className='flex flex-wrap items-center justify-between gap-2 pt-2'>
            <div className='flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground'>
              {selectedMonthMeta && (
                <Badge variant='outline' className='text-[10px] font-normal'>
                  Month: {selectedMonthMeta.status}
                </Badge>
              )}
              {savedReport && !streamedReport && (
                <Badge variant='outline' className='text-[10px] font-normal'>
                  {savedReport.triggerType === 'auto_finalize'
                    ? 'Auto-generated on close'
                    : 'Saved report'}
                  {' • '}
                  {new Date(savedReport.updatedAt).toLocaleDateString()}
                </Badge>
              )}
              {savedReport?.isStale && !streamedReport && (
                <Badge
                  variant='outline'
                  className='text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                >
                  Data updated — regenerate recommended
                </Badge>
              )}
            </div>

            <div className='flex items-center gap-1.5'>
              <Button
                type='button'
                size='sm'
                variant='outline'
                className='h-7 px-2.5 text-xs gap-1'
                disabled={!isCompleteReport || isGenerating || isExporting !== null}
                onClick={handleExportPDF}
              >
                {isExporting === 'pdf' ? (
                  <Loader2 className='h-3.5 w-3.5 animate-spin' />
                ) : (
                  <FileText className='h-3.5 w-3.5' />
                )}
                PDF
              </Button>
              <Button
                type='button'
                size='sm'
                variant='outline'
                className='h-7 px-2.5 text-xs gap-1'
                disabled={!isCompleteReport || isGenerating || isExporting !== null}
                onClick={handleExportExcel}
              >
                {isExporting === 'excel' ? (
                  <Loader2 className='h-3.5 w-3.5 animate-spin' />
                ) : (
                  <FileSpreadsheet className='h-3.5 w-3.5' />
                )}
                Excel
              </Button>
            </div>
          </div>
        </SheetHeader>

        {/* Main Body Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'report' | 'chat')}
          className='flex-1 flex flex-col min-h-0'
        >
          <div className='px-6 pt-3 border-b border-border bg-background shrink-0'>
            <TabsList className='grid w-full max-w-[340px] grid-cols-2 h-9'>
              <TabsTrigger value='report' className='text-xs gap-1.5'>
                <Download className='h-3.5 w-3.5 hidden' />
                <FileText className='h-3.5 w-3.5' />
                Report Breakdown
              </TabsTrigger>
              <TabsTrigger value='chat' className='text-xs gap-1.5'>
                <MessageSquare className='h-3.5 w-3.5' />
                Ask AI (Q&A)
                {chatMessages.length > 0 && (
                  <span className='ml-1 rounded-full bg-teal-500/20 px-1.5 text-[10px] text-teal-600 dark:text-teal-400'>
                    {chatMessages.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: STRUCTURED REPORT */}
          <TabsContent
            value='report'
            className='flex-1 min-h-0 m-0 overflow-y-auto px-6 py-5 space-y-5'
          >
            {generateError && (
              <div className='rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 flex items-start justify-between gap-3'>
                <div className='text-xs text-rose-600 dark:text-rose-400 space-y-1'>
                  <p className='font-semibold'>Failed to generate report</p>
                  <p>{generateError.message}</p>
                </div>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  className='h-7 text-xs shrink-0'
                  onClick={handleGenerate}
                >
                  Retry
                </Button>
              </div>
            )}

            {loadingSaved && !isGenerating && !displayReport ? (
              <div className='space-y-4'>
                <Skeleton className='h-24 w-full rounded-lg' />
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                  <Skeleton className='h-28 w-full rounded-lg' />
                  <Skeleton className='h-28 w-full rounded-lg' />
                  <Skeleton className='h-28 w-full rounded-lg' />
                  <Skeleton className='h-28 w-full rounded-lg' />
                </div>
                <Skeleton className='h-32 w-full rounded-lg' />
              </div>
            ) : !displayReport && !isGenerating ? (
              <div className='rounded-lg border border-dashed border-border bg-muted/20 p-8 text-center space-y-4'>
                <div className='mx-auto h-11 w-11 rounded-full bg-teal-500/10 flex items-center justify-center'>
                  <Sparkles className='h-5 w-5 text-teal-600 dark:text-teal-400' />
                </div>
                <div className='space-y-1.5 max-w-md mx-auto'>
                  <h4 className='text-sm font-semibold text-foreground'>
                    No saved {language.toUpperCase()} report for{' '}
                    {selectedMonthMeta?.monthLabel ?? month} ({lens} lens)
                  </h4>
                  <p className='text-xs text-muted-foreground leading-relaxed'>
                    Generate an AI summary to translate Real Balance,
                    Sustainable Spending, Target Principal, and multi-month
                    trends into plain language — then ask follow-up questions or
                    export to PDF/Excel.
                  </p>
                </div>
                <Button
                  type='button'
                  onClick={handleGenerate}
                  className='gap-1.5'
                >
                  <Sparkles className='h-4 w-4' />
                  Generate Report ({language.toUpperCase()})
                </Button>
              </div>
            ) : (
              <div className='space-y-5'>
                {/* Streaming indicator */}
                {isGenerating && (
                  <div className='flex items-center gap-2 text-xs text-teal-600 dark:text-teal-400 bg-teal-500/10 border border-teal-500/20 rounded-md px-3 py-2'>
                    <Loader2 className='h-3.5 w-3.5 animate-spin' />
                    <span>Analyzing metrics and historical trends...</span>
                  </div>
                )}

                {/* Executive Summary */}
                <section className='rounded-lg border border-border bg-card p-4 space-y-2'>
                  <div className='flex items-center justify-between gap-2'>
                    <span className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                      Executive Summary
                    </span>
                    <HealthBadge
                      status={
                        displayReport?.healthStatus as
                          | 'healthy'
                          | 'caution'
                          | 'at_risk'
                          | undefined
                      }
                    />
                  </div>
                  {displayReport?.headline ? (
                    <h3 className='text-base font-semibold text-foreground leading-snug'>
                      {displayReport.headline}
                    </h3>
                  ) : (
                    <Skeleton className='h-5 w-3/4' />
                  )}
                  {displayReport?.executiveSummary ? (
                    <p className='text-sm text-muted-foreground leading-relaxed'>
                      {displayReport.executiveSummary}
                    </p>
                  ) : (
                    <div className='space-y-1.5 pt-1'>
                      <Skeleton className='h-4 w-full' />
                      <Skeleton className='h-4 w-5/6' />
                    </div>
                  )}
                </section>

                {/* Key Metric Breakdowns */}
                <section className='space-y-2.5'>
                  <h4 className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                    Key Metrics Explained
                  </h4>
                  {displayReport?.metricBreakdowns &&
                  displayReport.metricBreakdowns.length > 0 ? (
                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                      {displayReport.metricBreakdowns.map((item, idx) => {
                        const styles = getMetricStatusClasses(item?.status);
                        return (
                          <div
                            key={`${item?.metricKey ?? 'metric'}-${idx}`}
                            className={cn(
                              'rounded-lg border bg-card p-3.5 space-y-1.5',
                              styles.border,
                            )}
                          >
                            <div className='flex items-center justify-between gap-2'>
                              <span className='text-xs font-medium text-muted-foreground flex items-center gap-1.5'>
                                <span
                                  className={cn(
                                    'h-2 w-2 rounded-full shrink-0',
                                    styles.dot,
                                  )}
                                />
                                {item?.title ?? '...'}
                              </span>
                              {item?.status && (
                                <span
                                  className={cn(
                                    'text-[10px] font-medium px-1.5 py-0.5 rounded capitalize',
                                    styles.badge,
                                  )}
                                >
                                  {item.status}
                                </span>
                              )}
                            </div>
                            <p className='text-sm font-semibold tabular-nums text-foreground'>
                              {item?.formattedValue ?? '...'}
                            </p>
                            <p className='text-xs text-muted-foreground leading-relaxed'>
                              {item?.plainMeaning ?? ''}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : isGenerating ? (
                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                      <Skeleton className='h-28 w-full rounded-lg' />
                      <Skeleton className='h-28 w-full rounded-lg' />
                    </div>
                  ) : null}
                </section>

                {/* Historical Trends & Risks */}
                <section className='space-y-2.5'>
                  <h4 className='text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
                    <TrendingUp className='h-3.5 w-3.5' />
                    Historical Trends & Signals
                  </h4>
                  {displayReport?.historicalTrendsAndRisks &&
                  displayReport.historicalTrendsAndRisks.length > 0 ? (
                    <div className='space-y-2.5'>
                      {displayReport.historicalTrendsAndRisks.map(
                        (trend, idx) => {
                          const icon =
                            trend?.severity === 'risk' ? (
                              <ShieldAlert className='h-4 w-4 text-rose-500 shrink-0 mt-0.5' />
                            ) : trend?.severity === 'warning' ? (
                              <AlertTriangle className='h-4 w-4 text-amber-500 shrink-0 mt-0.5' />
                            ) : (
                              <Info className='h-4 w-4 text-teal-500 shrink-0 mt-0.5' />
                            );

                          return (
                            <div
                              key={idx}
                              className='rounded-lg border border-border bg-card p-3.5 flex items-start gap-3'
                            >
                              {icon}
                              <div className='space-y-1 flex-1 min-w-0'>
                                <div className='flex flex-wrap items-center gap-2'>
                                  <span className='text-sm font-medium text-foreground'>
                                    {trend?.title ?? '...'}
                                  </span>
                                  {typeof trend?.isRecurringTrend ===
                                    'boolean' && (
                                    <Badge
                                      variant='outline'
                                      className='text-[10px] font-normal'
                                    >
                                      {trend.isRecurringTrend
                                        ? 'Recurring Trend'
                                        : 'One-off Signal'}
                                    </Badge>
                                  )}
                                </div>
                                <p className='text-xs text-muted-foreground leading-relaxed'>
                                  {trend?.explanation ?? ''}
                                </p>
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  ) : isGenerating ? (
                    <Skeleton className='h-24 w-full rounded-lg' />
                  ) : null}
                </section>

                {/* Actionable Recommendations */}
                <section className='space-y-2.5'>
                  <h4 className='text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
                    <CheckCircle2 className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400' />
                    Practical Next Steps
                  </h4>
                  {displayReport?.actionableRecommendations &&
                  displayReport.actionableRecommendations.length > 0 ? (
                    <div className='space-y-2.5'>
                      {displayReport.actionableRecommendations.map(
                        (rec, idx) => (
                          <div
                            key={idx}
                            className='rounded-lg border border-border bg-card p-3.5 space-y-1.5'
                          >
                            <div className='flex items-center justify-between gap-2'>
                              <span className='text-sm font-medium text-foreground'>
                                {rec?.action ?? '...'}
                              </span>
                              {rec?.priority && (
                                <Badge
                                  variant='outline'
                                  className={cn(
                                    'text-[10px] uppercase shrink-0',
                                    rec.priority === 'high'
                                      ? 'border-rose-500/40 text-rose-600 dark:text-rose-400'
                                      : rec.priority === 'medium'
                                        ? 'border-amber-500/40 text-amber-600 dark:text-amber-400'
                                        : 'border-border text-muted-foreground',
                                  )}
                                >
                                  {rec.priority}
                                </Badge>
                              )}
                            </div>
                            {rec?.expectedImpact && (
                              <p className='text-xs text-teal-600 dark:text-teal-400'>
                                Impact: {rec.expectedImpact}
                              </p>
                            )}
                          </div>
                        ),
                      )}
                    </div>
                  ) : isGenerating ? (
                    <Skeleton className='h-24 w-full rounded-lg' />
                  ) : null}
                </section>

                {/* Data Quality Notes */}
                {displayReport?.dataQualityNotes &&
                  displayReport.dataQualityNotes.length > 0 && (
                    <section className='rounded-lg border border-border/70 bg-muted/30 p-3.5 space-y-1.5'>
                      <h4 className='text-[11px] font-semibold uppercase tracking-wider text-muted-foreground'>
                        Data Notes & Caveats
                      </h4>
                      <ul className='list-disc pl-4 space-y-1 text-xs text-muted-foreground'>
                        {displayReport.dataQualityNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </section>
                  )}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: FOLLOW-UP Q&A CHAT */}
          <TabsContent
            value='chat'
            className='flex-1 min-h-0 m-0 flex flex-col'
          >
            <div className='flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4'>
              {chatMessages.length === 0 ? (
                <div className='space-y-4 py-4'>
                  <div className='rounded-lg border border-border bg-card p-4 space-y-2'>
                    <div className='flex items-center gap-2 text-sm font-medium text-foreground'>
                      <Bot className='h-4 w-4 text-teal-600 dark:text-teal-400' />
                      Ask anything about {selectedMonthMeta?.monthLabel ?? month}
                    </div>
                    <p className='text-xs text-muted-foreground leading-relaxed'>
                      This Q&A assistant uses your generated report and verified{' '}
                      <span className='font-medium text-foreground'>
                        {lens}
                      </span>{' '}
                      financial snapshot (including multi-month history) as
                      context.
                    </p>
                  </div>

                  <div className='space-y-2'>
                    <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                      Suggested questions
                    </p>
                    <div className='flex flex-wrap gap-2'>
                      {STARTER_QUESTIONS[language].map((q) => (
                        <button
                          key={q}
                          type='button'
                          onClick={() => handleSendChat(q)}
                          className='text-left text-xs rounded-lg border border-border bg-card hover:bg-muted/60 px-3 py-2 transition-colors text-foreground'
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className='space-y-4'>
                  {chatMessages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const text = getMessageText(msg);
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex items-start gap-2.5',
                          isUser ? 'justify-end' : 'justify-start',
                        )}
                      >
                        {!isUser && (
                          <div className='h-7 w-7 rounded-full bg-teal-500/15 flex items-center justify-center shrink-0 mt-0.5'>
                            <Bot className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400' />
                          </div>
                        )}
                        <div
                          className={cn(
                            'rounded-xl px-3.5 py-2.5 max-w-[85%] text-sm',
                            isUser
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-card text-foreground',
                          )}
                        >
                          {isUser ? (
                            <p className='whitespace-pre-wrap text-xs sm:text-sm'>
                              {text}
                            </p>
                          ) : (
                            <div className='text-xs sm:text-sm prose prose-sm dark:prose-invert max-w-none'>
                              <Response>{text}</Response>
                            </div>
                          )}
                        </div>
                        {isUser && (
                          <div className='h-7 w-7 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5'>
                            <UserIcon className='h-3.5 w-3.5 text-muted-foreground' />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {isChatLoading && (
                    <div className='flex items-center gap-2 text-xs text-muted-foreground pl-9'>
                      <Loader2 className='h-3.5 w-3.5 animate-spin' />
                      <span>Thinking...</span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}

              {chatError && (
                <div className='rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400'>
                  {chatError.message || 'Failed to get response.'}
                </div>
              )}
            </div>

            {/* Chat Input Footer */}
            <div className='border-t border-border bg-card/50 p-4 shrink-0'>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className='flex items-end gap-2'
              >
                <Textarea
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  placeholder={
                    language === 'ru'
                      ? 'Задайте вопрос по цифрам или выводам отчёта...'
                      : 'Ask a follow-up question about these numbers...'
                  }
                  className='min-h-[44px] max-h-28 resize-none text-sm'
                  rows={1}
                />
                <Button
                  type='submit'
                  size='icon'
                  disabled={!chatInput.trim() || isChatLoading}
                  className='h-11 w-11 shrink-0'
                >
                  {isChatLoading ? (
                    <Loader2 className='h-4 w-4 animate-spin' />
                  ) : (
                    <Send className='h-4 w-4' />
                  )}
                </Button>
              </form>
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

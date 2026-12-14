'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  AutoIncomePreview,
  deleteMonthHistoryRecord,
  upsertMonthlySpending,
} from '@/app/actions/realCapitalActions';
import {
  formatMonthLabel,
  RealCapitalMonthMetrics,
  round2,
} from '@/utils/real-capital-calculations';
import { formatAmount } from '@/utils/currency-formatter';

interface SpendingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialMonth: string;
  editingMetric: RealCapitalMonthMetrics | null;
  allMonthsMetrics: RealCapitalMonthMetrics[];
  previewsByMonth: Record<string, AutoIncomePreview>;
  defaultInflationPct: number;
  onSwitchToEdit?: (metric: RealCapitalMonthMetrics) => void;
}

export function SpendingModal({
  open,
  onOpenChange,
  mode,
  initialMonth,
  editingMetric,
  allMonthsMetrics,
  previewsByMonth,
  defaultInflationPct,
  onSwitchToEdit,
}: SpendingModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [month, setMonth] = useState(initialMonth);
  const [spentTotal, setSpentTotal] = useState('');
  const [spentEssential, setSpentEssential] = useState('');
  const [spentDiscretionary, setSpentDiscretionary] = useState('');
  const [discretionaryEditedManually, setDiscretionaryEditedManually] =
    useState(false);
  const [note, setNote] = useState('');
  const [extraIncome, setExtraIncome] = useState('0');
  const [extraIncomeNote, setExtraIncomeNote] = useState('');
  const [inflationRateInput, setInflationRateInput] = useState('');
  const [inflationEditedManually, setInflationEditedManually] = useState(false);
  const [inflationConfirmed, setInflationConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateMetric, setDuplicateMetric] =
    useState<RealCapitalMonthMetrics | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDuplicateMetric(null);
    setConfirmDeleteOpen(false);

    if (mode === 'edit' && editingMetric) {
      setMonth(editingMetric.month);
      setSpentTotal(
        editingMetric.spending
          ? String(editingMetric.spending.spentTotalMDL)
          : '',
      );
      setSpentEssential(
        editingMetric.spending && editingMetric.spending.spentEssentialMDL > 0
          ? String(editingMetric.spending.spentEssentialMDL)
          : '',
      );
      setSpentDiscretionary(
        editingMetric.spending &&
          editingMetric.spending.spentDiscretionaryMDL > 0
          ? String(editingMetric.spending.spentDiscretionaryMDL)
          : '',
      );
      setDiscretionaryEditedManually(
        Boolean(
          editingMetric.spending &&
            editingMetric.spending.spentDiscretionaryMDL > 0,
        ),
      );
      setNote(editingMetric.spending?.note ?? '');
      setExtraIncome(String(editingMetric.snapshot.extraIncomeMDL ?? 0));
      setExtraIncomeNote(editingMetric.snapshot.extraIncomeNote ?? '');
      const initialInf =
        editingMetric.spending?.inflationOverridePct ??
        editingMetric.assumption.valuePct;
      setInflationRateInput(initialInf.toFixed(2));
      setInflationEditedManually(
        editingMetric.spending?.inflationOverridePct !== null &&
          editingMetric.spending?.inflationOverridePct !== undefined,
      );
      // Reopening resets confirmation until user explicitly confirms and presses Save
      setInflationConfirmed(false);
    } else {
      setMonth(initialMonth);
      setSpentTotal('');
      setSpentEssential('');
      setSpentDiscretionary('');
      setDiscretionaryEditedManually(false);
      setNote('');
      setExtraIncome('0');
      setExtraIncomeNote('');
      const initialPreviewInf =
        previewsByMonth[initialMonth]?.applicableInflationPct ??
        defaultInflationPct;
      setInflationRateInput(initialPreviewInf.toFixed(2));
      setInflationEditedManually(false);
      setInflationConfirmed(false);
    }
  }, [open, mode, initialMonth, editingMetric, previewsByMonth, defaultInflationPct]);

  const preview = previewsByMonth[month];
  const autoIncomeMDL = editingMetric
    ? editingMetric.autoMonthlyIncomeMDL
    : (preview?.autoMonthlyIncomeMDL ?? null);
  const isSnapshotFrozen = editingMetric
    ? true
    : Boolean(preview?.existingSnapshot);
  const applicableInflationPct = editingMetric
    ? editingMetric.assumption.valuePct
    : (preview?.applicableInflationPct ?? defaultInflationPct);

  const parsedInflationInput = parseFloat(inflationRateInput);
  const effectiveModalInflationPct =
    Number.isFinite(parsedInflationInput) && parsedInflationInput >= 0
      ? parsedInflationInput
      : applicableInflationPct;

  const parsedExtraIncome = Number(extraIncome);
  const safeExtraIncome =
    Number.isFinite(parsedExtraIncome) && parsedExtraIncome >= 0
      ? parsedExtraIncome
      : 0;
  const totalIncomeUsed =
    autoIncomeMDL !== null ? round2(autoIncomeMDL + safeExtraIncome) : null;

  const handleTotalChange = (val: string) => {
    setSpentTotal(val);
    setError(null);
    if (!discretionaryEditedManually && spentEssential.trim() !== '') {
      const t = parseFloat(val);
      const e = parseFloat(spentEssential);
      if (Number.isFinite(t) && Number.isFinite(e) && t >= e) {
        setSpentDiscretionary(String(round2(t - e)));
      }
    }
  };

  const handleEssentialChange = (val: string) => {
    setSpentEssential(val);
    setError(null);
    if (!discretionaryEditedManually) {
      if (val.trim() === '') {
        setSpentDiscretionary('');
      } else {
        const t = parseFloat(spentTotal);
        const e = parseFloat(val);
        if (Number.isFinite(t) && Number.isFinite(e)) {
          setSpentDiscretionary(String(round2(Math.max(0, t - e))));
        }
      }
    }
  };

  const handleDiscretionaryChange = (val: string) => {
    setSpentDiscretionary(val);
    setDiscretionaryEditedManually(val.trim() !== '');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicateMetric(null);

    if (!/^\d{4}-\d{2}$/.test(month)) {
      setError('Please choose a valid month.');
      return;
    }

    const totalNum = parseFloat(spentTotal);
    if (!Number.isFinite(totalNum) || totalNum < 0) {
      setError('Total spent must be 0 or greater.');
      return;
    }

    const essentialFilled = spentEssential.trim() !== '';
    const discretionaryFilled = spentDiscretionary.trim() !== '';
    const essentialNum = essentialFilled ? parseFloat(spentEssential) : null;
    const discretionaryNum = discretionaryFilled
      ? parseFloat(spentDiscretionary)
      : null;

    if (essentialNum !== null && (!Number.isFinite(essentialNum) || essentialNum < 0)) {
      setError('Essential spending cannot be negative.');
      return;
    }
    if (
      discretionaryNum !== null &&
      (!Number.isFinite(discretionaryNum) || discretionaryNum < 0)
    ) {
      setError('Discretionary spending cannot be negative.');
      return;
    }
    if (
      essentialNum !== null &&
      discretionaryNum !== null &&
      Math.abs(essentialNum + discretionaryNum - totalNum) > 0.01
    ) {
      setError(
        'Essential + Discretionary must equal Total Spent when both are filled.',
      );
      return;
    }
    if (essentialNum !== null && essentialNum > totalNum + 0.01) {
      setError('Essential spending cannot exceed Total Spent.');
      return;
    }

    const extraNum = extraIncome.trim() === '' ? 0 : parseFloat(extraIncome);
    if (!Number.isFinite(extraNum) || extraNum < 0) {
      setError('Extra income cannot be negative.');
      return;
    }

    const infNum = parseFloat(inflationRateInput);
    if (!Number.isFinite(infNum) || infNum < 0 || infNum > 100) {
      setError('Inflation rate must be between 0% and 100%.');
      return;
    }
    const inflationOverridePct =
      Math.abs(infNum - applicableInflationPct) > 0.001 ||
      inflationEditedManually
        ? Math.abs(infNum - applicableInflationPct) <= 0.001
          ? null
          : round2(infNum)
        : null;

    startTransition(async () => {
      const result = await upsertMonthlySpending({
        mode:
          mode === 'edit' || editingMetric?.spending === null
            ? editingMetric?.spending
              ? 'edit'
              : 'create'
            : 'create',
        month,
        spentTotalMDL: totalNum,
        spentEssentialMDL: essentialNum,
        spentDiscretionaryMDL: discretionaryNum,
        discretionaryProvided: discretionaryFilled && discretionaryEditedManually,
        note: note || null,
        extraIncomeMDL: extraNum,
        extraIncomeNote: extraIncomeNote || null,
        inflationConfirmed,
        inflationOverridePct,
      });

      if (result.success) {
        toast({
          title: 'Spending Saved',
          description: `${formatMonthLabel(month)} saved as ${
            inflationConfirmed ? 'Final' : 'Preliminary'
          }.`,
        });
        onOpenChange(false);
        router.refresh();
      } else if (result.code === 'DUPLICATE_MONTH') {
        const existing = allMonthsMetrics.find((m) => m.month === month) ?? null;
        setDuplicateMetric(existing);
        setError(result.error || 'Spending for this month already exists.');
      } else {
        setError(result.error || 'Failed to save spending.');
      }
    });
  };

  const handleDelete = () => {
    if (!editingMetric) return;
    const targetMonth = editingMetric.month;

    startTransition(async () => {
      const result = await deleteMonthHistoryRecord(targetMonth);
      if (result.success) {
        toast({
          title: 'Monthly Record Deleted',
          description: `${formatMonthLabel(targetMonth)} has been completely removed from History.`,
        });
        setConfirmDeleteOpen(false);
        onOpenChange(false);
        router.refresh();
      } else {
        setError(result.error || 'Failed to delete monthly record.');
        setConfirmDeleteOpen(false);
      }
    });
  };

  const titleMonthLabel = /^\d{4}-\d{2}$/.test(month)
    ? formatMonthLabel(month)
    : month;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='sm:max-w-[520px] max-h-[92vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Spending for {titleMonthLabel}</DialogTitle>
            <DialogDescription>
              Enter monthly total spending. Frozen portfolio income and
              expected inflation are combined to compute your Real Balance.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className='space-y-4'>
            {/* Month picker */}
            <div className='space-y-1.5'>
              <Label htmlFor='spending-month'>Month</Label>
              <Input
                id='spending-month'
                type='month'
                value={month}
                disabled={mode === 'edit'}
                onChange={(e) => {
                  const nextMonth = e.target.value;
                  setMonth(nextMonth);
                  if (!inflationEditedManually) {
                    const nextInf =
                      previewsByMonth[nextMonth]?.applicableInflationPct ??
                      defaultInflationPct;
                    setInflationRateInput(nextInf.toFixed(2));
                  }
                  setError(null);
                  setDuplicateMetric(null);
                }}
              />
            </div>

            {/* Spent Total */}
            <div className='space-y-1.5'>
              <Label htmlFor='spent-total-mdl'>Spent Total (MDL)</Label>
              <Input
                id='spent-total-mdl'
                type='number'
                step='0.01'
                min='0'
                inputMode='decimal'
                autoFocus
                required
                placeholder='e.g. 20000'
                value={spentTotal}
                onChange={(e) => handleTotalChange(e.target.value)}
                className='text-lg font-semibold h-11 tabular-nums'
              />
            </div>

            {/* Optional Essential & Discretionary split */}
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
              <div className='space-y-1.5'>
                <Label htmlFor='spent-essential-mdl' className='text-xs'>
                  Essential (optional)
                </Label>
                <Input
                  id='spent-essential-mdl'
                  type='number'
                  step='0.01'
                  min='0'
                  inputMode='decimal'
                  placeholder='0'
                  value={spentEssential}
                  onChange={(e) => handleEssentialChange(e.target.value)}
                  className='tabular-nums'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='spent-discretionary-mdl' className='text-xs'>
                  Discretionary (optional)
                </Label>
                <Input
                  id='spent-discretionary-mdl'
                  type='number'
                  step='0.01'
                  min='0'
                  inputMode='decimal'
                  placeholder='Auto-calculated'
                  value={spentDiscretionary}
                  onChange={(e) => handleDiscretionaryChange(e.target.value)}
                  className='tabular-nums'
                />
              </div>
            </div>

            {/* Note */}
            <div className='space-y-1.5'>
              <Label htmlFor='spending-note' className='text-xs'>
                Note (optional)
              </Label>
              <Input
                id='spending-note'
                type='text'
                maxLength={200}
                placeholder='Optional note (max 200 chars)'
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {/* Income block */}
            <div className='rounded-lg border border-border bg-muted/20 p-3.5 space-y-3'>
              <div className='flex items-center justify-between'>
                <span className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  Income for {titleMonthLabel}
                </span>
                <span className='text-[10px] text-muted-foreground'>
                  {isSnapshotFrozen ? 'Snapshot frozen' : 'Freezes on save'}
                </span>
              </div>

              <div className='flex items-center justify-between text-xs text-muted-foreground'>
                <span>Auto income from portfolio:</span>
                <span className='font-medium tabular-nums'>
                  {autoIncomeMDL !== null
                    ? formatAmount(autoIncomeMDL, 'MDL')
                    : 'Calculated on save'}
                </span>
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                <div className='space-y-1'>
                  <Label htmlFor='extra-income-mdl' className='text-xs'>
                    + Extra income (MDL)
                  </Label>
                  <Input
                    id='extra-income-mdl'
                    type='number'
                    step='0.01'
                    min='0'
                    inputMode='decimal'
                    value={extraIncome}
                    onChange={(e) => {
                      setExtraIncome(e.target.value);
                      setError(null);
                    }}
                    className='h-8 text-sm tabular-nums'
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='extra-income-note' className='text-xs'>
                    Extra note
                  </Label>
                  <Input
                    id='extra-income-note'
                    type='text'
                    maxLength={200}
                    placeholder='e.g. sold bike'
                    value={extraIncomeNote}
                    onChange={(e) => setExtraIncomeNote(e.target.value)}
                    className='h-8 text-sm'
                  />
                </div>
              </div>

              <div className='flex items-center justify-between text-sm font-semibold border-t border-border/60 pt-2'>
                <span>Total income used:</span>
                <span className='tabular-nums text-foreground'>
                  {totalIncomeUsed !== null
                    ? formatAmount(totalIncomeUsed, 'MDL')
                    : 'Calculated on save'}
                </span>
              </div>

              <p className='text-[11px] text-muted-foreground'>
                Auto income is calculated from your portfolio. Add extra only if
                you had one-off income outside portfolio.
              </p>
            </div>

            {/* Inflation Rate & Confirmation (Final vs Preliminary) */}
            <div className='rounded-lg border border-border bg-card p-3 space-y-3'>
              <div className='flex items-end justify-between gap-3'>
                <div className='space-y-1 flex-1'>
                  <Label
                    htmlFor='month-inflation-rate'
                    className='text-xs text-muted-foreground'
                  >
                    Inflation rate for {titleMonthLabel} (% / yr)
                  </Label>
                  <Input
                    id='month-inflation-rate'
                    type='number'
                    step='0.01'
                    min='0'
                    max='100'
                    inputMode='decimal'
                    value={inflationRateInput}
                    onChange={(e) => {
                      setInflationRateInput(e.target.value);
                      setInflationEditedManually(true);
                      setError(null);
                    }}
                    className='h-8 text-sm tabular-nums'
                  />
                </div>
                {Math.abs(effectiveModalInflationPct - applicableInflationPct) >
                  0.001 && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-8 text-xs text-muted-foreground'
                    onClick={() => {
                      setInflationRateInput(applicableInflationPct.toFixed(2));
                      setInflationEditedManually(false);
                    }}
                  >
                    Reset ({applicableInflationPct.toFixed(2)}%)
                  </Button>
                )}
              </div>

              <div className='flex items-start gap-2.5 border-t border-border/60 pt-2.5'>
                <Checkbox
                  id='confirm-inflation'
                  checked={inflationConfirmed}
                  onCheckedChange={(checked) =>
                    setInflationConfirmed(checked === true)
                  }
                  className='mt-0.5'
                />
                <div className='space-y-1'>
                  <Label
                    htmlFor='confirm-inflation'
                    className='text-xs font-medium leading-snug cursor-pointer'
                  >
                    Confirm inflation rate ({effectiveModalInflationPct.toFixed(2)}%)
                    for {titleMonthLabel} and mark as Final
                  </Label>
                  <p className='text-[11px] text-muted-foreground'>
                    {mode === 'edit' && editingMetric?.status === 'Final'
                      ? 'Reopened for editing — leave unchecked to save as Preliminary, or check to re-confirm as Final.'
                      : 'Leave unchecked to save as Preliminary until you confirm this month’s inflation.'}
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className='rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500 flex items-center justify-between gap-2'>
                <span>{error}</span>
                {duplicateMetric && onSwitchToEdit && (
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='h-7 text-xs shrink-0'
                    onClick={() => onSwitchToEdit(duplicateMetric)}
                  >
                    Edit Existing
                  </Button>
                )}
              </div>
            )}

            <DialogFooter className='flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2'>
              {editingMetric ? (
                <Button
                  type='button'
                  variant='outline'
                  className='text-destructive hover:text-destructive gap-1.5 sm:mr-auto'
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={isPending}
                >
                  <Trash2 className='h-4 w-4' />
                  Delete
                </Button>
              ) : (
                <div />
              )}

              <div className='flex items-center justify-end gap-2'>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => onOpenChange(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type='submit' disabled={isPending}>
                  {isPending && (
                    <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  )}
                  Save
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete monthly record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the spending and portfolio snapshot
              record for {titleMonthLabel} from History.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isPending}
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
            >
              {isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Settings2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { updateExpectedInflation } from '@/app/actions/realCapitalActions';
import {
  formatMonthLabel,
  formatMonthShortLabel,
  INFLATION_PRESETS,
  InflationAssumptionDTO,
  RealCapitalSettingsDTO,
} from '@/utils/real-capital-calculations';
import { formatAmount } from '@/utils/currency-formatter';

interface InflationSettingsCardProps {
  settings: RealCapitalSettingsDTO;
  currentAssumption: InflationAssumptionDTO;
}

export function InflationSettingsCard({
  settings,
  currentAssumption,
}: InflationSettingsCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [inputValue, setInputValue] = useState<string>(
    settings.expectedInflationAnnual.toFixed(2),
  );
  const [pendingSource, setPendingSource] = useState<string>(
    currentAssumption.source,
  );
  const [error, setError] = useState<string | null>(null);

  const handlePresetClick = (valuePct: number, source: string) => {
    setInputValue(valuePct.toFixed(2));
    setPendingSource(source);
    setError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = parseFloat(inputValue);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      setError('Please enter a valid inflation percentage between 0 and 100.');
      return;
    }

    const matchingPreset = INFLATION_PRESETS.find(
      (p) => Math.abs(p.valuePct - parsed) < 0.001,
    );
    const source = matchingPreset
      ? matchingPreset.source
      : pendingSource &&
          !INFLATION_PRESETS.some((p) => p.source === pendingSource)
        ? pendingSource
        : 'Manual - user inflation expectation';

    startTransition(async () => {
      const result = await updateExpectedInflation({
        valuePct: parsed,
        source,
      });

      if (result.success) {
        toast({
          title: 'Expected Inflation Updated',
          description: `New assumption ${parsed.toFixed(2)}% saved from this month forward. Past history remains unchanged.`,
        });
        router.refresh();
      } else {
        setError(result.error || 'Failed to save expected inflation.');
      }
    });
  };

  return (
    <Card className='border border-border bg-card shadow-none rounded-lg'>
      <CardHeader className='pb-3'>
        <CardTitle className='flex items-center justify-between text-base font-semibold tracking-tight'>
          <span>Inflation & Baseline Settings</span>
          <Settings2 className='h-4 w-4 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Trailing inflation 10.77% is history. Use NBM average forecast for
          planning. Update quarterly after NBM Inflation Report.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <form onSubmit={handleSave} className='space-y-3'>
          <div className='flex flex-col sm:flex-row sm:items-end gap-3'>
            <div className='space-y-1.5 w-full sm:w-56'>
              <Label
                htmlFor='expected-inflation-input'
                className='text-xs font-medium uppercase tracking-wider text-muted-foreground'
              >
                Expected Inflation (% / yr)
              </Label>
              <Input
                id='expected-inflation-input'
                type='number'
                step='0.01'
                min='0'
                max='100'
                inputMode='decimal'
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  setPendingSource('Manual - user inflation expectation');
                  setError(null);
                }}
                className='tabular-nums'
              />
            </div>

            <Button type='submit' disabled={isPending} className='sm:w-auto'>
              {isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              Save
            </Button>
          </div>

          {error && <p className='text-xs text-rose-500'>{error}</p>}

          {/* Preset buttons (fill field only — user must press Save) */}
          <div className='flex flex-wrap gap-2'>
            {INFLATION_PRESETS.map((preset) => (
              <Button
                key={preset.label}
                type='button'
                variant='outline'
                size='sm'
                onClick={() => handlePresetClick(preset.valuePct, preset.source)}
                className='text-xs'
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <p className='text-xs text-muted-foreground'>
            NBM forecast: 7.3% for 2026, 6.9% for 2027. Target: 5.0%. Trailing
            YoY 10.77% is history, not for planning.
          </p>
        </form>

        <div className='pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground'>
          <span>
            You used{' '}
            <span className='font-medium text-foreground tabular-nums'>
              {currentAssumption.valuePct.toFixed(2)}%
            </span>{' '}
            since {formatMonthShortLabel(currentAssumption.validFromMonth)}
          </span>
          <span>
            Baseline Month:{' '}
            <span className='font-medium text-foreground'>
              {settings.baselineMonth
                ? `${formatMonthLabel(settings.baselineMonth)} (${formatAmount(
                    settings.baselinePrincipalMDL ?? 0,
                    'MDL',
                  )})`
                : 'Not set yet (frozen on first spending)'}
            </span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

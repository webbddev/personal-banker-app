'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useInvestmentStore } from '@/store/financialInvestmentsStore';
import {
  investmentTypeOptions,
  INVESTMENT_TYPES,
} from '@/utils/investment-constants';
import { calculateMonthlyReturn } from '@/utils/investment-calculations';
import { formatAmount } from '@/utils/currency-formatter';

/** Read-only modal displaying the full investment record. */
export function ViewInvestmentDialog() {
  const {
    selectedInvestment,
    openViewDialog,
    setOpenViewDialog,
    setOpenEditDialog,
  } = useInvestmentStore();

  if (!selectedInvestment) return null;

  const typeOption = investmentTypeOptions.find(
    (opt) =>
      opt.value === selectedInvestment.investmentType ||
      opt.value ===
        INVESTMENT_TYPES[
          selectedInvestment.investmentType as keyof typeof INVESTMENT_TYPES
        ],
  );

  const monthlyReturn = calculateMonthlyReturn(
    selectedInvestment.investmentAmount,
    selectedInvestment.interestRate,
    selectedInvestment.incomeTax,
    new Date(),
    {
      investmentType: selectedInvestment.investmentType,
      monthlyRent: selectedInvestment.monthlyRent ?? undefined,
    },
  );

  const maturityDate = selectedInvestment.expirationDate
    ? new Date(selectedInvestment.expirationDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'N/A';

  const rows = [
    { label: 'Organisation', value: selectedInvestment.organisationName },
    {
      label: 'Type',
      value: typeOption?.label || selectedInvestment.investmentType,
    },
    {
      label: 'Amount',
      value: formatAmount(
        selectedInvestment.investmentAmount,
        selectedInvestment.currency,
      ),
      mono: true,
    },
    {
      label: 'Currency',
      value: selectedInvestment.currency.toUpperCase(),
    },
    {
      label: 'Rate of Return',
      value: `${selectedInvestment.interestRate}%`,
      mono: true,
    },
    {
      label: 'Income Tax',
      value: `${selectedInvestment.incomeTax}%`,
      mono: true,
    },
    ...(
      (selectedInvestment.investmentType === INVESTMENT_TYPES.REAL_ESTATE ||
        selectedInvestment.investmentType === 'REAL_ESTATE') &&
      selectedInvestment.monthlyRent != null
        ? [
            {
              label: 'Monthly Rent',
              value: formatAmount(
                selectedInvestment.monthlyRent,
                selectedInvestment.currency,
              ),
              mono: true,
            },
          ]
        : []
    ),
    {
      label: 'Monthly Return',
      value: formatAmount(monthlyReturn, selectedInvestment.currency),
      mono: true,
      accent: true,
    },
    { label: 'Maturity Date', value: maturityDate, mono: true },
  ];

  return (
    <Dialog open={openViewDialog} onOpenChange={setOpenViewDialog}>
      <DialogContent className='sm:max-w-lg border-border bg-card'>
        <DialogHeader>
          <DialogTitle className='text-lg font-semibold'>
            {selectedInvestment.organisationName}
          </DialogTitle>
          <DialogDescription className='text-xs uppercase tracking-wider text-muted-foreground'>
            {typeOption?.label || selectedInvestment.investmentType} ·{' '}
            {selectedInvestment.currency.toUpperCase()}
          </DialogDescription>
        </DialogHeader>

        <div className='divide-y divide-border/60 border border-border rounded-lg bg-background/40'>
          {rows.map((row) => (
            <div
              key={row.label}
              className='flex items-center justify-between px-3.5 py-2.5 text-sm'
            >
              <span className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                {row.label}
              </span>
              <span
                className={[
                  row.mono ? 'tabular-nums' : '',
                  row.accent
                    ? 'font-semibold text-teal-600 dark:text-teal-400'
                    : 'font-medium text-foreground',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {row.value}
              </span>
            </div>
          ))}

          <div className='px-3.5 py-3 space-y-1'>
            <span className='block text-xs font-medium uppercase tracking-wider text-muted-foreground'>
              Reference
            </span>
            <p className='text-sm text-foreground whitespace-pre-wrap break-words'>
              {selectedInvestment.relatedData || 'N/A'}
            </p>
          </div>
        </div>

        <DialogFooter className='gap-2 sm:gap-2'>
          <Button
            type='button'
            variant='outline'
            onClick={() => setOpenViewDialog(false)}
          >
            Close
          </Button>
          <Button
            type='button'
            onClick={() => {
              setOpenViewDialog(false);
              setOpenEditDialog(true);
            }}
          >
            Edit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

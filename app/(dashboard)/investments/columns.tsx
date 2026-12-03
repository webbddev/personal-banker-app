'use client';

import {
  type ColumnDef,
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FinancialInstrument } from '@/types/investment-schema';
import {
  investmentTypeOptions,
  INVESTMENT_TYPES,
} from '@/utils/investment-constants';
import {
  calculateMonthlyReturn,
  calculateDaysUntilExpiration,
} from '@/utils/investment-calculations';
import cn from 'classnames';
import { useInvestmentStore } from '@/store/financialInvestmentsStore';
import { formatAmount } from '@/utils/currency-formatter';

export const investmentsTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns,
  sortFns,
});

function SortableHeader({
  column,
  label,
  align = 'left',
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  column: any;
  label: string;
  align?: 'left' | 'right' | 'center';
}) {
  const sorted = column.getIsSorted();
  return (
    <button
      type='button'
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn(
        'inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider hover:text-foreground transition-colors cursor-pointer',
        sorted ? 'text-foreground' : 'text-muted-foreground',
        align === 'right' && 'w-full justify-end',
        align === 'center' && 'w-full justify-center',
      )}
    >
      <span>{label}</span>
      {sorted === 'asc' ? (
        <ArrowUp className='h-3 w-3 text-teal-500 shrink-0' />
      ) : sorted === 'desc' ? (
        <ArrowDown className='h-3 w-3 text-teal-500 shrink-0' />
      ) : (
        <ArrowUpDown className='h-3 w-3 opacity-50 shrink-0' />
      )}
    </button>
  );
}

// Define the columns of the table
export const columns: ColumnDef<
  typeof investmentsTableFeatures,
  FinancialInstrument
>[] = [
  // Organisation Name
  {
    accessorKey: 'organisationName',
    header: ({ column }) => (
      <SortableHeader column={column} label='Organisation' />
    ),
    cell: ({ row }) => {
      return (
        <div className='text-left font-medium'>
          {row.getValue('organisationName')}
        </div>
      );
    },
    sortFn: 'basic',
  },
  // Investment Type
  {
    accessorKey: 'investmentType',
    header: ({ column }) => <SortableHeader column={column} label='Type' />,
    cell: ({ row }) => {
      const investmentType = row.getValue('investmentType') as string;
      const option = investmentTypeOptions.find(
        (opt) =>
          opt.value === investmentType ||
          opt.value ===
            INVESTMENT_TYPES[investmentType as keyof typeof INVESTMENT_TYPES],
      );
      return (
        <div className='text-left text-muted-foreground'>
          {option?.label || investmentType}
        </div>
      );
    },
  },

  // Related Data
  {
    accessorKey: 'relatedData',
    header: 'Reference',
    cell: ({ row }) => {
      const value = row.getValue('relatedData') as string | null;
      return (
        <div
          title={value || undefined}
          className='text-left text-muted-foreground max-w-[140px] truncate'
        >
          {value || 'N/A'}
        </div>
      );
    },
    meta: {
      className: 'hidden sm:table-cell',
    },
  },

  // Investment Amount
  {
    accessorKey: 'investmentAmount',
    header: ({ column }) => (
      <SortableHeader column={column} label='Amount' align='right' />
    ),
    cell: ({ row }) => {
      const investmentAmount = parseFloat(row.getValue('investmentAmount'));
      const formatted = investmentAmount.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });

      return <div className='text-right font-medium'>{formatted}</div>;
    },
    sortFn: 'basic',
  },
  // Currency
  {
    accessorKey: 'currency',
    header: ({ column }) => (
      <SortableHeader column={column} label='CCY' align='center' />
    ),
    cell: ({ row }) => {
      const currency = row.getValue('currency') as string;
      return (
        <div className='text-center text-xs font-medium text-muted-foreground'>
          {currency.toUpperCase()}
        </div>
      );
    },
  },

  // Interest Rate
  {
    accessorKey: 'interestRate',
    header: ({ column }) => (
      <SortableHeader column={column} label='Rate %' align='right' />
    ),
    cell: ({ row }) => {
      return <div className='text-right'>{row.getValue('interestRate')}</div>;
    },
  },
  // Income Tax
  {
    accessorKey: 'incomeTax',
    header: ({ column }) => (
      <SortableHeader column={column} label='Tax %' align='right' />
    ),
    cell: ({ row }) => {
      return (
        <div className='text-right text-muted-foreground'>
          {row.getValue('incomeTax')}
        </div>
      );
    },
    sortFn: 'basic',
  },
  // Monthly Return
  {
    accessorKey: 'monthlyReturn',
    header: ({ column }) => (
      <SortableHeader column={column} label='Monthly' align='right' />
    ),
    cell: ({ row }) => {
      const {
        investmentAmount,
        interestRate,
        incomeTax,
        currency,
        investmentType,
        monthlyRent,
      } = row.original;

      const monthlyReturn = calculateMonthlyReturn(
        investmentAmount,
        interestRate,
        incomeTax,
        new Date(),
        { investmentType, monthlyRent: monthlyRent ?? undefined },
      );

      return (
        <div className='text-right font-medium text-teal-600 dark:text-teal-400'>
          {formatAmount(monthlyReturn, currency)}
        </div>
      );
    },
  },

  // Maturity Date
  {
    accessorKey: 'expirationDate',
    sortFn: 'datetime',
    header: ({ column }) => (
      <SortableHeader column={column} label='Maturity' align='center' />
    ),
    cell: ({ row }) => {
      const rawDate = row.getValue('expirationDate') as string | null;
      if (!rawDate) {
        return <div>No date</div>;
      }

      const date = new Date(rawDate);
      if (isNaN(date.getTime())) {
        return <div>Invalid date</div>;
      }

      const daysUntilExpiration = calculateDaysUntilExpiration(date);

      // Define highlight conditions
      const isExpired = daysUntilExpiration <= 0;
      const isNearExpiration =
        daysUntilExpiration > 0 && daysUntilExpiration <= 7;
      const isInGreenRange =
        daysUntilExpiration > 7 && daysUntilExpiration <= 30;

      // Determine the appropriate class for styling
      const highlightClass = cn(
        'text-center font-medium rounded-lg px-2 py-1',
        isExpired &&
          'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300 dark:border dark:border-red-500/30',
        isNearExpiration &&
          'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border dark:border-yellow-500/30',
        isInGreenRange &&
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border dark:border-emerald-500/30',
      );

      return (
        <div className={highlightClass}>
          {date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })}
        </div>
      );
    },
  },

  // Actions (edit and delete)
  {
    id: 'actions',
    cell: ({ row }) => {
      const investment = row.original;
      const {
        setSelectedInvestment,
        setOpenDialog,
        setOpenViewDialog,
        setOpenEditDialog,
      } = useInvestmentStore();

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' className='h-8 w-8 p-0'>
              <span className='sr-only'>Open menu</span>
              <MoreHorizontal className='h-4 w-4' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                setSelectedInvestment(investment);
                setOpenViewDialog(true);
              }}
            >
              View Details
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setSelectedInvestment(investment);
                setOpenEditDialog(true);
              }}
            >
              Edit Details
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setSelectedInvestment(investment);
                setOpenDialog(true);
              }}
              className='text-red-600'
            >
              Delete investment
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

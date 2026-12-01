'use client';

import * as React from 'react';
import {
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type RowData,
  type SortingState,
  flexRender,
  useTable,
} from '@tanstack/react-table';
import { investmentsTableFeatures } from './columns';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SlidersHorizontal, Plus } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { FinancialInstrument } from '@/types/investment-schema';
import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { CurrencyTotals } from '@/utils/investment-calculations';
import { useInvestmentStore } from '@/store/financialInvestmentsStore';

interface DataTableProps<TData extends RowData, TValue = unknown> {
  columns: ColumnDef<typeof investmentsTableFeatures, TData, unknown>[];
  data: TData[];
  currencyTotals?: CurrencyTotals;
  monthlyReturns?: CurrencyTotals;
  investorName?: string;
}

export function InvestmentsTable<TData extends RowData, TValue = unknown>({
  columns,
  data,
  currencyTotals,
  monthlyReturns,
  investorName,
}: DataTableProps<TData, TValue>) {
  const { setOpenCreateDialog } = useInvestmentStore();
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: 'expirationDate', desc: false },
  ]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({});

  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setColumnVisibility((prev) => ({
        ...prev,
        relatedData: prev.relatedData ?? false,
        incomeTax: prev.incomeTax ?? false,
      }));
    }
  }, []);

  // Debug logging
  React.useEffect(() => {
    console.log('InvestmentsTable received investor name:', investorName);
  }, [investorName]);

  const table = useTable({
    features: investmentsTableFeatures,
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
    },
    initialState: {
      pagination: {
        pageSize: 5,
        pageIndex: 0,
      },
    },
    manualPagination: false,
  });

  const filteredInvestments = table
    .getFilteredRowModel()
    .rows.map((row) => row.original) as unknown as FinancialInstrument[];

  return (
    /* min-w-0 is critical on flex children to prevent them from pushing parents beyond 100% width */
    <div className='space-y-4 w-full max-w-full overflow-hidden min-w-0'>
      {/* Header Row: Responsive Layout */}
      <div className='flex flex-col md:flex-row md:items-center justify-between gap-4 py-4 w-full min-w-0'>
        {/* Left: Search & Columns */}
        <div className='flex items-center space-x-2 w-full md:flex-1 md:max-w-md min-w-0'>
          <Input
            placeholder='Filter organisations...'
            value={
              (table
                .getColumn('organisationName')
                ?.getFilterValue() as string) ?? ''
            }
            onChange={(event) =>
              table
                .getColumn('organisationName')
                ?.setFilterValue(event.target.value)
            }
            className='w-full h-10'
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' className='shrink-0 h-10 px-3 md:px-4'>
                <SlidersHorizontal className='h-4 w-4 md:mr-2' />
                <span className='hidden md:inline'>Columns</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className='capitalize'
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id.replace(/([A-Z])/g, ' $1').trim()}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Right: Export & Create Button */}
        <div className='flex items-center space-x-2 w-full md:w-auto shrink-0 min-w-0'>
          <div className='flex-1 md:flex-none'>
            <ExportButton
              investments={filteredInvestments}
              currencyTotals={currencyTotals}
              monthlyReturns={monthlyReturns}
              investorName={investorName}
              filename='investments-export'
            />
          </div>
          <Button
            className='flex-1 md:flex-none h-10'
            onClick={() => setOpenCreateDialog(true)}
          >
            <Plus className='mr-2 h-4 w-4' />
            <span className='whitespace-nowrap'>
              Create <span className='hidden sm:inline'>Investment</span>
            </span>
          </Button>
        </div>
      </div>

      {/* Table Section: Isolated scroll */}
      <div className='rounded-lg border border-border bg-card overflow-hidden w-full'>
        <div className='overflow-x-auto w-full'>
          <Table>
            <TableHeader className='bg-muted/30'>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className='border-b border-border hover:bg-transparent'
                >
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className='whitespace-nowrap px-3 h-8 text-[11px] font-medium uppercase tracking-wider text-muted-foreground'
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                    className='border-b border-border/60 hover:bg-muted/40 transition-colors'
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className='whitespace-nowrap px-3 py-1.5 text-sm tabular-nums'
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className='h-24 text-center text-sm text-muted-foreground'
                  >
                    No results.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <DataTablePagination table={table} />
    </div>
  );
}

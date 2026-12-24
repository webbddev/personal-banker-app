'use client';

import * as React from 'react';
import {
  useTable,
  tableFeatures,
  flexRender,
  type ColumnDef,
} from '@tanstack/react-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Landmark, CalendarDays, TrendingUp, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ─────────────────────────────────────────────────────────────
type BondAuction = {
  id: string;
  title: string;
  auctionDate: string;
  gsType: string;
  maturity: string;
  interestRate: number | null;
  createdAt: string;
};

const auctionsFeatures = tableFeatures({});

// ─── Column Definitions ────────────────────────────────────────────────
const columns: ColumnDef<typeof auctionsFeatures, BondAuction>[] = [
  {
    accessorKey: 'title',
    header: 'Title',
    cell: ({ row }) => (
      <span className='text-foreground font-medium text-xs sm:text-sm leading-tight block max-w-[280px] truncate'>
        {row.original.title}
      </span>
    ),
  },
  {
    accessorKey: 'auctionDate',
    header: 'Auction Date',
    cell: ({ row }) => {
      const date = new Date(row.original.auctionDate);
      return (
        <div className='flex items-center gap-2 text-muted-foreground'>
          <CalendarDays className='h-3.5 w-3.5 flex-shrink-0 opacity-60' />
          <span className='text-xs sm:text-sm tabular-nums whitespace-nowrap'>
            {date.toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'gsType',
    header: 'Type of GS',
    cell: ({ row }) => {
      const gsType = row.original.gsType;
      return (
        <span
          title={gsType}
          className='inline-block text-xs font-medium text-muted-foreground truncate max-w-[140px] align-middle'
        >
          {gsType}
        </span>
      );
    },
  },
  {
    accessorKey: 'maturity',
    header: 'Maturity',
    cell: ({ row }) => (
      <span className='text-xs sm:text-sm text-muted-foreground tabular-nums'>
        {row.original.maturity}
      </span>
    ),
  },
  {
    accessorKey: 'interestRate',
    header: 'Interest Rate',
    cell: ({ row }) => {
      const rate = row.original.interestRate;
      if (rate === null || rate === undefined) {
        return (
          <span className='text-xs text-muted-foreground/40 italic'>—</span>
        );
      }
      return (
        <div className='flex items-center gap-1.5'>
          <TrendingUp className='h-3.5 w-3.5 text-teal-600 dark:text-teal-400 flex-shrink-0' />
          <span className='text-sm font-semibold tabular-nums text-teal-600 dark:text-teal-400'>
            {rate.toFixed(2)}%
          </span>
        </div>
      );
    },
  },
];

// ─── Skeleton Loader ───────────────────────────────────────────────────
function TableSkeleton() {
  return (
    <div className='space-y-3'>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className='flex items-center gap-4 px-4 py-3 animate-pulse'
        >
          <div className='h-4 w-[200px] bg-slate-800/60 rounded' />
          <div className='h-4 w-[100px] bg-slate-800/60 rounded' />
          <div className='h-4 w-[120px] bg-slate-800/60 rounded' />
          <div className='h-4 w-[60px] bg-slate-800/60 rounded' />
          <div className='h-4 w-[80px] bg-slate-800/60 rounded' />
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────
export function AuctionsTable({ initialData }: { initialData?: BondAuction[] }) {
  const [data, setData] = React.useState<BondAuction[]>(initialData ?? []);
  const [loading, setLoading] = React.useState(!initialData);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (initialData) return;
    async function fetchAuctions() {
      try {
        const res = await fetch('/api/market-intelligence/auctions');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setLoading(false);
      }
    }
    fetchAuctions();
  }, [initialData]);

  const table = useTable({
    features: auctionsFeatures,
    data,
    columns,
  });

  return (
    <Card className='flex flex-col h-full border border-border bg-card shadow-none rounded-lg'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between text-lg font-semibold tracking-tight'>
          <span>GS Auction Results</span>
          <Landmark className='h-5 w-5 text-muted-foreground' />
        </CardTitle>
        <CardDescription>
          Latest State Securities (VMS) auctions from the Ministry of Finance
        </CardDescription>
      </CardHeader>

      <CardContent className='flex-1'>
        <div className='rounded-lg border border-border bg-card overflow-hidden'>
          {loading ? (
            <div className='h-[400px] flex flex-col items-center justify-center gap-4'>
              <Loader2 className='h-8 w-8 animate-spin text-muted-foreground' />
              <p className='text-sm text-muted-foreground font-medium'>
                Loading auction data...
              </p>
            </div>
          ) : error ? (
            <div className='h-[400px] flex flex-col items-center justify-center gap-2 text-center px-4'>
              <AlertCircle className='h-8 w-8 text-destructive/80 mb-2' />
              <p className='text-sm text-destructive font-semibold uppercase tracking-wider'>
                Failed to load auctions
              </p>
              <p className='text-xs text-muted-foreground font-medium'>
                {error}
              </p>
            </div>
          ) : data.length === 0 ? (
            <div className='h-[400px] flex flex-col items-center justify-center gap-2 text-center px-4'>
              <p className='text-sm text-muted-foreground font-semibold uppercase tracking-wider'>
                No auctions available
              </p>
              <p className='text-xs text-muted-foreground/60'>
                Data will populate after the next sync cycle.
              </p>
            </div>
          ) : (
            <div className='overflow-x-auto'>
              <Table className='w-full min-w-[700px]'>
                <TableHeader className='bg-muted/30'>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow
                      key={headerGroup.id}
                      className='border-b border-border hover:bg-transparent'
                    >
                      {headerGroup.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          className='h-8 text-[11px] font-medium uppercase tracking-wider text-muted-foreground px-3 first:pl-4 last:pr-4'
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
                  {table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className='border-b border-border/60 hover:bg-muted/40 transition-colors'
                    >
                      {row.getAllCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className='py-2.5 px-3 first:pl-4 last:pr-4 text-sm tabular-nums'
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </CardContent>

      {/* ─── Footer ─── */}
      {!loading && !error && data.length > 0 && (
        <CardFooter className='flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/60 pt-4 mt-auto'>
          <div className='flex items-center gap-2'>
            <div className='h-1.5 w-1.5 rounded-full bg-teal-500' />
            <p className='text-[11px] font-medium text-muted-foreground uppercase tracking-wider'>
              Showing {data.length} most recent auctions
            </p>
          </div>
          <p className='text-[10px] text-muted-foreground font-medium'>
            Source: mf.gov.md
          </p>
        </CardFooter>
      )}
    </Card>
  );
}

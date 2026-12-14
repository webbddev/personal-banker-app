import { SidebarInset } from '@/components/ui/sidebar';
import { SiteHeader } from '@/components/site-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function RealCapitalLoading() {
  return (
    <SidebarInset className='w-full min-w-0'>
      <SiteHeader title='Real Capital Preservation' />
      <div className='flex flex-1 flex-col gap-6 py-6 px-4 lg:px-8 w-full max-w-[1680px] mx-auto'>
        <div className='flex items-center justify-between'>
          <Skeleton className='h-8 w-64' />
          <Skeleton className='h-9 w-36' />
        </div>
        <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4'>
          <Skeleton className='h-40 rounded-lg' />
          <Skeleton className='h-40 rounded-lg' />
          <Skeleton className='h-40 rounded-lg' />
          <Skeleton className='h-40 rounded-lg' />
        </div>
        <div className='grid grid-cols-1 xl:grid-cols-2 gap-6'>
          <Skeleton className='h-80 rounded-lg' />
          <Skeleton className='h-80 rounded-lg' />
        </div>
        <Skeleton className='h-64 rounded-lg' />
      </div>
    </SidebarInset>
  );
}

import { redirect } from 'next/navigation';
import { getRealCapitalDashboardData } from '@/app/actions/realCapitalActions';
import { RealCapitalClient } from '@/components/real-capital/RealCapitalClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Real Capital Preservation | Personal Banker App',
  description:
    'Track real purchasing power after expected inflation and monthly spending.',
};

export default async function RealCapitalPage() {
  const data = await getRealCapitalDashboardData();

  if (!data) {
    redirect('/sign-in');
  }

  return <RealCapitalClient data={data} />;
}

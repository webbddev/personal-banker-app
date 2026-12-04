import { TelegramSettings } from '@/components/TelegramSettings';
import { Settings } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { SidebarInset } from '@/components/ui/sidebar';

export default function SettingsPage() {
  return (
    <SidebarInset className='w-full'>
      <SiteHeader title='Settings' />
      <div className='flex flex-1 flex-col w-full'>
        <div className='py-6 px-4 lg:px-8 max-w-4xl mx-auto w-full space-y-6'>
          <div>
            <h1 className='text-lg font-semibold tracking-tight flex items-center gap-2'>
              <Settings className='h-5 w-5 text-muted-foreground' />
              Settings
            </h1>
            <p className='text-sm text-muted-foreground mt-1'>
              Manage your account preferences and notification channels.
            </p>
          </div>

          <div className='grid gap-6'>
            {/* Telegram Integration */}
            <TelegramSettings />
          </div>
        </div>
      </div>
    </SidebarInset>
  );
}

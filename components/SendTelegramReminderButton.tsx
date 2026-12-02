'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Send, Loader2 } from 'lucide-react';
import { sendTelegramReminder } from '@/app/actions/send-reminders';

export function SendTelegramReminderButton() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSendReminder = async () => {
    setIsLoading(true);

    try {
      const result = await sendTelegramReminder();

      if (result.success) {
        toast({
          title: 'Telegram Sent! ✈️',
          description: result.message,
          duration: 5000,
        });
      } else {
        toast({
          title: 'Failed to Send',
          description: result.error,
          variant: 'destructive',
          duration: 5000,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'An unexpected error occurred',
        variant: 'destructive',
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      onClick={handleSendReminder}
      disabled={isLoading}
      variant='outline'
      className='w-full gap-2 rounded-xl border-slate-200 bg-white py-5 text-sm font-normal text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-card dark:text-slate-100 dark:hover:bg-slate-800 sm:w-auto sm:text-base [&_svg]:text-blue-600'
    >
      {isLoading ? (
        <>
          <Loader2 className='h-4 w-4 sm:h-5 sm:w-5 animate-spin' />
          <span className='text-xs sm:text-sm'>Sending...</span>
        </>
      ) : (
        <>
          <Send className='h-4 w-4 sm:h-5 sm:w-5' />
          <span className='text-xs sm:text-sm'>Send Telegram Reminder</span>
        </>
      )}
    </Button>
  );
}

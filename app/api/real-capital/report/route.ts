import { google } from '@ai-sdk/google';
import { Output, streamText } from 'ai';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkUser } from '@/lib/checkUser';
import { buildRealCapitalReportContext } from '@/lib/real-capital-report/context-builder';
import {
  buildReportPrompts,
  REPORT_MODEL_ID,
  saveRealCapitalReport,
} from '@/lib/real-capital-report/generator';
import { realCapitalReportSchema } from '@/lib/real-capital-report/schema';

export const maxDuration = 60;

const requestSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  lens: z.enum(['planning', 'historical']).default('planning'),
  language: z.enum(['en', 'ru']).default('en'),
});

export async function POST(req: NextRequest) {
  try {
    const user = await checkUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json();
    const parsed = requestSchema.safeParse(rawBody);
    if (!parsed.success) { 
      return NextResponse.json(
        { error: 'Invalid request parameters', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { month, lens, language } = parsed.data;
    const context = await buildRealCapitalReportContext({
      month,
      lens,
      userId: user.clerkUserId,
    });

    const { system, prompt } = buildReportPrompts(context, language);

    const result = streamText({
      model: google(REPORT_MODEL_ID),
      output: Output.object({
        schema: realCapitalReportSchema,
      }),
      system,
      prompt,
      onEnd: async ({ output }) => {
        if (!output) return;
        try {
          await saveRealCapitalReport({
            userId: user.clerkUserId,
            context,
            report: output,
            triggerType: 'manual',
            language,
            modelId: REPORT_MODEL_ID,
          });
        } catch (saveErr) {
          console.error('Failed to persist streamed Real Capital report:', saveErr);
        }
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error('Error in POST /api/real-capital/report:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate Real Capital report',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}

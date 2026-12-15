import { google } from '@ai-sdk/google';
import { convertToModelMessages, streamText, type UIMessage } from 'ai';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkUser } from '@/lib/checkUser';
import { prisma } from '@/lib/prisma';
import { buildRealCapitalReportContext } from '@/lib/real-capital-report/context-builder';
import {
  buildReportChatSystemPrompt,
  REPORT_MODEL_ID,
} from '@/lib/real-capital-report/generator';
import { realCapitalReportSchema } from '@/lib/real-capital-report/schema';

export const maxDuration = 60;

const chatRequestSchema = z.object({
  messages: z.array(z.any()),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  lens: z.enum(['planning', 'historical']).default('planning'),
  language: z.enum(['en', 'ru']).default('en'),
  report: z.unknown().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await checkUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json();
    const parsed = chatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid chat payload', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { messages, month, lens, language, report: clientReport } = parsed.data;

    const [savedRow, context] = await Promise.all([
      prisma.realCapitalReport.findUnique({
        where: {
          userId_month_lens_language: {
            userId: user.clerkUserId,
            month,
            lens,
            language,
          },
        },
      }),
      buildRealCapitalReportContext({
        month,
        lens,
        userId: user.clerkUserId,
      }),
    ]);

    const parsedSavedReport = savedRow
      ? realCapitalReportSchema.safeParse(savedRow.reportJson)
      : null;
    const parsedClientReport = clientReport
      ? realCapitalReportSchema.safeParse(clientReport)
      : null;

    const report =
      parsedSavedReport && parsedSavedReport.success
        ? parsedSavedReport.data
        : parsedClientReport && parsedClientReport.success
          ? parsedClientReport.data
          : null;

    const system = buildReportChatSystemPrompt({
      context,
      report,
      language,
    });

    const result = streamText({
      model: google(REPORT_MODEL_ID),
      system,
      messages: await convertToModelMessages(messages as UIMessage[]),
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('Error in POST /api/real-capital/report/chat:', error);
    return NextResponse.json(
      {
        error: 'Failed to answer follow-up question',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}

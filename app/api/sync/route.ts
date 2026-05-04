import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { searchJobEmails, getEmailContent } from '@/lib/gmail';
import { extractApplicationFromEmail } from '@/lib/claude';
import { extractApplicationFromEmailRules } from '@/lib/extractor-rules';
import prisma from '@/lib/prisma';

const extractApplication = process.env.ANTHROPIC_API_KEY
  ? extractApplicationFromEmail
  : extractApplicationFromEmailRules;

const VALID_TIMEFRAMES = ['1m', '3m', '6m', '1y', '2y', 'all'];

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { timeframe = '1y' } = await req.json().catch(() => ({}));
  const newerThan = VALID_TIMEFRAMES.includes(timeframe) ? timeframe : '1y';

  const userId = session.user.id;
  let processed = 0;
  let added = 0;
  const errors: string[] = [];

  const messages = await searchJobEmails(userId, newerThan);

  for (const msg of messages) {
    if (!msg.id) continue;

    const existing = await prisma.application.findUnique({
      where: { emailId: msg.id },
    });
    if (existing) continue;

    try {
      const email = await getEmailContent(userId, msg.id);
      const data = await extractApplication(email);

      if (data) {
        await prisma.application.create({
          data: {
            userId,
            emailId: msg.id,
            company: data.company,
            role: data.role,
            status: data.status,
            appliedAt: new Date(data.appliedAt),
            emailSubject: email.subject,
            emailFrom: email.from,
          },
        });
        added++;
      }
    } catch {
      errors.push(msg.id);
    }

    processed++;
  }

  await prisma.syncState.upsert({
    where: { userId },
    create: { userId, lastSyncAt: new Date() },
    update: { lastSyncAt: new Date() },
  });

  return NextResponse.json({ processed, added, errors: errors.length });
}

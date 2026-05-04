import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [applications, syncState] = await Promise.all([
    prisma.application.findMany({
      where: { userId: session.user.id },
      orderBy: { appliedAt: 'desc' },
    }),
    prisma.syncState.findUnique({
      where: { userId: session.user.id },
    }),
  ]);

  return NextResponse.json({ applications, syncState });
}

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { resume: true },
  });

  return NextResponse.json({ resume: user?.resume ?? '' });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { resume } = await req.json();
  if (typeof resume !== 'string') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { resume },
  });

  return NextResponse.json({ ok: true });
}

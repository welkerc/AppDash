import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import SignInCard from '@/components/SignInCard';
import Dashboard from '@/components/Dashboard';

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return <SignInCard />;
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

  return (
    <Dashboard
      user={session.user}
      initialApplications={applications}
      lastSyncAt={syncState?.lastSyncAt ?? null}
      hasClaude={!!process.env.ANTHROPIC_API_KEY}
    />
  );
}

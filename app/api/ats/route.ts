import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { scoreAts as scoreAtsClaude } from '@/lib/ats-claude';
import { scoreAts as scoreAtsRules } from '@/lib/ats-rules';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { resume, jobDescription, method } = await req.json();

  if (!resume || !jobDescription) {
    return NextResponse.json({ error: 'resume and jobDescription are required' }, { status: 400 });
  }

  if (method === 'claude') {
    if (!process.env.ANTHROPIC_API_KEY) {
      return NextResponse.json({ error: 'Claude requires ANTHROPIC_API_KEY' }, { status: 400 });
    }
    const result = await scoreAtsClaude(resume, jobDescription);
    return NextResponse.json(result);
  }

  const result = scoreAtsRules(resume, jobDescription);
  return NextResponse.json(result);
}

import Anthropic from '@anthropic-ai/sdk';
import type { AtsResult } from './ats';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are an ATS (Applicant Tracking System) expert. Compare a resume against a job description and score the match.

Respond with JSON only — no markdown, no explanation:
{
  "score": <integer 0-100>,
  "matched": [<up to 20 key skills/terms found in both>],
  "missing": [<up to 20 important skills/terms in the JD but absent from the resume>],
  "suggestions": [<3 specific, actionable suggestions to improve the resume for this role>]
}

Scoring:
- 80-100: Strong match, most requirements met
- 60-79: Good match, some gaps
- 40-59: Moderate match, notable gaps
- 0-39: Poor match, major requirements missing

Focus on: technical skills, tools, certifications, methodologies, years of experience, and role-specific keywords.`;

export async function scoreAts(resume: string, jobDescription: string): Promise<AtsResult> {
  const content = `RESUME:\n${resume.slice(0, 4000)}\n\nJOB DESCRIPTION:\n${jobDescription.slice(0, 3000)}`;

  const response = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }] as any,
    messages: [{ role: 'user', content }],
  });

  const text = response.content[0].type === 'text' ? response.content[0].text.trim() : '';
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned) as AtsResult;
}

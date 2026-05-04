import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You extract job application data from emails.

Classify as a job application email if the subject or body contains ANY of these signals:
- "thank you for applying", "thanks for applying", "application received", "application submitted"
- "we received your application", "application confirmation", "you have applied", "applied to"
- "interview", "next steps", "move forward", "hiring process"
- "application update", "application status", "regarding your application"
- "job offer", "offer letter", "rejection", "not moving forward", "other candidates"

If it IS a job application email, respond with this JSON and nothing else:
{"company":"Company Name","role":"Job Title","status":"applied","appliedAt":"ISO 8601 date"}

Status values: "applied" | "phone_screen" | "interview" | "offer" | "rejected" | "withdrawn"

Extraction rules:
- company: extract from subject (e.g. "Thank you for applying to Acme" → "Acme") or sender name
- role: extract from subject if present, otherwise use "Unknown Role"
- status: default to "applied" for confirmation emails; use "rejected" for rejections; "interview" for interview invites
- appliedAt: use the email Date header in ISO 8601 format
- If the body is empty or garbled, classify using the subject and sender alone

Only return null for emails that are clearly NOT job-related (newsletters, receipts, personal emails, etc.).
Respond with valid JSON or null — no explanation, no markdown.`;

export interface ApplicationData {
  company: string;
  role: string;
  status: string;
  appliedAt: string;
}

export async function extractApplicationFromEmail(email: {
  subject: string;
  from: string;
  date: string;
  body: string;
}): Promise<ApplicationData | null> {
  const content = `Subject: ${email.subject}
From: ${email.from}
Date: ${email.date}

${email.body.slice(0, 3000)}`;

  const response = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 256,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }] as any,
    messages: [{ role: 'user', content }],
  });

  const text =
    response.content[0].type === 'text' ? response.content[0].text.trim() : '';

  if (!text || text === 'null') return null;

  // Strip markdown code fences the model sometimes adds despite instructions
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  if (!cleaned || cleaned === 'null') return null;

  try {
    return JSON.parse(cleaned) as ApplicationData;
  } catch {
    return null;
  }
}

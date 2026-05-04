import type { ApplicationData } from './claude';

// Keywords that confirm this is a job application email
const JOB_SIGNALS = [
  'thank you for applying', 'thanks for applying', 'thank you for your application',
  'thanks for your application', 'application received', 'application submitted',
  'application is in', 'successfully applied', 'you have applied', 'we received your application',
  'your application for', 'your application with', 'your application to',
  'application update', 'application status', 'update on your application',
  'regarding your application', 'apply4me', 'interview update', 'interview invitation',
  'confirmation of application', 'thank you for applying', 'thank you for applying',
];

const REJECTION_SIGNALS = [
  'unfortunately', 'regret to inform', 'not moving forward', 'other candidates',
  'no longer', 'not selected', 'decided not to', 'position has been filled',
  'will not be moving', 'not a match', 'pursue other', 'decided to move forward with other',
  'not be continuing', 'not be proceeding', 'chose another',
];

const INTERVIEW_SIGNALS = [
  'interview', 'phone screen', 'video call', 'schedule a call', 'speak with you',
  'next round', 'next stage',
];

const OFFER_SIGNALS = ['job offer', 'offer letter', 'offer of employment', 'pleased to offer'];

// Patterns tried in order — first match wins
// Each returns { company, role } or null
const SUBJECT_PATTERNS: Array<(s: string) => { company: string; role: string } | null> = [
  // "Apply4Me Application Sent, Form Attached: [Role] at [Company]."
  (s) => {
    const m = s.match(/apply4me application sent.*?:\s+(.+?)\s+at\s+(.+?)\.?$/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "Apply4Me: We're Working on Your Application to [Company]"
  (s) => {
    const m = s.match(/apply4me.*?application to\s+(.+?)$/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Thank you for applying to [Role] at [Company]" / "Thank you for applying to our [Role] at [Company]"
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for applying to (?:our\s+)?(.+?)\s+at\s+(.+?)(?:[!.]|$)/i);
    if (!m) return null;
    // Heuristic: if first group looks like a role (has common role words), treat it as role
    const first = m[1].trim();
    const second = m[2].trim();
    if (/manager|engineer|director|analyst|developer|designer|lead|specialist|coordinator|consultant|architect|officer|scientist|strategist|executive|vp|svp|head of/i.test(first)) {
      return { role: first, company: second };
    }
    return { company: first, role: second };
  },
  // "Thank you for applying to [Company] - [Role]!"
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for applying to (.+?)\s+[-–]\s+(.+?)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: m[2].trim() } : null;
  },
  // "Thank you for applying to [Company]" (no role)
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for (?:applying|your application) to (.+?)(?:[!.,]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Thank you for applying" / "Thank You For Applying - [Role]"
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for applying\s*[-–]\s*(.+?)(?:[!.]|$)/i);
    return m ? { company: 'Unknown Company', role: m[1].trim() } : null;
  },
  // "Thank You for Applying @ [Company]!"
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for applying @\s*(.+?)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Thank You For Applying at [Company]"
  (s) => {
    const m = s.match(/thank(?:s)? (?:you )?for applying at\s+(.+?)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Your application for [Role] at [Company]" / "Your application for the [Role] at [Company]"
  (s) => {
    const m = s.match(/your application for (?:the\s+)?(.+?)\s+(?:at|with)\s+(.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "Your application for [Role] (no company)"
  (s) => {
    const m = s.match(/your application for (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: 'Unknown Company' } : null;
  },
  // "Your Application with [Company]" / "Your Application to [Company]"
  (s) => {
    const m = s.match(/your application (?:with|to)\s+(.+?)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "We've received your [Role] application to [Company]!"
  (s) => {
    const m = s.match(/(?:we(?:'ve)? )?received your (.+?) application to (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "We've received your application for [Role] at [Company]"
  (s) => {
    const m = s.match(/received your application for (.+?) at (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "We received your application at [Company]"
  (s) => {
    const m = s.match(/received your application at (.+?)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Confirmation of application received for [code] [Role] (Open)" (Autodesk/Workday)
  (s) => {
    const m = s.match(/confirmation of application received for \S+\s+(.+?)\s+\(open\)/i);
    return m ? { role: m[1].trim(), company: 'Unknown Company' } : null;
  },
  // "Application Received For [Role]" / "Application Received for [Role]"
  (s) => {
    const m = s.match(/application received for (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: 'Unknown Company' } : null;
  },
  // "Application for [code] [Role]" (Workday format)
  (s) => {
    const m = s.match(/^application for \S+\s+(.+?)$/i);
    return m ? { role: m[1].trim(), company: 'Unknown Company' } : null;
  },
  // "[Company]: [Role] Application Update"
  (s) => {
    const m = s.match(/^(.+?):\s+(.+?)\s+application (?:update|status)/i);
    return m ? { company: m[1].trim(), role: m[2].trim() } : null;
  },
  // "[Company] Application Update" / "[Company] Application Status"
  (s) => {
    const m = s.match(/^(.+?)\s+application (?:update|status|submitted|received)(?:[!.]|$)/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Update on your application for [Role] at [Company]"
  (s) => {
    const m = s.match(/update on your application for (?:the\s+)?(.+?)\s+(?:at|role @|@)\s+(.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "Update on your application for [Role]"
  (s) => {
    const m = s.match(/update on your application for (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: 'Unknown Company' } : null;
  },
  // "Update on Your Application for [Role] at [Company]"
  (s) => {
    const m = s.match(/update on your application for (.+?) at (.+?)(?:[!.]|$)/i);
    return m ? { role: m[1].trim(), company: m[2].trim() } : null;
  },
  // "[Company] - Thank you for your application" / "[Company] - Thank you for applying"
  (s) => {
    const m = s.match(/^(.+?)\s+[-–]\s+thank(?:s)? (?:you )?for/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "[Company]: [some message]" — generic colon format, last resort
  (s) => {
    const m = s.match(/^(.+?):\s+.+application/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "Your [Company] Careers Application Is In!" / "Your [Company] Application"
  (s) => {
    const m = s.match(/your (.+?) (?:careers )?application is in/i);
    return m ? { company: m[1].trim(), role: 'Unknown Role' } : null;
  },
  // "[Company] - [Role]" generic dash (last resort)
  (s) => {
    const m = s.match(/^(.+?)\s+[-–]\s+(.+?)(?:[!.]|$)/);
    if (!m) return null;
    const second = m[2].trim();
    if (/manager|engineer|director|analyst|developer|designer|lead|specialist|coordinator|consultant|architect/i.test(second)) {
      return { company: m[1].trim(), role: second };
    }
    return null;
  },
];

function extractCompanyFromSender(from: string): string {
  // "Hagerty <notifications@applyblast.com>" → "Hagerty"
  const displayMatch = from.match(/^"?([^"<]+?)"?\s*</);
  if (displayMatch) {
    let name = displayMatch[1].trim();
    // Remove generic suffixes
    name = name
      .replace(/\s+(hiring team|talent team|talent acquisition|recruiting team|human resources|hr|workday notifications?|workday|via applyall|via ladders)\s*$/i, '')
      .replace(/^noreply[a-z0-9]+com\s*/i, '')
      .trim();
    if (name && name.length > 1 && !/^noreply/i.test(name)) return name;
  }
  // Fall back to domain
  const emailMatch = from.match(/@([^.>]+)\./);
  if (emailMatch) {
    const domain = emailMatch[1];
    if (!['myworkday', 'applyblast', 'applyalljobs', 'greenhouse', 'lever', 'ashbyhq', 'jobvite', 'kula', 'ultipro', 'silkroad', 'pageuppeople', 'paradox', 'paycomonline'].includes(domain)) {
      return domain.charAt(0).toUpperCase() + domain.slice(1);
    }
  }
  return 'Unknown Company';
}

function inferStatus(subject: string, snippet: string): string {
  const text = (subject + ' ' + snippet).toLowerCase();

  if (OFFER_SIGNALS.some((s) => text.includes(s))) return 'offer';
  if (REJECTION_SIGNALS.some((s) => text.includes(s))) return 'rejected';
  if (
    INTERVIEW_SIGNALS.some((s) => subject.toLowerCase().includes(s)) &&
    !/thank you for applying|application received|application submitted/i.test(subject)
  ) {
    return subject.toLowerCase().includes('phone') ? 'phone_screen' : 'interview';
  }
  return 'applied';
}

export function extractApplicationFromEmailRules(email: {
  subject: string;
  from: string;
  date: string;
  body: string;
}): ApplicationData | null {
  const subject = email.subject.trim();
  const lower = subject.toLowerCase();

  if (!JOB_SIGNALS.some((s) => lower.includes(s))) return null;

  let company = 'Unknown Company';
  let role = 'Unknown Role';

  for (const pattern of SUBJECT_PATTERNS) {
    const result = pattern(subject);
    if (result) {
      company = result.company;
      role = result.role;
      break;
    }
  }

  // If we still don't have a company, try the sender
  if (company === 'Unknown Company') {
    company = extractCompanyFromSender(email.from);
  }

  // Clean up common trailing artifacts
  company = company.replace(/[!.,]$/, '').trim();
  role = role.replace(/[!.,]$/, '').trim();

  const status = inferStatus(subject, email.body.slice(0, 500));

  let appliedAt: string;
  try {
    appliedAt = new Date(email.date).toISOString();
  } catch {
    appliedAt = new Date().toISOString();
  }

  return { company, role, status, appliedAt };
}

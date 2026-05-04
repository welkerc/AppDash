import type { AtsResult } from './ats';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'up', 'about', 'into', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'this', 'that',
  'these', 'those', 'it', 'its', 'they', 'them', 'their', 'we', 'our', 'you',
  'your', 'he', 'she', 'his', 'her', 'who', 'which', 'what', 'when', 'where',
  'why', 'how', 'all', 'both', 'each', 'more', 'most', 'other', 'some', 'such',
  'no', 'not', 'only', 'same', 'than', 'too', 'very', 'just', 'also', 'well',
  'new', 'as', 'if', 'while', 'because', 'so', 'any', 'every', 'etc', 'per',
  'via', 'ie', 'eg', 'including', 'strong', 'excellent', 'great', 'good',
  'high', 'large', 'using', 'use', 'used', 'work', 'working', 'ability',
  'skills', 'skill', 'experience', 'role', 'team', 'position', 'job',
]);

function extractKeywords(text: string): string[] {
  const normalized = text.toLowerCase().replace(/[^a-z0-9+#.\-\s]/g, ' ');
  const words = normalized.split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));

  const freq = new Map<string, number>();
  for (const word of words) {
    freq.set(word, (freq.get(word) ?? 0) + 1);
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([word]) => word);
}

export function scoreAts(resume: string, jobDescription: string): AtsResult {
  const keywords = extractKeywords(jobDescription);
  const resumeLower = resume.toLowerCase();

  const matched = keywords.filter((k) => resumeLower.includes(k)).slice(0, 20);
  const missing = keywords.filter((k) => !resumeLower.includes(k)).slice(0, 20);
  const score = keywords.length === 0 ? 0 : Math.round((matched.length / keywords.length) * 100);

  return { score, matched, missing, suggestions: [] };
}

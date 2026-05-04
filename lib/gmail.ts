import { google, gmail_v1 } from 'googleapis';
import prisma from './prisma';

async function getGmailClient(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, provider: 'google' },
  });

  if (!account?.access_token) throw new Error('No Gmail access token found');

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );

  oauth2Client.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token ?? undefined,
    expiry_date: account.expires_at ? account.expires_at * 1000 : undefined,
  });

  oauth2Client.on('tokens', async (tokens) => {
    await prisma.account.updateMany({
      where: { userId, provider: 'google' },
      data: {
        access_token: tokens.access_token ?? account.access_token,
        expires_at: tokens.expiry_date
          ? Math.floor(tokens.expiry_date / 1000)
          : account.expires_at,
      },
    });
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

export async function searchJobEmails(
  userId: string,
  newerThan: string = '1y',
) {
  const gmail = await getGmailClient(userId);

  const parts = [
    '(',
    'subject:"application" OR subject:"applied" OR subject:"interview"',
    'OR subject:"offer" OR subject:"rejection" OR subject:"we received"',
    'OR subject:"thank you for applying" OR subject:"your application"',
    'OR subject:"next steps" OR subject:"hiring"',
    ')',
  ];

  if (newerThan !== 'all') {
    parts.push(`newer_than:${newerThan}`);
  }

  const query = parts.join(' ');
  const messages: { id?: string | null; threadId?: string | null }[] = [];
  let pageToken: string | undefined;

  do {
    const response = await gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults: 500,
      pageToken,
    });

    messages.push(...(response.data.messages ?? []));
    pageToken = response.data.nextPageToken ?? undefined;
  } while (pageToken);

  return messages;
}

export async function getEmailContent(userId: string, messageId: string) {
  const gmail = await getGmailClient(userId);

  const message = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  });

  const headers = message.data.payload?.headers ?? [];
  const subject = headers.find((h) => h.name === 'Subject')?.value ?? '';
  const from = headers.find((h) => h.name === 'From')?.value ?? '';
  const date = headers.find((h) => h.name === 'Date')?.value ?? '';

  // Prefer the Gmail snippet (already clean plain text) over decoded body,
  // which is often raw HTML from automated senders like applyblast.com
  const snippet = message.data.snippet ?? '';
  const rawBody = extractBody(message.data.payload);
  const body = snippet || stripHtml(rawBody);

  return { subject, from, date, body, messageId };
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function extractBody(payload: gmail_v1.Schema$MessagePart | null | undefined): string {
  if (!payload) return '';

  if (payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64url').toString('utf-8');
  }

  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return Buffer.from(part.body.data, 'base64url').toString('utf-8');
      }
    }
    for (const part of payload.parts) {
      const text = extractBody(part);
      if (text) return text;
    }
  }

  return '';
}

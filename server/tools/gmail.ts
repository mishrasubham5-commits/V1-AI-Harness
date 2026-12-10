import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import {
  getDecryptedGmailImapCredentials,
  getDecryptedGmailOAuthCredentials,
  markGmailImapStatus,
  markGmailOAuthStatus,
  saveGmailOAuthCredentials,
  type GmailImapSecretPayload,
} from '../vault.ts';

export const GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export interface GmailProfileInfo {
  emailAddress: string;
  messagesTotal?: number;
  threadsTotal?: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  internalDateMs?: number;
  labelIds?: string[];
  snippet: string;
  bodyText: string;
  isUnread: boolean;
}

export interface SkippedEmailNotice {
  id: string;
  subject: string;
  from: string;
  date: string;
  reason: 'spam_or_trash' | 'otp_or_verification' | 'sensitive_security_code' | 'volume_cap' | 'empty_content';
  detail: string;
}

export interface Gmail24hFetchResult {
  eligibleEmails: GmailMessageSummary[];
  skippedEmails: SkippedEmailNotice[];
  totalFetched: number;
}

export interface GmailAccessDecision {
  allowed: boolean;
  mode: 'public_verified' | 'test_allowlist' | 'disabled';
  reason: string;
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

export function isPublicGmailOAuthEnabled(): boolean {
  return process.env.ENABLE_PUBLIC_GMAIL_OAUTH?.trim().toLowerCase() === 'true';
}

export function getTestAllowlistedEmails(): string[] {
  return (process.env.GMAIL_TEST_USER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isOfflineOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim()
  );
}

export function isGmailLiveAccessAllowed(email?: string | null): GmailAccessDecision {
  if (isPublicGmailOAuthEnabled()) {
    return {
      allowed: true,
      mode: 'public_verified',
      reason: 'Public Gmail OAuth access is enabled.',
    };
  }

  const normalized = email?.trim().toLowerCase() || '';
  const allowlist = getTestAllowlistedEmails();
  if (normalized && allowlist.includes(normalized)) {
    return {
      allowed: true,
      mode: 'test_allowlist',
      reason: 'Authorized OAuth test user allowlist access granted.',
    };
  }

  return {
    allowed: false,
    mode: 'disabled',
    reason:
      'Live public Gmail OAuth is disabled (ENABLE_PUBLIC_GMAIL_OAUTH=false) pending Google OAuth app verification and restricted-scope data-use approval. Use Explore Demo or authorize an allowlisted test account.',
  };
}

export function buildOfflineOAuthUrl(params: {
  state: string;
  redirectUri?: string;
  loginHint?: string;
}): string {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const redirectUri = params.redirectUri?.trim() || process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !redirectUri) {
    throw new Error(
      'Offline Google OAuth client credentials (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_REDIRECT_URI) are not configured on the server.'
    );
  }

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', GMAIL_READONLY_SCOPE);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('include_granted_scopes', 'true');
  url.searchParams.set('prompt', 'consent select_account');
  url.searchParams.set('state', params.state);
  if (params.loginHint?.trim()) {
    url.searchParams.set('login_hint', params.loginHint.trim());
  }
  return url.toString();
}

export async function exchangeGmailAuthCode(params: {
  code: string;
  redirectUri?: string;
}): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAtMs?: number;
  scope: string;
}> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = params.redirectUri?.trim() || process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      'Offline Google OAuth credentials (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REDIRECT_URI) are not configured.'
    );
  }

  const body = new URLSearchParams({
    code: params.code.trim(),
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(12_000),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Failed to exchange Google OAuth code.');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAtMs: typeof data.expires_in === 'number' ? Date.now() + data.expires_in * 1000 : undefined,
    scope: data.scope || GMAIL_READONLY_SCOPE,
  };
}

export async function refreshGmailAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAtMs?: number;
  scope: string;
}> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      'Cannot refresh Gmail OAuth token: GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are not configured.'
    );
  }

  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(12_000),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || 'Gmail OAuth refresh token expired or was revoked. Please reconnect Gmail.'
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresAtMs: typeof data.expires_in === 'number' ? Date.now() + data.expires_in * 1000 : undefined,
    scope: data.scope || GMAIL_READONLY_SCOPE,
  };
}

export async function revokeGmailToken(token: string): Promise<void> {
  if (!token.trim()) return;
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token.trim())}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    // Best-effort revocation at Google OAuth endpoint
  }
}

export async function resolveValidGmailAccessToken(
  uid: string,
  headerAccessToken?: string,
  userEmail?: string | null
): Promise<{ accessToken: string | null; email: string; refreshedEnvelope?: unknown; blockReason?: string }> {
  const stored = getDecryptedGmailOAuthCredentials(uid);
  const targetEmail = stored?.email || userEmail || '';
  const decision = isGmailLiveAccessAllowed(targetEmail);
  if (!decision.allowed) {
    return {
      accessToken: null,
      email: targetEmail,
      blockReason: decision.reason,
    };
  }

  // Prefer fresh in-memory header token if passed on the live request
  if (headerAccessToken?.trim()) {
    return { accessToken: headerAccessToken.trim(), email: targetEmail };
  }

  if (!stored) {
    return { accessToken: null, email: '' };
  }

  const isExpiredOrSoon =
    typeof stored.expiresAtMs === 'number' ? stored.expiresAtMs - Date.now() < 90_000 : false;

  if (!isExpiredOrSoon && stored.accessToken) {
    return { accessToken: stored.accessToken, email: stored.email };
  }

  if (stored.refreshToken && isOfflineOAuthConfigured()) {
    try {
      const refreshed = await refreshGmailAccessToken(stored.refreshToken);
      const saved = saveGmailOAuthCredentials(uid, {
        email: stored.email,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken || stored.refreshToken,
        expiresAtMs: refreshed.expiresAtMs,
        scope: refreshed.scope,
        hasOfflineAccess: true,
      });
      return {
        accessToken: refreshed.accessToken,
        email: stored.email,
        refreshedEnvelope: saved.encryptedEnvelope,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OAuth token refresh failed.';
      markGmailOAuthStatus(uid, 'invalid', msg);
      throw new Error(msg);
    }
  }

  if (stored.accessToken && !isExpiredOrSoon) {
    return { accessToken: stored.accessToken, email: stored.email };
  }

  return {
    accessToken: null,
    email: stored.email,
    blockReason:
      'Your Gmail OAuth session token expired and no offline refresh token is configured. Reconnect Gmail via Google OAuth.',
  };
}

function decodeBase64Url(data: string): string {
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function extractPlainText(part?: GmailPayloadPart): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) {
    return decodeBase64Url(part.body.data);
  }
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      const text = extractPlainText(child);
      if (text) return text;
    }
  }
  if (part.body?.data && (!part.mimeType || part.mimeType.startsWith('text/'))) {
    return decodeBase64Url(part.body.data).replace(/<[^>]+>/g, ' ');
  }
  return '';
}

function getHeader(headers: Array<{ name?: string; value?: string }> | undefined, target: string): string {
  if (!Array.isArray(headers)) return '';
  const found = headers.find((h) => h.name?.toLowerCase() === target.toLowerCase());
  return found?.value?.trim() || '';
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfileInfo> {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('Gmail OAuth token expired or missing read-only permission. Please reconnect Gmail.');
  }
  if (!res.ok) {
    throw new Error(`Gmail profile lookup failed (HTTP ${res.status}).`);
  }

  return (await res.json()) as GmailProfileInfo;
}

export async function searchGmailMessages(
  accessToken: string,
  query: string,
  maxResults = 6
): Promise<GmailMessageSummary[]> {
  const cleanQuery = query.trim().slice(0, 250);
  const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  url.searchParams.set('maxResults', String(Math.min(Math.max(maxResults, 1), 15)));
  if (cleanQuery) {
    url.searchParams.set('q', cleanQuery);
  }

  const listRes = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });

  if (listRes.status === 401 || listRes.status === 403) {
    throw new Error('Gmail OAuth authorization expired or insufficient read-only scope. Please reconnect Gmail in Connected Apps.');
  }
  if (!listRes.ok) {
    throw new Error(`Gmail search failed (HTTP ${listRes.status}).`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
  const refs = listData.messages ?? [];
  if (refs.length === 0) {
    return [];
  }

  const details: Array<GmailMessageSummary | null> = await Promise.all(
    refs.slice(0, Math.min(maxResults, 15)).map(async (ref): Promise<GmailMessageSummary | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!msgRes.ok) return null;
      const msgData = (await msgRes.json()) as {
        id: string;
        threadId: string;
        internalDate?: string;
        snippet?: string;
        labelIds?: string[];
        payload?: GmailPayloadPart & { headers?: Array<{ name?: string; value?: string }> };
      };

      const headers = msgData.payload?.headers;
      const rawBody = extractPlainText(msgData.payload)
        .replace(/\r?\n{3,}/g, '\n\n')
        .trim();

      return {
        id: msgData.id,
        threadId: msgData.threadId,
        subject: getHeader(headers, 'Subject') || '(No Subject)',
        from: getHeader(headers, 'From') || 'Unknown Sender',
        date: getHeader(headers, 'Date') || '',
        internalDateMs: msgData.internalDate ? Number(msgData.internalDate) : undefined,
        labelIds: Array.isArray(msgData.labelIds) ? msgData.labelIds : [],
        snippet: (msgData.snippet || '').trim(),
        bodyText: rawBody.slice(0, 1500),
        isUnread: Array.isArray(msgData.labelIds) && msgData.labelIds.includes('UNREAD'),
      };
    })
  );

  return details.filter((d): d is GmailMessageSummary => d !== null);
}

// --- 24h Daily Brief Filtering, OTP/Spam Exclusion & PII Redaction ---
const OTP_SUBJECT_OR_BODY_REGEX =
  /\b(otp|one[- ]time\s+(?:password|passcode|pin|code)|verification\s+code|2fa|two[- ]factor|mfa\s+code|auth(?:entication)?\s+code|login\s+code|security\s+code|passcode\s+is|confirm\s+your\s+email\s+code|your\s+code\s+is)\b/i;

const PASSWORD_RESET_REGEX =
  /\b(reset\s+your\s+password|password\s+reset\s+link|magic\s+sign[- ]?in\s+link|one[- ]click\s+login)\b/i;

export function redactSensitiveFields(text: string): string {
  return text
    // Mask 13-19 digit card/account sequences preserving only last 4 digits
    .replace(/\b(?:\d[ -]?){12,15}(\d{4})\b/g, '••••-••••-••••-$1')
    // Mask explicit CVV / PIN labels
    .replace(/\b(cvv|cvc|security\s+pin|atm\s+pin)\s*[:#]?\s*\d{3,6}\b/gi, '$1: [REDACTED]')
    // Mask Bearer / token strings if leaked in transactional emails
    .replace(/\b(bearer|token|secret|api[_-]?key)\s*[:=]\s*[A-Za-z0-9._\-]{16,}/gi, '$1: [REDACTED]')
    .trim();
}

export function classifyEmailExclusion(email: GmailMessageSummary): SkippedEmailNotice | null {
  const labels = (email.labelIds || []).map((l) => l.toUpperCase());
  if (labels.includes('SPAM') || labels.includes('TRASH') || labels.includes('DRAFT')) {
    return {
      id: email.id,
      subject: email.subject || '(No Subject)',
      from: email.from || 'Unknown Sender',
      date: email.date || '',
      reason: 'spam_or_trash',
      detail: 'Excluded Spam, Trash, or Draft folder message.',
    };
  }

  const combinedText = `${email.subject}\n${email.snippet}\n${email.bodyText.slice(0, 600)}`;
  if (OTP_SUBJECT_OR_BODY_REGEX.test(combinedText)) {
    return {
      id: email.id,
      subject: email.subject || '(Redacted Verification Email)',
      from: email.from || 'Unknown Sender',
      date: email.date || '',
      reason: 'otp_or_verification',
      detail: 'Excluded one-time passcode (OTP) or 2FA verification email.',
    };
  }

  if (PASSWORD_RESET_REGEX.test(combinedText)) {
    return {
      id: email.id,
      subject: email.subject || '(Redacted Security Email)',
      from: email.from || 'Unknown Sender',
      date: email.date || '',
      reason: 'sensitive_security_code',
      detail: 'Excluded sensitive password reset / magic login link email.',
    };
  }

  if (!email.subject?.trim() && !email.snippet?.trim() && !email.bodyText?.trim()) {
    return {
      id: email.id,
      subject: '(Empty Email)',
      from: email.from || 'Unknown Sender',
      date: email.date || '',
      reason: 'empty_content',
      detail: 'Skipped empty email without subject or body text.',
    };
  }

  return null;
}

export function filterAndSanitize24hEmails(
  rawEmails: GmailMessageSummary[],
  maxEligible = 30
): Gmail24hFetchResult {
  const eligibleEmails: GmailMessageSummary[] = [];
  const skippedEmails: SkippedEmailNotice[] = [];
  const cap = Math.min(Math.max(maxEligible, 1), 40);

  for (const email of rawEmails) {
    const excluded = classifyEmailExclusion(email);
    if (excluded) {
      skippedEmails.push(excluded);
      continue;
    }

    if (eligibleEmails.length >= cap) {
      skippedEmails.push({
        id: email.id,
        subject: email.subject || '(No Subject)',
        from: email.from || 'Unknown Sender',
        date: email.date || '',
        reason: 'volume_cap',
        detail: `Skipped beyond bounded daily analysis cap (${cap} emails).`,
      });
      continue;
    }

    eligibleEmails.push({
      ...email,
      snippet: redactSensitiveFields(email.snippet || '').slice(0, 280),
      bodyText: redactSensitiveFields(email.bodyText || '').slice(0, 1200),
    });
  }

  return {
    eligibleEmails,
    skippedEmails,
    totalFetched: rawEmails.length,
  };
}

export async function fetchRecent24hEmails(
  accessToken: string,
  options?: { maxFetch?: number; maxEligible?: number; lookbackHours?: number }
): Promise<Gmail24hFetchResult> {
  const lookbackHours = options?.lookbackHours ?? 24;
  const afterEpochSec = Math.floor((Date.now() - lookbackHours * 3600 * 1000) / 1000);
  const maxFetch = Math.min(Math.max(options?.maxFetch ?? 45, 1), 50);
  const maxEligible = Math.min(Math.max(options?.maxEligible ?? 30, 1), 40);

  const query = `after:${afterEpochSec} -in:spam -in:trash`;
  const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  url.searchParams.set('maxResults', String(maxFetch));
  url.searchParams.set('q', query);

  const listRes = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(12_000),
  });

  if (listRes.status === 401 || listRes.status === 403) {
    throw new Error('Gmail OAuth authorization expired or missing gmail.readonly scope. Please reconnect Gmail.');
  }
  if (!listRes.ok) {
    throw new Error(`Gmail 24h inbox query failed (HTTP ${listRes.status}).`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
  const refs = listData.messages ?? [];
  if (refs.length === 0) {
    return { eligibleEmails: [], skippedEmails: [], totalFetched: 0 };
  }

  // Fetch details in bounded batches of 10 to avoid Gmail rate spikes
  const rawEmails: GmailMessageSummary[] = [];
  for (let i = 0; i < refs.length; i += 10) {
    const batch = refs.slice(i, i + 10);
    const details = await Promise.all(
      batch.map(async (ref) => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(10_000),
          }
        );
        if (!msgRes.ok) return null;
        const msgData = (await msgRes.json()) as {
          id: string;
          threadId: string;
          internalDate?: string;
          snippet?: string;
          labelIds?: string[];
          payload?: GmailPayloadPart & { headers?: Array<{ name?: string; value?: string }> };
        };

        const headers = msgData.payload?.headers;
        const rawBody = extractPlainText(msgData.payload)
          .replace(/\r?\n{3,}/g, '\n\n')
          .trim();

        return {
          id: msgData.id,
          threadId: msgData.threadId,
          subject: getHeader(headers, 'Subject') || '(No Subject)',
          from: getHeader(headers, 'From') || 'Unknown Sender',
          date: getHeader(headers, 'Date') || '',
          internalDateMs: msgData.internalDate ? Number(msgData.internalDate) : undefined,
          labelIds: Array.isArray(msgData.labelIds) ? msgData.labelIds : [],
          snippet: (msgData.snippet || '').trim(),
          bodyText: rawBody.slice(0, 1400),
          isUnread: Array.isArray(msgData.labelIds) && msgData.labelIds.includes('UNREAD'),
        } satisfies GmailMessageSummary;
      })
    );
    for (const item of details) {
      if (item) rawEmails.push(item);
    }
  }

  return filterAndSanitize24hEmails(rawEmails, maxEligible);
}

// --- Gmail App Password (IMAP over TLS imap.gmail.com:993) Support ---

export function validateGmailAppPasswordInput(email: unknown, appPassword: unknown): {
  email: string;
  appPassword: string;
} {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 320) {
    throw new Error('Please enter a valid Gmail address (e.g., name@gmail.com).');
  }
  if (typeof appPassword !== 'string' || !appPassword.trim()) {
    throw new Error(
      'Please enter your 16-character Google-generated App Password (do not use your regular Gmail password).'
    );
  }

  const cleanEmail = email.trim().toLowerCase();
  const strippedPass = appPassword.replace(/\s+/g, '');
  if (!/^[a-zA-Z0-9]{16}$/.test(strippedPass)) {
    throw new Error(
      'Enter a valid 16-character Google App Password (letters only, e.g., xxxx xxxx xxxx xxxx) generated in Google Account Security → App passwords—not your regular Gmail password.'
    );
  }

  return {
    email: cleanEmail,
    appPassword: strippedPass,
  };
}

function createGmailImapClient(email: string, appPassword: string): ImapFlow {
  return new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: email,
      pass: appPassword,
    },
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 12_000,
    socketTimeout: 25_000,
  });
}

function mapImapError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'IMAP connection failed.');
  if (/authentication|invalid credentials|web login|application-specific password/i.test(raw)) {
    return 'Gmail rejected the App Password. Verify 2-Step Verification is enabled and enter a valid 16-character Google App Password (not your regular Gmail password).';
  }
  return raw;
}

export async function verifyGmailImapCredentials(email: string, appPassword: string): Promise<GmailProfileInfo> {
  const client = createGmailImapClient(email, appPassword);
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX', { readOnly: true });
    let messagesTotal: number | undefined;
    try {
      const mailbox = client.mailbox;
      if (mailbox && typeof mailbox === 'object' && typeof mailbox.exists === 'number') {
        messagesTotal = mailbox.exists;
      }
    } finally {
      lock.release();
    }
    return {
      emailAddress: email,
      messagesTotal,
    };
  } catch (err) {
    throw new Error(mapImapError(err));
  } finally {
    await client.logout().catch(() => {});
  }
}

function parseImapSearchObject(query: string): Record<string, unknown> {
  const q = query.trim();
  if (!q || q.toLowerCase() === 'in:inbox') {
    return { all: true };
  }
  if (q.toLowerCase() === 'is:unread') {
    return { seen: false };
  }
  const fromMatch = q.match(/^from:(\S+)/i);
  if (fromMatch?.[1]) {
    return { from: fromMatch[1] };
  }
  return { text: q.slice(0, 120) };
}

async function fetchImapMessageSummaries(
  client: ImapFlow,
  uids: number[]
): Promise<GmailMessageSummary[]> {
  if (uids.length === 0) return [];
  const fetched = await client.fetchAll(
    uids,
    { uid: true, flags: true, envelope: true, internalDate: true, source: true },
    { uid: true }
  );

  const results: GmailMessageSummary[] = [];
  for (const msg of fetched) {
    let subject = msg.envelope?.subject?.trim() || '(No Subject)';
    let from =
      msg.envelope?.from
        ?.map((f) => (f.name ? `${f.name} <${f.address || ''}>` : f.address || ''))
        .filter(Boolean)
        .join(', ') || 'Unknown Sender';
    let date = msg.internalDate instanceof Date ? msg.internalDate.toUTCString() : '';
    let bodyText = '';

    if (msg.source) {
      try {
        const parsed = await simpleParser(msg.source);
        if (parsed.subject?.trim()) subject = parsed.subject.trim();
        if (parsed.from?.text?.trim()) from = parsed.from.text.trim();
        if (parsed.date) date = parsed.date.toUTCString();
        const plain =
          parsed.text?.trim() ||
          (typeof parsed.html === 'string' ? parsed.html.replace(/<[^>]+>/g, ' ') : '');
        bodyText = plain.replace(/\r?\n{3,}/g, '\n\n').trim();
      } catch {
        // Fallback to envelope headers
      }
    }

    const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 220);
    const isUnread = !msg.flags?.has('\\Seen');
    const internalDateMs =
      msg.internalDate instanceof Date ? msg.internalDate.getTime() : Date.parse(date) || undefined;

    results.push({
      id: `imap_${msg.uid}`,
      threadId: `imap_thread_${msg.uid}`,
      subject,
      from,
      date,
      internalDateMs,
      labelIds: isUnread ? ['INBOX', 'UNREAD'] : ['INBOX'],
      snippet,
      bodyText: bodyText.slice(0, 1400),
      isUnread,
    });
  }

  return results.sort((a, b) => (b.internalDateMs ?? 0) - (a.internalDateMs ?? 0));
}

export async function searchGmailImapMessages(
  creds: GmailImapSecretPayload,
  query: string,
  maxResults = 6
): Promise<GmailMessageSummary[]> {
  const client = createGmailImapClient(creds.email, creds.appPassword);
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX', { readOnly: true });
    try {
      const searchObj = parseImapSearchObject(query);
      const rawUids = await client.search(searchObj, { uid: true });
      const uidList = Array.isArray(rawUids) ? [...rawUids] : [];
      if (uidList.length === 0) return [];
      const limit = Math.min(Math.max(maxResults, 1), 15);
      const recentUids = uidList.sort((a, b) => b - a).slice(0, limit);
      return await fetchImapMessageSummaries(client, recentUids);
    } finally {
      lock.release();
    }
  } catch (err) {
    throw new Error(mapImapError(err));
  } finally {
    await client.logout().catch(() => {});
  }
}

export async function fetchRecent24hImapEmails(
  creds: GmailImapSecretPayload,
  options?: { maxFetch?: number; maxEligible?: number; lookbackHours?: number }
): Promise<Gmail24hFetchResult> {
  const lookbackHours = options?.lookbackHours ?? 24;
  const cutoffMs = Date.now() - lookbackHours * 3600 * 1000;
  // IMAP SINCE is date-granular in server timezone; search 2 days back then filter strictly by timestamp
  const imapSinceDate = new Date(Date.now() - Math.max(lookbackHours + 24, 48) * 3600 * 1000);
  const maxFetch = Math.min(Math.max(options?.maxFetch ?? 45, 1), 50);
  const maxEligible = Math.min(Math.max(options?.maxEligible ?? 30, 1), 40);

  const client = createGmailImapClient(creds.email, creds.appPassword);
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX', { readOnly: true });
    try {
      const rawUids = await client.search({ since: imapSinceDate }, { uid: true });
      const uidList = Array.isArray(rawUids) ? [...rawUids] : [];
      if (uidList.length === 0) {
        return { eligibleEmails: [], skippedEmails: [], totalFetched: 0 };
      }
      const targetUids = uidList.sort((a, b) => b - a).slice(0, maxFetch);
      const summaries = await fetchImapMessageSummaries(client, targetUids);
      const withinWindow = summaries.filter(
        (m) => typeof m.internalDateMs !== 'number' || m.internalDateMs >= cutoffMs
      );
      return filterAndSanitize24hEmails(withinWindow, maxEligible);
    } finally {
      lock.release();
    }
  } catch (err) {
    throw new Error(mapImapError(err));
  } finally {
    await client.logout().catch(() => {});
  }
}

export type ResolvedGmailTransport =
  | {
      mode: 'oauth';
      email: string;
      accessToken: string;
      refreshedEnvelope?: unknown;
    }
  | {
      mode: 'app_password';
      email: string;
      imapCreds: GmailImapSecretPayload;
    }
  | {
      mode: 'none';
      email: string;
      blockReason?: string;
    };

export async function resolveGmailTransport(
  uid: string,
  headerAccessToken?: string,
  userEmail?: string | null
): Promise<ResolvedGmailTransport> {
  const storedOAuth = getDecryptedGmailOAuthCredentials(uid);
  const storedImap = getDecryptedGmailImapCredentials(uid);

  // If user passed an active popup OAuth token or has stored OAuth credentials, try OAuth first
  if (headerAccessToken?.trim() || storedOAuth) {
    const oauthResolved = await resolveValidGmailAccessToken(uid, headerAccessToken, userEmail);
    if (oauthResolved.accessToken) {
      return {
        mode: 'oauth',
        email: oauthResolved.email,
        accessToken: oauthResolved.accessToken,
        refreshedEnvelope: oauthResolved.refreshedEnvelope,
      };
    }
    // If OAuth isn't allowed or expired and no App Password exists, surface reason
    if (!storedImap) {
      return {
        mode: 'none',
        email: oauthResolved.email,
        blockReason: oauthResolved.blockReason,
      };
    }
  }

  if (storedImap) {
    return {
      mode: 'app_password',
      email: storedImap.email,
      imapCreds: storedImap,
    };
  }

  const decision = isGmailLiveAccessAllowed(userEmail);
  return {
    mode: 'none',
    email: userEmail || '',
    blockReason: decision.allowed
      ? undefined
      : 'Connect Gmail in Connected Apps using Google authentication or your Gmail address + 16-character Google App Password.',
  };
}

export async function fetchGmailProfileForUser(
  uid: string,
  headerAccessToken?: string,
  userEmail?: string | null
): Promise<GmailProfileInfo> {
  const transport = await resolveGmailTransport(uid, headerAccessToken, userEmail);
  if (transport.mode === 'oauth') {
    return await fetchGmailProfile(transport.accessToken);
  }
  if (transport.mode === 'app_password') {
    return { emailAddress: transport.email };
  }
  throw new Error(
    transport.blockReason ||
      'Gmail is not connected. Connect via Google OAuth or Gmail App Password in Connected Apps.'
  );
}

export async function searchGmailMessagesForUser(
  uid: string,
  query: string,
  maxResults = 6,
  headerAccessToken?: string,
  userEmail?: string | null
): Promise<GmailMessageSummary[]> {
  const transport = await resolveGmailTransport(uid, headerAccessToken, userEmail);
  if (transport.mode === 'oauth') {
    return await searchGmailMessages(transport.accessToken, query, maxResults);
  }
  if (transport.mode === 'app_password') {
    try {
      return await searchGmailImapMessages(transport.imapCreds, query, maxResults);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'IMAP search failed.';
      if (/rejected the App Password|authentication/i.test(msg)) {
        markGmailImapStatus(uid, 'invalid', msg);
      }
      throw err;
    }
  }
  throw new Error(
    transport.blockReason ||
      'Gmail is not connected. Connect via Google OAuth or Gmail App Password in Connected Apps.'
  );
}

export async function fetchRecent24hEmailsForUser(
  uid: string,
  options?: {
    headerAccessToken?: string;
    userEmail?: string | null;
    maxFetch?: number;
    maxEligible?: number;
    lookbackHours?: number;
  }
): Promise<Gmail24hFetchResult> {
  const transport = await resolveGmailTransport(uid, options?.headerAccessToken, options?.userEmail);
  if (transport.mode === 'oauth') {
    return await fetchRecent24hEmails(transport.accessToken, options);
  }
  if (transport.mode === 'app_password') {
    try {
      return await fetchRecent24hImapEmails(transport.imapCreds, options);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'IMAP 24h inbox fetch failed.';
      if (/rejected the App Password|authentication/i.test(msg)) {
        markGmailImapStatus(uid, 'invalid', msg);
      }
      throw err;
    }
  }
  throw new Error(
    transport.blockReason ||
      'Gmail is not connected. Connect via Google OAuth or Gmail App Password in Connected Apps.'
  );
}

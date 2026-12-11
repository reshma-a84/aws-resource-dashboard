import type { CollectorError } from '../../../shared/types.js';

const ACCESS_DENIED_CODES = new Set([
  'AccessDenied',
  'AccessDeniedException',
  'UnauthorizedOperation',
  'AuthorizationError',
  'AuthorizationErrorException',
  'UnauthorizedException',
  'NotAuthorized',
]);

const MAX_MESSAGE_LENGTH = 300;
const ARN_PATTERN = /arn:aws[a-z-]*:[^\s"']+/g;
const ACCOUNT_ID_PATTERN = /\b\d{12}\b/g;

/**
 * Converts any thrown value into a small, safe error object for the page.
 * ARNs and account IDs are redacted and stack traces are never included,
 * so nothing sensitive is passed to the browser.
 */
export function toCollectorError(err: unknown): CollectorError {
  const e = err as { name?: unknown; Code?: unknown; message?: unknown } | null;
  const code = String(e?.name ?? e?.Code ?? 'UnknownError');
  const rawMessage = typeof e?.message === 'string' ? e.message : 'Unexpected error';
  const message = rawMessage
    .replace(ARN_PATTERN, '[arn]')
    .replace(ACCOUNT_ID_PATTERN, '[account]')
    .slice(0, MAX_MESSAGE_LENGTH);
  return { code, message, accessDenied: ACCESS_DENIED_CODES.has(code) };
}

/** Hides the middle digits of an AWS account ID: 123456789012 -> 1234****9012. */
export function maskAccountId(accountId: string | undefined): string | undefined {
  if (!accountId || accountId.length < 8) return undefined;
  return `${accountId.slice(0, 4)}****${accountId.slice(-4)}`;
}

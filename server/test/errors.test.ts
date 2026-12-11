import { describe, expect, it } from 'vitest';
import { maskAccountId, toCollectorError } from '../src/aws/errors.js';

describe('toCollectorError', () => {
  it('flags access-denied errors', () => {
    const err = Object.assign(new Error('not allowed'), { name: 'AccessDeniedException' });
    expect(toCollectorError(err)).toMatchObject({ code: 'AccessDeniedException', accessDenied: true });
    const ec2 = Object.assign(new Error('nope'), { name: 'UnauthorizedOperation' });
    expect(toCollectorError(ec2).accessDenied).toBe(true);
  });

  it('redacts ARNs and account IDs from messages', () => {
    const err = Object.assign(
      new Error('User: arn:aws:iam::123456789012:user/alice is not authorized in account 123456789012'),
      { name: 'AccessDenied' },
    );
    const { message } = toCollectorError(err);
    expect(message).not.toContain('123456789012');
    expect(message).not.toContain('alice');
    expect(message).toContain('[arn]');
  });

  it('handles non-Error values', () => {
    expect(toCollectorError('weird')).toMatchObject({ code: 'UnknownError', accessDenied: false });
  });
});

describe('maskAccountId', () => {
  it('hides the middle digits', () => {
    expect(maskAccountId('123456789012')).toBe('1234****9012');
    expect(maskAccountId(undefined)).toBeUndefined();
  });
});

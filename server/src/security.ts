import type { NextFunction, Request, Response } from 'express';

/**
 * Rejects requests whose Host header is not this machine's loopback address.
 * Binding to 127.0.0.1 stops other machines connecting, and this check stops
 * DNS-rebinding attacks, where a malicious web page makes the browser send
 * requests to 127.0.0.1 under the attacker's own hostname.
 */
export function hostGuard(allowedHosts: string[]) {
  const allowed = new Set(allowedHosts.map((h) => h.toLowerCase()));
  return (req: Request, res: Response, next: NextFunction) => {
    const host = (req.headers.host ?? '').toLowerCase();
    if (!allowed.has(host)) {
      res.status(403).json({ error: 'Forbidden host' });
      return;
    }
    next();
  };
}

/**
 * Rejects cross-origin browser requests. No CORS headers are ever sent, so
 * other sites cannot read responses; this also stops them triggering work.
 */
export function originGuard(allowedOrigins: string[]) {
  const allowed = new Set(allowedOrigins.map((o) => o.toLowerCase()));
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin !== undefined && !allowed.has(origin.toLowerCase())) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    next();
  };
}

/** The API is read-only: only GET and HEAD are accepted. */
export function readOnlyMethods(req: Request, res: Response, next: NextFunction) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  next();
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      // Recharts sets inline style attributes on SVG elements.
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; '),
  );
  next();
}

# Security design

This document records the threat model and the security decisions behind the
dashboard. The short version is in the [README](../README.md#security-design).

## Goals

1. **No write path to AWS.** Neither the code nor the credentials it uses can change the account.
2. **No credential exposure.** Credentials never reach the browser, the repository, logs or the network beyond AWS's own endpoints.
3. **No data exposure off the machine.** Inventory data is only reachable from the local user's own browser.
4. **Graceful degradation.** Missing permissions reduce what is shown; they never break the page.

## Assets

| Asset | Where it lives |
| --- | --- |
| AWS credentials | `~/.aws/credentials`, `~/.aws/sso/cache` or the environment; read only by the AWS SDK inside the API process |
| Account inventory (resource names, IDs, quota usage) | In memory in the API process for up to 60 s; in the browser tab while open |
| Account ID and caller ARN | Masked or reduced before leaving the API |

## Trust boundaries

```
[ Browser tab ] --HTTP, loopback--> [ Local API process ] --HTTPS, SigV4--> [ AWS APIs ]
     untrusted-ish                      trusted                               trusted
```

The browser is treated as partially trusted: it is the user's own, but any website open
in it can send requests to `127.0.0.1`. The API therefore authenticates requests by
**where they come from** (Host and Origin headers), not just by network reachability.

## Threats and controls (STRIDE)

| Category | Threat | Control | Where |
| --- | --- | --- | --- |
| Spoofing | A malicious site rebinds its DNS name to 127.0.0.1 and reads the API | Host header allowlist (`127.0.0.1:<port>`, `localhost:<port>`) | `server/src/security.ts` `hostGuard` |
| Spoofing | Cross-site requests from another origin | Origin allowlist, no CORS headers sent | `originGuard` |
| Tampering | The dashboard is used to modify resources | Only `Describe*` / `List*` / `Get*` SDK commands are imported; least-privilege read-only IAM policy; API accepts only GET/HEAD | `collectors/`, `docs/iam-policy.json`, `readOnlyMethods` |
| Repudiation | Unclear who made the calls | All calls are signed by the configured identity and appear in CloudTrail under that principal; a dedicated role makes them easy to filter | IAM setup |
| Information disclosure | Keys in source, `.env` or browser storage | SDK provider chain only; `.env` is for non-secret settings and is git-ignored; page has no credential code path | `aws/clients.ts`, `.gitignore` |
| Information disclosure | Error messages leak ARNs, account IDs or stack traces | Errors normalised to code + short message with ARNs/account IDs redacted; stack traces only logged to the local terminal | `aws/errors.ts`, `app.ts` |
| Information disclosure | Other hosts on the LAN reach the API or dev server | Both bind to 127.0.0.1 with `strictPort` | `config.ts`, `web/vite.config.ts` |
| Information disclosure | Responses cached by the browser or proxies | `Cache-Control: no-store` on all API responses | `app.ts` |
| Denial of service | Refresh storms throttle the account's APIs for other workloads | 60 s cache, in-flight de-duplication, forced refresh limited to one per 10 s, bounded concurrency, adaptive retry | `cache.ts`, `dashboard.ts`, `util.ts` |
| Elevation of privilege | Script injection in the page | React output escaping, strict CSP (`script-src 'self'`, `frame-ancestors 'none'`, `base-uri 'none'`) | `security.ts` |
| Supply chain | Compromised or vulnerable dependency | Small dependency set, committed lockfile, `npm audit` in CI, Dependabot | `.github/` |

## Design decisions

- **Local API instead of calling AWS from the browser.** A browser SDK would need credentials in the page, where any script or extension could read them.
- **Named profile instead of keys in config.** Works with SSO / IAM Identity Center and `credential_process`, so short-lived credentials are the default path rather than an add-on.
- **Least-privilege policy instead of `ReadOnlyAccess`.** `ReadOnlyAccess` includes data-plane reads such as `s3:GetObject` and `dynamodb:Scan`. The dashboard only needs control-plane metadata, so the policy grants 23 metadata actions and nothing that reads stored data.
- **Per-card failure isolation.** Each service/region runs independently, so an SCP or missing permission in one place does not hide the rest of the account.
- **Masked account ID.** The page shows `1234****9012`, which is enough to confirm the right account during a screen share without exposing the full ID.

## Out of scope

- Multi-user or remote hosting. Hosting this for a team would need authentication (for example an ALB with OIDC or IAM Identity Center), TLS and a server-side role, and is a different threat model.
- Protecting against malware already running as the same OS user, which could read `~/.aws` directly.

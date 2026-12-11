# AWS Resource & Quota Dashboard

A **read-only, local** dashboard that shows what is running in an AWS account across
several regions, whether each resource is active, and how close the account is to its
**Service Quotas** limits.

It runs entirely on your own machine. The browser never holds AWS credentials, the API
only listens on `127.0.0.1`, and every AWS call is a read-only `Describe*`, `List*` or
`Get*` call made with your existing AWS CLI profile.

![Dashboard in light mode](docs/images/dashboard-light.png)

<details>
<summary>Dark mode</summary>

![Dashboard in dark mode](docs/images/dashboard-dark.png)

</details>

_Screenshots use the built-in demo data (`npm run demo`), not a real account._

## Features

- **12 services, many regions:** EC2, EBS, VPC (VPCs and Elastic IPs), Security Groups,
  S3, RDS, DynamoDB, Lambda, API Gateway (REST, HTTP, WebSocket), ECS, EKS and Elastic
  Load Balancing (ALB, NLB, GWLB).
- **Active vs inactive:** stopped instances, unattached volumes and Elastic IPs, unused
  security groups and under-replicated ECS services stand out, since they usually mean
  wasted spend or drift.
- **Quota usage:** 12 quotas (VPCs, Elastic IPs, On-Demand vCPUs, Lambda concurrency,
  RDS instances, load balancers and more) shown as used / limit bars that turn amber at
  70% and red at 90%.
- **Region switcher** with an all-regions view, **Refresh** button and automatic refresh
  every 5 minutes.
- **Searchable resource table** with name, ID, region and status.
- **Partial-failure tolerant:** a missing permission or disabled region only affects that
  one card ("No permission in us-west-2"); everything else still loads.
- **Light and dark theme**, following the OS by default.
- **Demo mode** with sample data, for trying it out without an AWS account.

## Architecture

```mermaid
flowchart LR
  subgraph Mac["Your computer (loopback only)"]
    B["Browser<br/>React dashboard<br/>127.0.0.1:5173"]
    A["Local API<br/>Node + Express<br/>127.0.0.1:4000"]
    P[("~/.aws<br/>CLI profile")]
  end
  AWS["AWS APIs<br/>read-only calls"]

  B -- "GET /api/dashboard" --> A
  A -- "credentials resolved<br/>by AWS SDK" --> P
  A -- "Describe / List / Get<br/>(SigV4, HTTPS)" --> AWS
```

| Part | Folder | Built with | Role |
| --- | --- | --- | --- |
| Dashboard page | [`web/`](web) | React 19, TypeScript, Vite, Tailwind CSS 4, Recharts | Tiles, charts, quota bars, table. Talks only to `/api` on its own origin. |
| Local API | [`server/`](server) | Node 22+, Express 5, AWS SDK for JavaScript v3 | Calls AWS, normalises results, caches them, serves JSON. |
| Shared types | [`shared/`](shared) | TypeScript | One data contract for both sides. |

### How a refresh works

1. The page calls `GET /api/dashboard` (or `?refresh=1` from the Refresh button).
2. The API returns the cached snapshot if it is younger than 60 seconds. Concurrent
   requests share one collection, and forced refreshes are limited to one every 10 seconds.
3. Otherwise it resolves the caller identity with STS, then runs **one collector per
   service per region in parallel** (S3 once, globally). Each collector pages through
   results with SDK paginators and limits per-item `Describe` calls to 5 in flight.
   Clients use the SDK's **adaptive retry mode** to back off when throttled.
4. Usage counts are paired with limits from the **Service Quotas API**. The account's
   applied value is used when set, otherwise the AWS default. Limits are cached for an hour.
5. The page filters the snapshot by region locally, so switching regions is instant.

### Code map

```
server/src/
  index.ts              entry point: binds 127.0.0.1, wires the service
  app.ts                Express app, routes, security middleware
  security.ts           Host / Origin guards, read-only methods, security headers
  config.ts             profile, regions, port, cache TTLs (from .env)
  dashboard.ts          identity check, parallel collection, cached snapshot service
  quotas.ts             quota definitions, Service Quotas lookups, 70/90% thresholds
  cache.ts              TTL cache with in-flight de-duplication
  aws/clients.ts        one SDK client set per region, shared credential provider
  aws/errors.ts         safe error objects (ARNs and account IDs redacted)
  collectors/*.ts       one file per service
  demo.ts               sample data for demo mode
web/src/
  App.tsx               page layout
  derive.ts             region filtering, per-service summaries, totals
  hooks/                data loading with auto refresh, theme
  components/           header, tiles, donut, stacked bar, cards, quota bars, table
```

Adding a service means writing one collector and adding one line to
[`server/src/collectors/index.ts`](server/src/collectors/index.ts).

## Security design

The design goal is that running this dashboard **cannot change anything in the AWS
account and cannot leak credentials or account data off the machine.**

| Threat | Control |
| --- | --- |
| Credentials exposed to the browser or committed to git | The browser never sees credentials. The API uses the AWS SDK default provider chain with a named profile, so keys stay in `~/.aws` (or better, short-lived **IAM Identity Center / SSO** credentials). `.env` holds only non-secret settings and is git-ignored. |
| Dashboard used to modify resources | Code only calls read operations, and the recommended IAM policy grants only those (below). Even a bug cannot write. The API itself only accepts `GET` / `HEAD`. |
| Another machine on the network reads your inventory | Both the API and the Vite dev server bind to `127.0.0.1`, never `0.0.0.0`. |
| A malicious website reads the API from your browser (DNS rebinding, CSRF-style probing) | The API rejects any request whose `Host` header is not `127.0.0.1` / `localhost` on the expected port, rejects foreign `Origin` headers, and sends no CORS headers. |
| Clickjacking or injected scripts in the page | Strict `Content-Security-Policy` (`script-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `nosniff`, `no-referrer`. React escapes all rendered values. |
| Sensitive details leaking through error messages | Errors are reduced to an error code and short message, with ARNs and 12-digit account IDs redacted. Stack traces are only logged locally. The account ID is shown masked (`1234****9012`). |
| Hammering AWS APIs / throttling | 60 s snapshot cache, in-flight de-duplication, forced-refresh rate limit, bounded per-item concurrency, adaptive retries. |
| Vulnerable dependencies | Small dependency set, lockfile committed, `npm audit` in CI, Dependabot updates. |

See [docs/SECURITY_DESIGN.md](docs/SECURITY_DESIGN.md) for the full threat model and
design decisions.

### Least-privilege IAM policy

AWS's managed `ReadOnlyAccess` policy works, but it grants far more than this tool needs
(for example `s3:GetObject` on every bucket and `secretsmanager:DescribeSecret`). The
policy in [`docs/iam-policy.json`](docs/iam-policy.json) grants only the 23 actions the
code actually calls, and none of them can read data inside a resource:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "InventoryReadOnly",
      "Effect": "Allow",
      "Action": [
        "ec2:DescribeInstances", "ec2:DescribeVolumes", "ec2:DescribeVpcs",
        "ec2:DescribeAddresses", "ec2:DescribeSecurityGroups", "ec2:DescribeNetworkInterfaces",
        "s3:ListAllMyBuckets",
        "rds:DescribeDBInstances",
        "dynamodb:ListTables", "dynamodb:DescribeTable",
        "lambda:ListFunctions", "lambda:GetFunctionConfiguration",
        "ecs:ListClusters", "ecs:DescribeClusters", "ecs:ListServices", "ecs:DescribeServices",
        "eks:ListClusters", "eks:DescribeCluster",
        "elasticloadbalancing:DescribeLoadBalancers",
        "cloudwatch:GetMetricData"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ApiGatewayReadOnly",
      "Effect": "Allow",
      "Action": "apigateway:GET",
      "Resource": ["arn:aws:apigateway:*::/restapis", "arn:aws:apigateway:*::/apis"]
    },
    {
      "Sid": "ServiceQuotasReadOnly",
      "Effect": "Allow",
      "Action": ["servicequotas:GetServiceQuota", "servicequotas:GetAWSDefaultServiceQuota"],
      "Resource": "*"
    }
  ]
}
```

`sts:GetCallerIdentity` needs no permission. Optional hardening: add an
`aws:RequestedRegion` condition limited to the regions you monitor, and attach the policy
to a dedicated role you assume (via SSO or `role_arn` in your profile) rather than to an
IAM user with long-term keys.

## Getting started

### Prerequisites

- Node.js 22 or later (`node -v`) and npm
- AWS CLI v2 with a working profile: `aws sts get-caller-identity --profile <name>`
  should print your account. For SSO profiles run `aws sso login --profile <name>` first.
- The IAM policy above (or `ReadOnlyAccess`) attached to that identity

### Install and run

```bash
git clone https://github.com/reshma-a84/aws-resource-dashboard.git
cd aws-resource-dashboard
npm install
cp .env.example .env      # then set DASHBOARD_AWS_PROFILE and DASHBOARD_REGIONS
npm run dev
```

The page opens at <http://127.0.0.1:5173>. Stop it with `Ctrl + C`.

To try it without AWS, run `npm run demo` instead.

### Configuration (`.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `DASHBOARD_AWS_PROFILE` | `AWS_PROFILE`, else `default` | AWS CLI profile to use |
| `DASHBOARD_REGIONS` | `us-east-1` | Comma-separated regions, e.g. `us-east-1,us-west-2,ap-south-1` |
| `DASHBOARD_API_PORT` | `4000` | Local API port (always on 127.0.0.1) |
| `DASHBOARD_CACHE_TTL_SECONDS` | `60` | How long a snapshot is reused |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (with reload) and page (with hot reload) together |
| `npm run demo` | Same, with sample data and no AWS calls |
| `npm start` | Builds the page and serves everything from the API on <http://127.0.0.1:4000> |
| `npm test` | Unit tests (Vitest): quotas, cache, error redaction, security middleware, collectors with mocked AWS SDK |
| `npm run typecheck` | TypeScript checks for both parts |

## What is tracked

| Service | Counted | Active / inactive |
| --- | --- | --- |
| EC2 | Instances (terminated excluded) | running / stopped |
| EBS | Volumes | in-use / available (unattached) |
| VPC | VPCs, Elastic IPs | available; Elastic IP attached / unattached |
| Security Groups | Groups | referenced by a network interface / unused |
| S3 (global) | Buckets, by bucket region | exists |
| RDS | DB instances | available / stopped |
| DynamoDB | Tables | ACTIVE / archived |
| Lambda | Functions | Active / Inactive (Failed shown as other) |
| API Gateway | REST, HTTP and WebSocket APIs | count |
| ECS | Clusters, services | running tasks = desired / desired 0 |
| EKS | Clusters | ACTIVE |
| Load Balancers | ALB, NLB, GWLB | active |

| Quota | Code | Usage source |
| --- | --- | --- |
| VPCs per Region | `vpc/L-F678F1CE` | VPC count |
| Elastic IPs | `ec2/L-0263D0A3` | Elastic IP count |
| VPC security groups per Region | `vpc/L-E79EC296` | Security group count |
| Running On-Demand Standard vCPUs | `ec2/L-1216C47A` | vCPUs of running On-Demand A, C, D, H, I, M, R, T, Z instances |
| Lambda concurrent executions | `lambda/L-B99A9384` | 1-hour peak of the `ConcurrentExecutions` CloudWatch metric |
| RDS DB instances | `rds/L-7B6409FD` | DB instance count |
| DynamoDB tables | `dynamodb/L-F98FE922` | Table count |
| ECS clusters | `ecs/L-21C621EB` | Cluster count |
| EKS clusters | `eks/L-1194D53C` | Cluster count |
| Application / Network Load Balancers | `elasticloadbalancing/L-53DA6B97`, `L-69A177A2` | Load balancer count by type |
| S3 general purpose buckets | `s3/L-DC2B2D3D` | Bucket count (global) |

Quota codes are defined in [`server/src/quotas.ts`](server/src/quotas.ts). List others
with `aws service-quotas list-service-quotas --service-code <code>`.

## Roadmap

- Cost signals for idle resources (unattached EBS and Elastic IPs, stopped instances with volumes)
- Security posture checks (security groups open to `0.0.0.0/0`, public S3 buckets) via read-only APIs
- Multi-account view through AWS Organizations and a read-only cross-account role
- Export of the resource table to CSV

## License

[MIT](LICENSE)

---

Built with [Claude Code](https://claude.com/claude-code).

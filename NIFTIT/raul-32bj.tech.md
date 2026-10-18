# 32BJ SEIU Website - Technical Architecture Brief

### Next.js + Strapi on AWS

**Purpose of this document:** A reference for the dev team (and anyone fielding questions in client meetings) that lays out the proposed architecture, the AWS and third-party services behind it, and how each piece maps back to the RFP's scope of work. It is written to be defensible in front of 32BJ's IT/Data/Comms committee, not just internally accurate.

**Assumptions made** (flag these in the next internal review, since they drive several downstream decisions):

- Traffic is "spiky, not constantly massive": baseline member/public traffic most of the year, with sharp surges during contract campaigns, press moments, or a viral member story/OpEd. The architecture is built to auto-scale for that pattern rather than for sustained Amazon-scale load.
- No AWS spend ceiling was given, so this brief presents a right-sized default plus a lower-cost variant for non-critical environments (staging, low-traffic microsites).
- 32BJ's member portal, dues portal, and Member Leader App are separate existing systems this site links to and exchanges data with, not systems this project is rebuilding.
- "Internal database (v10)" is an existing system with (or requiring) an API/webhook surface; this brief assumes an integration layer rather than a direct DB connection, since direct connections to an internal DB from a public-facing stack is a security anti-pattern regardless of vendor.
- Non-Google analytics is a hard requirement (per the RFP), so this brief gives a self-hosted and a SaaS option rather than picking one unilaterally.

---

## 1. Architecture at a Glance

```mermaid
flowchart TB
    U["Members & Public Visitors"]

    subgraph EDGE["Edge / DNS Layer"]
        R53["Route 53 (DNS)"]
        CF["CloudFront (CDN)"]
        WAF["AWS WAF + Shield"]
    end

    subgraph APP["Application Layer (Private VPC Subnets)"]
        ALB["Application Load Balancer"]
        NEXT["Next.js SSR/ISR<br/>ECS Fargate Service"]
        STRAPI["Strapi CMS API<br/>ECS Fargate Service"]
    end

    subgraph DATA["Data Layer"]
        RDS[("Aurora PostgreSQL<br/>(Multi-AZ)")]
        REDIS[("ElastiCache Redis<br/>(cache & sessions)")]
        S3M[("S3 - Media, Assets,<br/>Backups")]
        SEARCH[("OpenSearch / Algolia<br/>(site search)")]
    end

    subgraph INTEG["Integrations"]
        EA["EveryAction CRM"]
        V10["Internal v10 Database<br/>(via integration layer)"]
        AN["Non-Google Analytics<br/>(Matomo / Fathom)"]
        PS["PhotoShelter"]
        SOC["Social Platform APIs<br/>(Meta / X embeds)"]
        LA["Member Leader App"]
    end

    U --> R53 --> CF --> WAF --> ALB
    ALB --> NEXT
    NEXT --> STRAPI
    NEXT --> REDIS
    NEXT -.-> CF
    STRAPI --> RDS
    STRAPI --> S3M
    STRAPI --> SEARCH
    STRAPI --> LA
    NEXT --> EA
    NEXT --> AN
    STRAPI --> PS
    STRAPI --> SOC
    EA <--> V10
```

**Why this shape:** Next.js and Strapi run as two independently scalable ECS Fargate services rather than one monolith. Editorial load on Strapi (content team publishing press releases, member stories, division pages) never competes for resources with public-facing traffic spikes on the Next.js front end, and the two can be deployed, scaled, and patched on separate schedules.

---

## 2. Core Technology Stack

| Layer               | Choice                                 | Notes                                                                                       |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| Frontend framework  | Next.js (App Router)                   | SSR for dynamic/personalized pages, SSG/ISR for press releases, division pages, event pages |
| CMS                 | Strapi (headless, self-hosted)         | Full control over data residency and content modeling; runs in the same VPC                 |
| Container runtime   | AWS Fargate (ECS)                      | No servers to patch; scales the two services independently                                  |
| Database            | Amazon Aurora PostgreSQL               | Multi-AZ, automated failover, read replica option for reporting load                        |
| Cache/session store | Amazon ElastiCache (Redis)             | Page-fragment cache, rate-limit counters, session store if needed                           |
| Object storage      | Amazon S3                              | Media library, static export assets, backups, log archives                                  |
| CDN                 | Amazon CloudFront                      | Global edge caching, image/asset delivery, custom cache behaviors per route                 |
| Search              | Amazon OpenSearch Service _or_ Algolia | Powers the RFP's requested site search button; see Section 12                               |
| IaC                 | Terraform (or AWS CDK)                 | Every environment (dev/staging/prod) is defined in code, not clicked together               |
| CI/CD               | GitHub Actions -> Amazon ECR -> ECS    | Build, test, scan, deploy pipeline                                                          |

---

## 3. Frontend Layer - Next.js

- **Rendering strategy:** Static Generation (SSG) with Incremental Static Regeneration (ISR) for content that changes on a schedule (press releases, member stories, division/district pages). Server-Side Rendering (SSR) only where content must be fresh on every request (e.g., a "Find your Rep" lookup tool). This keeps origin (Strapi) load low even under a traffic surge, since most pages are served from cache.
- **Hosting:** Containerized Next.js app (standalone output mode) running on ECS Fargate behind an Application Load Balancer, fronted by CloudFront. This is the more operationally standard choice for an enterprise consulting engagement versus AWS Amplify Hosting; Amplify is simpler to stand up but gives less control over networking, WAF placement, and multi-service coordination with Strapi in the same VPC. Worth a quick discussion with the team if faster time-to-launch outweighs that control.
- **Images:** Next/Image component backed by an S3 origin and CloudFront, with on-the-fly resizing via a Lambda@Edge or CloudFront Functions image handler (or the AWS-provided "serverless image handler" reference architecture).
- **SEO plumbing:** Next.js Metadata API for per-page titles/OG tags, automated `sitemap.xml` and `robots.txt` generation (locale-aware, see Section 11), JSON-LD structured data for press releases, events, and org info (schema.org `Organization`, `NewsArticle`, `Event`).
- **Forms:** All form submissions (membership sign-up, EveryAction actions, story submission/release forms) post to a Next.js API route, which does not talk to EveryAction or the v10 database directly. See Section 10 for why.

---

## 4. CMS Layer - Strapi

- Runs as its own ECS Fargate service, in a private subnet, reachable only by the Next.js service and the admin team (via a separate authenticated path, not public).
- **Suggested content types**, mapped to the RFP's site directory: `PressRelease`, `MemberStory`, `OpEd`, `Division` (Commercial, Residential, Security, Airports, Schools, Higher Ed, Coffee, Food Processing, NCFO), `District`, `Event/Campaign Page`, `Committee` (Art Show, Latino Caucus, AFRAM, AAPI), `StaffPosition`, `MagazineIssue` (Building Strength), `Leader`/`Officer`. Each is locale-aware (see Section 11).
- **Media library:** Strapi's upload provider is configured against S3, not local disk, so uploaded photos/video referenced by the Member Leader App and PhotoShelter integration are durable and CDN-delivered.
- **Admin access:** Strapi's built-in RBAC covers most needs (Comms editors vs. IT admins vs. HR staff posting open positions). SSO into the Strapi admin panel via Microsoft 365/Azure AD is worth adding given 32BJ's IT department context, rather than a separate password to manage.
- **Content preview:** Next.js draft mode wired to Strapi so editors can preview unpublished content on the live site design before it goes public.

---

## 5. Data Layer

| Service                      | Role                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| Aurora PostgreSQL (Multi-AZ) | Primary datastore for Strapi content                                                  |
| Read replica (optional)      | Offloads reporting/analytics queries so they never compete with live traffic          |
| ElastiCache Redis            | Next.js page-fragment/API response caching, rate limiting, optional session store     |
| S3                           | Media assets, static exports, DB snapshots, log archives, PhotoShelter-sourced images |
| OpenSearch or Algolia        | Full-text site search index, kept in sync with Strapi via webhooks on publish/update  |

Aurora Serverless v2 is worth considering for the database tier specifically because of the "spiky" traffic pattern: it scales compute capacity up during a campaign surge and back down afterward, rather than paying for peak capacity 24/7.

---

## 6. Networking & Edge

```mermaid
flowchart LR
    Internet --> R53["Route 53"]
    R53 --> CF["CloudFront"]
    CF --> WAF["AWS WAF<br/>(managed rule sets + custom rules)"]
    WAF --> ALB["ALB (public subnet)"]
    ALB --> NextSvc["Next.js Fargate tasks<br/>(private subnet)"]
    NextSvc --> StrapiSvc["Strapi Fargate tasks<br/>(private subnet, no public route)"]
    StrapiSvc --> NAT["NAT Gateway"]
    NAT --> Internet
```

- **VPC design:** Public subnets hold only the ALB. Fargate tasks for both Next.js and Strapi sit in private subnets with no direct inbound internet route; outbound internet access (for third-party API calls) goes through a NAT Gateway.
- **DNS/TLS:** Route 53 for `seiu32bj.org` and any campaign subdomains; AWS Certificate Manager (ACM) issues and auto-renews TLS certificates for CloudFront and the ALB.
- **Domain consolidation (RFP item 9, the digital audit):** Route 53 gives a clean inventory of every domain/subdomain 32BJ owns. Retired microsites can be 301-redirected at the CloudFront/Lambda@Edge layer rather than left to rot, which also protects any SEO equity worth keeping.

---

## 7. Security Architecture

Security has to satisfy both "protect member data" and "keep the union's mail servers off blacklists," per the RFP's IT coordination requirement.

- **Edge protection:** AWS WAF with the AWS Managed Rules (OWASP Top 10, known bad inputs, IP reputation lists) plus custom rate-based rules on form endpoints. AWS Shield Standard is included by default; Shield Advanced is worth a conversation if 32BJ expects to be a DDoS target during a high-profile contract fight (unions and campaign-adjacent sites are not an unusual target).
- **Secrets:** AWS Secrets Manager for DB credentials, Strapi admin JWT secret, and third-party API keys (EveryAction, PhotoShelter, analytics). Nothing is stored in environment files checked into git.
- **Encryption:** TLS everywhere in transit (ACM-issued certs); encryption at rest via KMS for RDS, S3, and EBS/Fargate ephemeral storage.
- **IAM:** Least-privilege task roles per Fargate service; the Next.js service, for example, has no IAM permission to touch the RDS instance directly, only to call Strapi's API.
- **Monitoring/detection:** GuardDuty for threat detection, AWS Config for configuration drift/compliance checks, CloudTrail for full audit logging of who changed what in the AWS account.
- **Email deliverability:** If transactional or bulk email (form confirmations, campaign blasts) is sent from AWS (SES) rather than 32BJ's existing mail servers, proper SPF/DKIM/DMARC alignment is set up specifically so it does not conflict with or get confused with the union's existing mail servers, addressing the RFP's explicit blacklist concern.
- **Dependency/code scanning:** Dependabot or Snyk in the CI pipeline for both the Next.js and Strapi codebases; container image scanning in ECR before deploy.
- **Accessibility as a security/compliance adjacent item:** WCAG 2.1 AA is worth budgeting for given the member-facing, multilingual, public-sector-adjacent nature of the site.

---

## 8. Scalability & Traffic Handling

- **Auto-scaling:** ECS Fargate services scale on request count per target and CPU/memory utilization. Next.js scales independently from Strapi, since a public traffic spike (a press moment) does not need Strapi to scale in lockstep.
- **Caching absorbs most of the spike:** Because most pages are statically generated with ISR, CloudFront serves the majority of a traffic surge straight from the edge without hitting the Fargate tasks at all. This is the single biggest lever for "handle large traffic if needed" without over-provisioning compute.
- **Decoupling writes from the request path:** Form submissions (petitions, sign-ups, story submissions) go onto an SQS queue rather than synchronously calling EveryAction or the v10 database inline. If either of those systems is slow or down during a surge, the website itself does not go down with it. See Section 10.
- **Database headroom:** Aurora Serverless v2 or a provisioned instance with a read replica, sized so reporting/analytics queries do not starve the live site.
- **Load testing:** k6 or Artillery scripted load tests against staging before any known high-traffic event (a scheduled contract announcement, a major press push) rather than finding out live.

---

## 9. CI/CD, Infrastructure-as-Code & Manageability

```mermaid
flowchart LR
    Dev["Developer commits"] --> GH["GitHub repo"]
    GH --> CI["GitHub Actions:<br/>lint, test, build"]
    CI --> Scan["Dependency & image scan"]
    Scan --> ECR["Push image to ECR"]
    ECR --> StageDeploy["Deploy to Staging ECS"]
    StageDeploy --> QA["QA / Client Review"]
    QA -->|approved| ProdDeploy["Deploy to Production ECS"]
    QA -->|changes requested| Dev
```

- **Infrastructure as Code:** Terraform (or AWS CDK if the team prefers TypeScript-native IaC) defines every environment. Standing up a fresh staging environment, or recovering an account in a disaster scenario, is a `terraform apply`, not a week of manual clicking.
- **Environments:** `dev` -> `staging` -> `production`, each its own VPC or isolated subnet set, so a bad staging deploy can never touch live member-facing traffic.
- **Content-editor manageability:** Strapi's admin UI is the day-to-day interface for Comms/HR staff (press releases, open staff positions, member stories) without needing a developer in the loop, which directly answers the RFP's "search button," "simple upload process," and "HR staff would update this continuously" requirements.
- **Monitoring dashboards:** CloudWatch dashboards as the baseline; Datadog or New Relic worth considering if 32BJ wants a single pane of glass across infra + application performance + real-user monitoring, since CloudWatch alone gets clunky for that.
- **Error tracking:** Sentry for both Next.js and Strapi, so a broken form or a bad deploy surfaces immediately instead of via a member complaint.
- **Alerting:** CloudWatch Alarms -> SNS -> Slack/email/PagerDuty, so the on-call dev knows about a spike or outage before 32BJ staff do.

---

## 10. Integrations

| System                | Integration approach                                                                 | Why not a direct connection                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EveryAction (CRM)     | Async, via SQS -> Lambda -> EveryAction API                                          | Decouples form UX from a third party's uptime/rate limits; retries and dead-letter queue catch failures without losing a signature                                               |
| Internal v10 database | Same async pattern, through an integration layer/API, not a direct DB link           | A public site should never hold direct network access to an internal system of record; this also gives one clean place to log every write for audit purposes                     |
| Member Leader App     | Strapi REST/GraphQL API, read-only, scoped API token                                 | The app team pulls events/videos/training content on their own schedule; Strapi is the single source of truth                                                                    |
| PhotoShelter          | Scheduled sync job pulling approved stock/b-roll into S3-backed Strapi media library | Keeps a local, CDN-cached copy rather than hot-linking, which also protects against PhotoShelter downtime affecting the press page                                               |
| Social media feeds    | Official embed widgets (Meta oEmbed, X/Twitter embed) rather than raw API polling    | Avoids ongoing API cost/rate-limit exposure (X's API in particular is now a paid, rate-limited product); worth revisiting if 32BJ wants richer control than a stock embed allows |
| Non-Google Analytics  | Matomo (self-hosted on AWS) or Fathom/Plausible (SaaS)                               | See below                                                                                                                                                                        |

```mermaid
flowchart LR
    Form["Website form submission"] --> API["Next.js API route"]
    API --> Q["SQS Queue"]
    Q --> L["Sync Lambda"]
    L --> EA["EveryAction API"]
    L --> V10["v10 API/integration layer"]
    L -.failure.-> DLQ[("Dead-letter queue<br/>(alerted, retried)")]
```

**Analytics decision point:** the RFP is explicit that it wants a provider other than Google Analytics. Two real options, worth a short conversation before locking one in:

- **Matomo (self-hosted on AWS):** Full data ownership, no per-event cost at scale, but is one more service for the team to run and patch.
- **Fathom or Plausible (SaaS, EU/privacy-focused):** Near-zero maintenance, simple embed script, but is a recurring subscription and data lives with a third party.

---

## 11. Multilingual / i18n Architecture

- **Languages in scope (per RFP):** English and Spanish live today; Arabic, Albanian, Amharic, French, Haitian Creole, Polish, and Portuguese are the rollout targets (the site directory outline also lists Urdu, worth reconciling with Comms which list is authoritative).
- **Frontend:** `next-intl` (or `next-i18next`) drives routing (`/es/...`, `/ar/...`) and locale-aware `hreflang` tags for SEO.
- **CMS:** Strapi's built-in internationalization (i18n) plugin stores each content type per-locale, so a press release can exist in English while its Spanish translation is still in review, without blocking publish.
- **RTL support:** Arabic requires right-to-left layout support; this is a frontend-design and QA line item, not just a translation one, worth flagging to the design team early.
- **Translation workflow:** a machine-translation-plus-human-review pipeline (e.g., DeepL API for a first draft, routed through Strapi's draft/review workflow) is realistic for eight target languages without a huge in-house translation team; pure human translation is more accurate but is a scope/budget conversation with 32BJ.

---

## 12. Search

The RFP explicitly flags that the current site has no search button. Two paths:

- **Amazon OpenSearch Service:** Fully AWS-native, no per-query cost surprises, more setup/ops overhead.
- **Algolia:** Faster to implement, excellent instant-search UX out of the box, but is a recurring SaaS cost that scales with query volume and record count.

Either way, Strapi publish/update webhooks keep the index in sync in near real time.

---

## 13. Backup & Disaster Recovery

- **Database:** Aurora automated daily snapshots plus point-in-time recovery; cross-region snapshot copy for disaster recovery.
- **Media/content:** S3 versioning enabled on the media bucket, plus a lifecycle rule replicating to a second region.
- **"1-click restoration" (RFP requirement):** AWS Backup centralizes and schedules backup policies across RDS and EFS/S3, and supports a defined, tested restore runbook, close to the "1-click" experience the RFP asks for, though true 1-click self-service restore for non-technical staff would need a small internal tool built on top of AWS Backup's API.
- **Infrastructure recovery:** Because everything is Terraform-defined, a full environment can be rebuilt from code plus the latest data snapshot, rather than depending on tribal knowledge of how the servers were originally configured.

---

## 14. Monitoring & Observability

- **Infrastructure metrics:** CloudWatch (CPU, memory, request counts, error rates per ECS service).
- **Application performance:** Sentry (errors) plus optional Datadog/New Relic (APM, real-user monitoring) if 32BJ wants deeper visibility than CloudWatch alone provides.
- **Uptime checks:** A simple external synthetic monitor (CloudWatch Synthetics, or a third-party like Pingdom/UptimeRobot) hitting the site from outside AWS, so an edge/DNS-level outage is caught even if internal metrics look fine.
- **SEO/traffic reporting:** Whatever non-Google analytics platform is chosen (Section 10) feeds the ongoing SEO reporting the RFP's Scope Item 8 calls for.

---

## 15. Environment Strategy

| Environment  | Purpose                              | Notes                                                                     |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------- |
| `dev`        | Active development, feature branches | Can run smaller/cheaper Fargate task sizes, Fargate Spot for cost savings |
| `staging`    | Client review, QA, load testing      | Mirrors production configuration; where the load tests from Section 8 run |
| `production` | Live public site                     | Multi-AZ, full monitoring/alerting, Shield Advanced under consideration   |

---

## 16. RFP Scope Coverage Map

A quick reference for meetings: which RFP scope item maps to which part of this architecture.

| RFP Scope Item                                                                                  | Architecture Answer                                                                                                        |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1. Website Design (member hub, campaigns, data collection, EveryAction, multilingual, v10, CRM) | Next.js + Strapi (Sections 3-4); EveryAction/v10 integration layer (Section 10); i18n architecture (Section 11)            |
| 2. Responsive Web Design                                                                        | Handled at the frontend-design/component level, not infra; Next.js + a responsive component library is the default here    |
| 3. Hosting                                                                                      | ECS Fargate + CloudFront + Aurora, billed as part of ongoing AWS spend within the maintenance fee (Sections 1, 6)          |
| 4. Data Integration (contracts publishing, Leader App, opt-in/out sync)                         | Strapi content API for Leader App (Section 4); async integration layer for opt-in/out sync to v10/EveryAction (Section 10) |
| 5. Maintenance of Platform & Plugins                                                            | IaC + CI/CD pipeline (Section 9) keeps patching/updates repeatable and low-risk                                            |
| 6. New Sections/Links (search, division/district pages, social, member stories, events)         | Strapi content types (Section 4); OpenSearch/Algolia (Section 12); social embeds (Section 10)                              |
| 7. Backups                                                                                      | AWS Backup + S3 versioning + cross-region snapshots (Section 13)                                                           |
| 8. SEO & Analytics (non-Google, AI-search-aware)                                                | Next.js SEO plumbing (Section 3); Matomo/Fathom decision (Section 10)                                                      |
| 9. Digital Web-specific Audit (microsites/domains)                                              | Route 53 domain inventory + CloudFront/Lambda@Edge redirects for consolidation (Section 6)                                 |
| 10. Coordination with IT (security, mail servers)                                               | WAF/Shield/GuardDuty (Section 7); SES deliverability alignment to protect existing mail servers (Section 7)                |
| 11. Turn-Key Solution                                                                           | The full stack above, end to end, under one IaC-managed AWS account                                                        |

---

## Open Questions Worth Resolving Before Finalizing This for the Client

1. Expected/target traffic volumes (baseline and peak during a campaign) - even a rough estimate changes the default Fargate/Aurora sizing and whether Shield Advanced is worth its cost.
2. Self-hosted (Matomo) vs. SaaS (Fathom/Plausible) analytics - a real trade-off between data ownership and ops burden, worth a team decision before it goes in the proposal.
3. Does the "internal v10 database" already expose an API/webhook surface, or does that need to be built as part of this project? That materially changes Section 10's timeline and scope.
4. Is OpenSearch vs. Algolia a cost-sensitivity question or a UX-quality question for 32BJ? That decides which way Section 12 should lean in the proposal.
5. Any existing AWS account/organization at 32BJ or NIFTIT this should slot into, or is this a net-new account?

Happy to adjust sizing, swap in specific service tiers, or turn the coverage map into a client-facing version (stripped of internal trade-off notes) once these are settled.

# GroupGoalAI — System Architecture

> Version: 1.0  
> Last Updated: May 2026  
> Supersedes: Business Plan §14.1

---

## 1. Architecture Overview

GroupGoalAI uses a **layered, event-driven architecture** with a RAG-first AI pipeline and a custom goal-state machine engine.

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐  ┌────────┐ │
│  │ WhatsApp │  │ Telegram │  │  Slack   │  │ Discord│  │  Web   │ │
│  │  Cloud   │  │ Bot API  │  │ Events   │  │Interact│  │ (Next) │ │
│  │   API    │  │          │  │   API    │  │  ions  │  │        │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └───┬────┘  └───┬────┘ │
│       │              │             │            │           │      │
│       └──────────────┴─────────────┴────────────┴───────────┘      │
│                              │  HTTP/WebSocket                     │
├──────────────────────────────┼──────────────────────────────────────┤
│                   GATEWAY LAYER (AWS CloudFront + ALB)              │
│                              │                                      │
├──────────────────────────────┼──────────────────────────────────────┤
│                      APPLICATION LAYER (AWS ECS)                    │
│                              │                                      │
│  ┌───────────────────────────┴──────────────────────────┐          │
│  │                Webhook Gateway                        │          │
│  │  - Platform routing (WhatsApp/Telegram/Slack/Discord) │          │
│  │  - Webhook verification (Meta tokens, Slack signing)  │          │
│  │  - Rate limiting (per platform, per number)           │          │
│  │  - Message deduplication (platform ID + SHA256)       │          │
│  └───────────────────────┬──────────────────────────────┘          │
│                          │                                         │
│  ┌───────────────────────┴──────────────────────────────┐          │
│  │              Message Pipeline (SQS)                   │          │
│  │  1. PII Redaction (regex + NER)                      │          │
│  │  2. Sentiment Analysis (on-device → cloud fallback)  │          │
│  │  3. Intent Classification (GPT-4o mini)               │          │
│  │  4. Tone Retrieval (Pinecone RAG, top-k=5)           │          │
│  │  5. Response Generation (multi-model router)          │          │
│  │  6. Tone Adaptation (style injection)                 │          │
│  │  7. Outbound Dispatch (platform-specific formatter)   │          │
│  └───────────────────────┬──────────────────────────────┘          │
│                          │                                         │
│  ┌───────────────────────┴──────────────────────────────┐          │
│  │               Core Engine Services                    │          │
│  │                                                      │          │
│  │  ┌──────────────────┐  ┌──────────────────────────┐  │          │
│  │  │  Goal State       │  │  Nudge Scheduler         │  │          │
│  │  │  Machine (DAG)    │  │  - Cron + Redis queue    │  │          │
│  │  │  - State machine  │  │  - Tone-adapted content  │  │          │
│  │  │  - DAG validation │  │  - Effectiveness scoring │  │          │
│  │  │  - NL decomposer  │  │  - Quiet hours respect   │  │          │
│  │  └──────────────────┘  └──────────────────────────┘  │          │
│  │                                                      │          │
│  │  ┌──────────────────┐  ┌──────────────────────────┐  │          │
│  │  │  Task Executor    │  │  Integration Hub         │  │          │
│  │  │  - HITL approval  │  │  - Google Flights        │  │          │
│  │  │  - Retry logic    │  │  - OpenTable             │  │          │
│  │  │  - Webhook notify │  │  - Trello, Google Docs   │  │          │
│  │  └──────────────────┘  └──────────────────────────┘  │          │
│  └──────────────────────────────────────────────────────┘          │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                          DATA LAYER                                 │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐  ┌──────────┐ │
│  │  PostgreSQL  │  │   Pinecone   │  │   Redis    │  │   S3     │ │
│  │  + pgvector  │  │  (vectors)   │  │  (cache)   │  │ (static) │ │
│  │  - Relational│  │  - Tone      │  │  - Session │  │ - Uploads│ │
│  │  - Durable   │  │  - Memories  │  │  - Queue   │  │ - Backups│ │
│  └──────────────┘  └──────────────┘  └────────────┘  └──────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Key Architectural Decisions

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| **RAG over fine-tuning** | Group tone evolves weekly; RAG allows dynamic retrieval without retraining. Fine-tuning added after 10K+ msgs/user. | Fine-tuning (too slow to adapt, costly to re-train per group) |
| **Multi-model LLM** | GPT-4o mini handles 80% of traffic ($0.15/M). GPT-4o ($2.50/M) reserved for complex tasks. Saves ~60% inference cost. | Single model (4x more expensive for same volume) |
| **Custom DAG engine** | Goal decomposition needs deterministic state transitions. LLM suggests, engine enforces. | Pure LLM pipeline (non-deterministic, unreliable for accountability) |
| **Pinecone serverless** | Scales to >1B vectors without index management. Migrate to pod-based when cost > $1K/mo. | pgvector (free but requires manual sharding at scale) |
| **Webhook gateway** | Each platform has unique retry/idempotency semantics. Shared gateway abstracts this. | Per-platform monolithic handlers (tight coupling, hard to test) |
| **Event-driven (SQS)** | Async processing decouples ingression from AI inference. Allows retries, DLQ, backpressure. | Synchronous HTTP (couples webhook latency to LLM latency) |
| **On-device sentiment** | User privacy. No raw chat data leaves device for mood detection. Llama 3 8B Q4 runs on mobile. | Cloud-only sentiment (privacy risk, GDPR complexity) |

---

## 3. Data Flow Sequences

### 3.1 Goal Creation Flow

```
User                    Webhook           Message              Goal State
in Chat                 Gateway           Pipeline             Machine
  │                       │                  │                    │
  │ "Set a goal: plan    │                  │                    │
  │  Cancun trip June"   │                  │                    │
  │──────────────────────>                  │                    │
  │                       │                  │                    │
  │                   (verify, dedup)       │                    │
  │                       │─────────────────>                    │
  │                       │                  │                    │
  │                       │           (PII redact,               │
  │                       │            classify intent)           │
  │                       │                  │                    │
  │                       │            [Intent = GOAL_CREATION]   │
  │                       │                  │                    │
  │                       │            (retrieve group tone)      │
  │                       │                  │                    │
  │                       │            (GPT-4o: decompose         │
  │                       │             "Cancun trip" → tasks)   │
  │                       │                  │                    │
  │                       │                  │──── tasks ────────>│
  │                       │                  │                    │
  │                       │                  │            (create state machine
  │                       │                  │             instance, validate DAG)
  │                       │                  │                    │
  │                       │                  │<─── goal_id ──────│
  │                       │                  │                    │
  │                       │   (tone-adapt response:               │
  │                       │    "Got it! Here's your plan:...")    │
  │                       │<─────────────────                    │
  │                       │                  │                    │
  │   "Here's your plan:  │                  │                    │
  │    1. Book flights    │                  │                    │
  │    2. Reserve hotel   │                  │                    │
  │    3. Plan itinerary" │                  │                    │
  │<──────────────────────│                  │                    │
```

### 3.2 Nudge Delivery Flow

```
Nudge                Nudge                LLM                  WhatsApp
Scheduler            Worker               Router               API
  │                    │                    │                    │
  │ (cron fires:      │                    │                    │
  │  check over-      │                    │                    │
  │  due tasks)       │                    │                    │
  │───────────────────>                    │                    │
  │                    │                    │                    │
  │              (query DB: goals           │                    │
  │               with overdue tasks,      │                    │
  │               assigned users)          │                    │
  │                    │                    │                    │
  │              (retrieve user's          │                    │
  │               tone profile)            │                    │
  │                    │                    │                    │
  │              (check quiet hours,       │                    │
  │               vacation mode,           │                    │
  │               last nudge effectiveness)│                    │
  │                    │                    │                    │
  │              (build nudge prompt:      │                    │
  │               "remind {name} about     │                    │
  │                {task} in {tone}")      │                    │
  │                    │───────────────────>                    │
  │                    │                    │                    │
  │                    │              (GPT-4o mini:              │
  │                    │               generate nudge)           │
  │                    │<───────────────────                    │
  │                    │                    │                    │
  │              (format for WhatsApp:     │                    │
  │               within 24h window?       │                    │
  │               → free-form or template) │                    │
  │                    │                    │───────────────────>│
  │                    │                    │                    │
  │              (log nudge, record        │            (msg sent to user)
  │               effectiveness=0)         │                    │
  │                    │                    │                    │
```

### 3.3 Task Execution Flow

```
User                    AI                    Integration         Human
in Chat                 Engine                API                 Approval
  │                      │                      │                  │
  │ "Book dinner for 8  │                      │                  │
  │  at Italian place   │                      │                  │
  │  in SoHo Fri 8pm"   │                      │                  │
  │─────────────────────>                      │                  │
  │                      │                      │                  │
  │                 (classify:                 │                  │
  │                  DELEGATION,               │                  │
  │                  integration=opentable)    │                  │
  │                      │                      │                  │
  │                 (query OpenTable:          │                  │
  │                  Italian, SoHo, 8 seats)   │                  │
  │                      │─────────────────────>                  │
  │                      │                      │                  │
  │                      │<───── 3 options ─────│                  │
  │                      │                      │                  │
  │  "Here are 3 options:│                      │                  │
  │   1. Rosso ($$$)     │                      │                  │
  │   2. Da Nico ($$)    │                      │                  │
  │   3. Bella Vita ($$) │                      │                  │
  │   Which one?"        │                      │                  │
  │<─────────────────────│                      │                  │
  │                      │                      │                  │
  │ "Option 2 looks good"│                      │                  │
  │─────────────────────>                      │                  │
  │                      │                      │                  │
  │                 (create Approval Request:  │                  │
  │                  task_id, provider,        │                  │
  │                  details, cost)            │                  │
  │                      │                      │           ─────>│
  │                      │                      │                  │
  │                      │                      │   (human reviews
  │                      │                      │    & approves
  │                      │                      │    in dashboard)
  │                      │                      │<───────────────│
  │                      │                      │                  │
  │                 (execute booking:          │                  │
  │                  OpenTable reserve)        │                  │
  │                      │─────────────────────>                  │
  │                      │                      │                  │
  │  "Booked! Da Nico,   │                      │                  │
  │   Friday 8pm, 8      │<── confirmation ─────│                  │
  │   people. Confirmed  │                      │                  │
  │   via text. 🍝"      │                      │                  │
  │<─────────────────────│                      │                  │
```

---

## 4. Service Boundaries

| Service | Responsibility | Tech | Scaling Unit |
|---------|---------------|------|-------------|
| **Webhook Gateway** | Receive, verify, dedup platform messages | Node.js (Express) | Per-platform process |
| **Message Pipeline** | PII redaction, sentiment, intent, tone retrieval, response gen | Node.js + Python ML | Per-message async task |
| **Goal State Machine** | DAG engine, transition validation, decomposition | Node.js | Per-goal state instance |
| **Nudge Scheduler** | Cron-based nudge queue, content gen, effectiveness | Node.js (BullMQ) | Per-nudge task |
| **Task Executor** | Integration API calls, HITL approval flow | Node.js | Per-task async workflow |
| **Integration Hub** | 3rd-party API clients, rate limiting, error handling | Node.js | Per-provider module |
| **Tone Service** | Embedding, RAG retrieval, attribute scoring | Node.js + Python | Per-group batch (nightly) |
| **Auth Service** | OTP, JWT, SSO, RBAC | Node.js | Stateless, horizontally scalable |
| **Analytics Service** | Goal stats, nudge effectiveness, business metrics | Node.js | Read replicas |

---

## 5. Communication Patterns

| Pattern | Where | Protocol | Notes |
|---------|-------|----------|-------|
| **Synchronous RPC** | API endpoints, Webhook verification | HTTP/1.1 (REST) | Low-latency (<200ms) |
| **Event-driven async** | Message processing pipeline | SQS (pull) | Retries, DLQ, backpressure |
| **Pub/Sub** | Real-time dashboard updates | WebSocket (Socket.io) | Goal updates, nudge push |
| **Scheduled cron** | Nudge delivery, nightly re-embed, data purge | Redis Queue + cron | Distributed locks via Redis |
| **Streaming** | LLM responses for real-time feel | Server-Sent Events | Used in web dashboard chat |

---

## 6. Deployment Architecture

```
                            ┌─────────────┐
                            │  CloudFront  │
                            │  + WAF       │
                            └──────┬──────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │         ALB (HTTPS)          │
                    └──────────────┬──────────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                    │                    │
         ┌────┴────┐        ┌─────┴─────┐        ┌────┴────┐
         │ API     │        │ Web       │        │ ML      │
         │ ECS     │        │ ECS       │        │ ECS     │
         │ Service │        │ Service   │        │ Service │
         │ (2-16   │        │ (2-8      │        │ (1-4    │
         │ tasks)  │        │  tasks)   │        │  tasks) │
         └────┬────┘        └─────┬─────┘        └────┬────┘
              │                    │                   │
         ┌────┴────┐        ┌─────┴─────┐        ┌────┴────┐
         │ RDS     │        │ S3 +      │        │  GPU    │
         │ Postgres│        │ CloudFront│        │  (opt)  │
         │ + Repl  │        │           │        │         │
         └────┬────┘        └───────────┘        └─────────┘
              │
         ┌────┴────┐
         │ Redis   │
         │ElastiCache│
         └─────────┘
```

**Regions:** `us-east-1` (primary), `eu-west-1` (EU data residency for GDPR)

**Environments:**
- `dev` — single AZ, minimal resources, shared DB
- `staging` — multi-AZ, scaled-down prod config, pre-production validation
- `prod` — multi-AZ, auto-scaled, read replicas, WAF

---

## 7. Security Boundaries

```
Internet
   │
   ▼
┌──────────────────┐
│  CloudFront + WAF │  DDoS protection, SQL injection, XSS
│  (public)         │
└────────┬─────────┘
         │
┌────────▼─────────┐
│  ALB              │  TLS termination
│  (public)         │
└────────┬─────────┘
         │
┌────────▼─────────┐
│  ECS Service      │  Private subnet, security groups
│  (private)        │  Ingress: only from ALB
└────────┬─────────┘
         │
┌────────▼─────────┐
│  RDS / Redis /    │  Private subnet, no public access
│  SQS / Pinecone   │  Security groups: only from ECS
└──────────────────┘
```

- All inter-service communication within VPC (no public endpoints for data layer)
- API keys and secrets via AWS Secrets Manager (rotated every 90 days)
- Encryption at rest: RDS (AES-256), S3 (SSE-S3), Redis (AES-256)
- Encryption in transit: TLS 1.3 everywhere
- Audit logging: all API calls, state transitions, LLM invocations
- Penetration testing quarterly
- Dependency scanning in CI/CD (npm audit, Trivy)

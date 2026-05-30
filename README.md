# GroupGoalAI

**An AI teammate that lives in your group chat — tracks goals, sends reminders, and celebrates wins.**

GroupGoalAI integrates with WhatsApp, Telegram, Slack, and Discord. Users interact with it naturally: *"Plan a team trip to Tokyo in June"* → the AI decomposes the goal, assigns tasks, sends nudges, and tracks progress. Includes a web dashboard for deeper management.

---

## Features

- **AI Goal Decomposition** — Say your goal, the AI creates a detailed task plan
- **Smart Nudges** — Personalized reminders at the right time via chat
- **Progress Tracking** — Real-time goal progress across all groups
- **Multi-Platform** — WhatsApp, Telegram, Slack, Discord, and Web
- **Celebrations** — AI-generated celebrations when goals complete
- **Tone Adaptation** — AI adapts communication style per group/user
- **RAG Pipeline** — Vector search (pgvector) for conversation memory & tone profiles
- **Local-First LLM** — Runs with Ollama (free, no API keys needed)
- **Privacy-First** — PII redaction, data export, account deletion built in

## Architecture

```
┌─────────────┐  ┌─────────────┐  ┌──────────┐  ┌──────────┐
│  WhatsApp   │  │  Telegram   │  │  Slack   │  │  Web     │
│  Cloud API  │  │  Bot API    │  │  Events  │  │ (Next.js)│
└──────┬──────┘  └──────┬──────┘  └────┬─────┘  └────┬─────┘
       └────────────────┴──────────────┴──────────────┘
                           │ HTTP/WS
              ┌────────────┴────────────┐
              │  Express API (Node.js)   │
              │  - Auth (JWT + OTP)      │
              │  - Rate limiting (Redis) │
              │  - Idempotency keys      │
              └────┬──────────────┬──────┘
                   │              │
        ┌──────────┴──┐   ┌──────┴──────────┐
        │  BullMQ     │   │  PostgreSQL 16  │
        │  Workers    │   │  + pgvector     │
        │  (4 queues) │   │  + Prisma ORM   │
        └─────────────┘   └──────┬──────────┘
                                │
                     ┌──────────┴──────────┐
                     │  Ollama (local LLM)  │
                     │  or OpenAI/Together  │
                     └─────────────────────┘
```

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js 22, Express, TypeScript |
| **Frontend** | Next.js 15, React, Tailwind v4, framer-motion |
| **Database** | PostgreSQL 16 + pgvector |
| **Cache** | Redis 7 |
| **Queue** | BullMQ (4 workers: nudge, tone-embed, data-purge, digest) |
| **ORM** | Prisma 6 |
| **LLM** | Ollama (local, free) or OpenAI / Together AI |
| **Auth** | JWT + Phone OTP (Twilio optional, dev bypass `123456`) |
| **WebSocket** | Native `ws` for real-time updates |
| **Container** | Docker Compose (all services) |

## Quick Start

### Prerequisites

- Docker Desktop
- Node.js 20+ (for local dev, optional)

### 1. Clone

```bash
git clone <repo> && cd groupgoalai
```

Environment variables are pre-configured for zero-cost local development in `backend/.env`:
- All paid API keys disabled (Ollama runs locally, OTP uses dev bypass `123456`)
- PostgreSQL and Redis use default credentials

### 2. Start Everything

```bash
docker compose up -d --build
```

This starts 5 containers:

| Service | Image | Port |
|---|---|---|
| `postgres` | `pgvector/pgvector:pg16` | 5432 |
| `redis` | `redis:7-alpine` | 6379 |
| `ollama` | `ollama/ollama:latest` | 11434 |
| `api` | Built from `backend/Dockerfile` | 3001 |
| `web` | Built from `web/Dockerfile` (Next.js standalone) | 3000 |

### 3. Verify

```bash
curl http://localhost:3001/health
# {"data":{"status":"ok","dependencies":{"postgres":"connected","redis":"connected"}}}

curl http://localhost:3000
# HTTP 200 — Landing page
```

### 4. Pull the LLM Model (optional, for goal decomposition)

```bash
docker compose exec ollama ollama pull llama3.2:1b
```

### Local Dev (without Docker for app code)

```bash
# Terminal 1 — Infrastructure
docker compose up -d postgres redis ollama

# Terminal 2 — Backend
cd backend && npx tsx watch src/index.ts

# Terminal 3 — Frontend
cd web && npx next dev -p 3000
```

## API Overview

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/otp/send` | Send OTP (E.164 phone) |
| `POST /api/v1/auth/otp/verify` | Verify OTP → JWT |
| `GET /api/v1/users/me` | User profile |
| `GET /api/v1/groups` | List user's groups |
| `POST /api/v1/goals` | Create goal with AI decomposition |
| `GET /api/v1/goals/:id` | Goal detail with tasks + nudges |
| `PATCH /api/v1/tasks/:id` | Update task status |
| `GET /api/v1/nudges` | List user's nudges |
| `GET /api/v1/analytics/goals` | Goal analytics |

All POST/PATCH/PUT/DELETE routes require `X-Idempotency-Key` header (8-128 alphanumeric).

Dev OTP bypass: any phone number with code `123456`.

## Project Structure

```
groupgoalai/
├── backend/                  # Node.js + Express API
│   ├── src/
│   │   ├── routes/           # Route handlers
│   │   ├── controllers/      # Controller logic
│   │   ├── services/         # Business logic
│   │   ├── middleware/       # Auth, rate-limit, idempotency, etc.
│   │   ├── engine/           # Decomposer, state-machine, tone
│   │   ├── queue/workers/    # 4 BullMQ workers
│   │   ├── llm/              # LLM client, router, prompts
│   │   ├── websocket/        # WebSocket server
│   │   └── config/           # Database, Redis, env
│   ├── prisma/               # Schema + migrations + seed
│   └── tests/                # Integration + unit tests
├── web/                      # Next.js 15 frontend
│   ├── src/app/
│   │   ├── (auth)/           # Login, verify, callback
│   │   ├── (dashboard)/      # Dashboard pages
│   │   └── page.tsx          # Landing page
│   └── Dockerfile
├── docker-compose.yml        # All 5 services
└── docs/                     # Architecture, API spec, etc.
```

## Environment Variables

Key defaults for local dev:

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@127.0.0.1:5432/groupgoalai` | |
| `REDIS_URL` | `redis://localhost:6379` | |
| `JWT_SECRET` | `groupgoalai-dev-jwt-secret-at-least-32-chars!!` | |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Set by docker-compose |
| `OLLAMA_MODEL` | `llama3.2:1b` | |
| `ENABLE_NUDGE_SCHEDULER` | `false` | Enable for prod |
| `TWILIO_*` | (empty) | Dev bypass `123456` works |

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

- Report bugs via [GitHub Issues](https://github.com/your-org/groupgoalai/issues)
- Submit PRs — keep them focused on a single feature/fix
- Run tests before submitting: `cd backend && npx vitest run`

## License

MIT — see [LICENSE](LICENSE) file.

# GroupGoalAI — Database Schema

> Engine: PostgreSQL 16+ with pgvector extension  
> Migration Tool: Prisma  
> Last Updated: May 2026

---

## 1. Entity Relationship Diagram

```
┌──────────────┐     ┌────────────────┐     ┌──────────────────┐
│    User      │1───N│   GroupMember   │N───1│     Group        │
├──────────────┤     ├────────────────┤     ├──────────────────┤
│ id (PK)      │     │ group_id (FK)   │     │ id (PK)          │
│ phone        │     │ user_id (FK)    │     │ platform_group_id│
│ display_name │     │ role            │     │ platform         │
│ email        │     │ joined_at       │     │ display_name     │
│ timezone     │     │ response_rate   │     │ language         │
│ tone_prof_id │     │ last_active_at  │     │ tone_prof_id (FK)│
│ preferences  │     └────────┬────────┘     │ creator_id (FK)  │
│ plan         │              │              │ member_count     │
│ consent_opt  │              │              │ goal_count       │
│ created_at   │              │              │ created_at       │
│ last_active  │              │              └────────┬─────────┘
│ deleted_at   │              │                       │
└───────┬──────┘              │                       │
        │                     │                       │
        │ 1                   │ N                     │ 1
        └─────────────────────┼───────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │   ToneProfile      │
                    ├───────────────────┤
                    │ id (PK)           │
                    │ target_type       │── "group" | "user"
                    │ target_id         │── polymorphic FK
                    │ tone_vector       │── vector(1536)
                    │ formality         │── float
                    │ enthusiasm        │── float
                    │ directness        │── float
                    │ humor             │── float
                    │ emoji_frequency   │── float
                    │ slang_terms       │── text[]
                    │ common_phrases    │── text[]
                    │ sample_count      │── int
                    │ last_updated      │
                    └───────────────────┘
                              │
                              │ 1
                              │
                    ┌─────────┴───────────────────────────────────┐
                    │              ConversationMemory              │
                    ├─────────────────────────────────────────────┤
                    │ id (PK)                                     │
                    │ target_type                                 │── "group" | "user"
                    │ target_id                                   │── polymorphic FK
                    │ message_hash (SHA256, unique per target)    │
                    │ role                                        │── "human" | "ai"
                    │ content (encrypted at rest)                  │
                    │ embedding (vector 1536, nullable)            │
                    │ metadata (JSONB)                             │
                    │ created_at                                  │
                    │ ttl (auto-delete after 30d)                  │
                    └─────────────────────────────────────────────┘
                              │
                    ┌─────────┴───────────────────┐
                    │          Goal               │
                    ├─────────────────────────────┤
                    │ id (PK)                     │
                    │ group_id (FK)               │
                    │ creator_id (FK)             │
                    │ title                       │
                    │ description                 │
                    │ deadline                    │
                    │ priority                    │── "low" | "medium" | "high" | "critical"
                    │ goal_type                   │── "travel" | "project" | "fitness" | ...
                    │ state_machine_id (FK)       │
                    │ status                      │── "active" | "completed" | "cancelled" | "expired"
                    │ completion_criteria (JSONB) │
                    │ created_at                  │
                    │ completed_at                │
                    └──────────┬──────────────────┘
                               │ 1
                               │
                    ┌──────────┴──────────────────┐
                    │           Task               │
                    ├─────────────────────────────┤
                    │ id (PK)                     │
                    │ goal_id (FK)                │
                    │ assignee_id (FK → User)     │
                    │ title                       │
                    │ description                 │
                    │ priority                    │
                    │ status                      │── "pending" | "in_progress" | "blocked" | "done" | "skipped"
                    │ depends_on (UUID[])         │── FK to Task
                    │ integration (JSONB)          │── { type, config, status, result }
                    │ created_at                  │
                    │ completed_at                │
                    └─────────────────────────────┘
                              │
                    ┌─────────┴──────────┐
                    │      Nudge         │
                    ├───────────────────┤
                    │ id (PK)           │
                    │ goal_id (FK)      │
                    │ recipient_id (FK)  │
                    │ nudge_type        │── "check_in" | "deadline_warning" | "congratulatory" | ...
                    │ channel           │── "group_dm" | "dm" | "digest"
                    │ content           │
                    │ status            │── "scheduled" | "sent" | "delivered" | "read" | "clicked"
                    │ effectiveness     │── float 0-1
                    │ created_at        │
                    │ sent_at           │
                    │ read_at           │
                    └───────────────────┘
                              │
                    ┌─────────┴──────────────────────┐
                    │     StateMachineInstance       │
                    ├───────────────────────────────┤
                    │ id (PK)                       │
                    │ goal_id (FK)                  │
                    │ state_def_id (FK)              │
                    │ current_state                 │
                    │ transitions (JSONB[])          │── [{ from, to, trigger, triggered_by, timestamp }]
                    │ created_at                    │
                    │ updated_at                    │
                    └──────────┬────────────────────┘
                               │ N
                               │
                    ┌──────────┴──────────────────┐
                    │      StateDefinition         │
                    ├─────────────────────────────┤
                    │ id (PK)                     │
                    │ goal_type                    │── "travel" | "project" | "fitness" | "finance" | "event" | "custom"
                    │ states (JSONB[])             │── [{ name, allowed_transitions, triggers }]
                    │ created_at                  │
                    └─────────────────────────────┘
                              │
                    ┌─────────┴──────────────┐
                    │    IntegrationLog      │
                    ├───────────────────────┤
                    │ id (PK)               │
                    │ task_id (FK)           │
                    │ provider               │── "google_flights" | "opentable" | ...
                    │ action                 │── "search" | "execute"
                    │ request (JSONB)        │
                    │ response (JSONB)       │
                    │ status                 │── "success" | "failed" | "pending_approval"
                    │ latency_ms             │
                    │ created_at            │
                    └───────────────────────┘
```

---

## 2. Table Definitions

### 2.1 `users`

```sql
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone           VARCHAR(20) NOT NULL UNIQUE,           -- E.164 format
    display_name    VARCHAR(100),
    email           VARCHAR(255),                           -- Enterprise only
    avatar_url      TEXT,
    timezone        VARCHAR(50) DEFAULT 'UTC',
    tone_profile_id UUID REFERENCES tone_profiles(id) ON DELETE SET NULL,
    preferences     JSONB NOT NULL DEFAULT '{
        "nudge_schedule": "default",
        "quiet_hours_start": "22:00",
        "quiet_hours_end": "08:00",
        "max_daily_nudges": 3,
        "notification_channels": ["push", "whatsapp"]
    }',
    platform_ids    JSONB NOT NULL DEFAULT '{}',            -- { whatsapp_waid, telegram_chat_id, slack_user_id }
    plan            VARCHAR(20) NOT NULL DEFAULT 'free',     -- free | premium | family | startup | enterprise
    consent_opt_in  BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ                              -- soft delete, auto-purge after 30d
);

CREATE INDEX idx_users_phone ON users(phone) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_last_active ON users(last_active_at) WHERE deleted_at IS NULL;
```

### 2.2 `groups`

```sql
CREATE TABLE groups (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform_group_id VARCHAR(255) NOT NULL,                -- WhatsApp JID, Telegram chat_id, etc.
    platform          VARCHAR(20) NOT NULL,                  -- whatsapp | telegram | slack | discord
    display_name      VARCHAR(255) NOT NULL,
    language          VARCHAR(10) NOT NULL DEFAULT 'en',     -- BCP-47
    tone_profile_id   UUID REFERENCES tone_profiles(id) ON DELETE SET NULL,
    creator_id        UUID REFERENCES users(id) ON DELETE SET NULL,
    member_count      INTEGER NOT NULL DEFAULT 0,
    goal_count        INTEGER NOT NULL DEFAULT 0,
    settings          JSONB NOT NULL DEFAULT '{
        "nudge_rules": { "frequency": "daily", "channel": "dm" },
        "quiet_hours": { "start": "22:00", "end": "08:00" }
    }',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(platform_group_id, platform)
);

CREATE INDEX idx_groups_platform ON groups(platform, platform_group_id);
CREATE INDEX idx_groups_last_active ON groups(last_active_at);
```

### 2.3 `group_members`

```sql
CREATE TABLE group_members (
    group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            VARCHAR(20) NOT NULL DEFAULT 'member',   -- member | admin | owner
    response_rate   REAL DEFAULT 1.0,                        -- % of nudges responded to in last 30d
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (group_id, user_id)
);

CREATE INDEX idx_group_members_user ON group_members(user_id);
```

### 2.4 `goals`

```sql
CREATE TABLE goals (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id            UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    creator_id          UUID REFERENCES users(id) ON DELETE SET NULL,
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    deadline            TIMESTAMPTZ,
    priority            VARCHAR(10) NOT NULL DEFAULT 'medium',  -- low | medium | high | critical
    goal_type           VARCHAR(20) NOT NULL DEFAULT 'custom',   -- travel | project | fitness | finance | event | custom
    state_machine_id    UUID REFERENCES state_machine_instances(id) ON DELETE SET NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'active',   -- active | completed | cancelled | expired
    completion_criteria JSONB DEFAULT '{}',                      -- { checkpoints, evidence_required }
    progress            REAL NOT NULL DEFAULT 0,                 -- 0.0 to 1.0, computed on task changes
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ,

    CONSTRAINT valid_priority CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    CONSTRAINT valid_status CHECK (status IN ('active', 'completed', 'cancelled', 'expired'))
);

CREATE INDEX idx_goals_group ON goals(group_id, status);
CREATE INDEX idx_goals_creator ON goals(creator_id);
CREATE INDEX idx_goals_deadline ON goals(deadline) WHERE status = 'active';
```

### 2.5 `tasks`

```sql
CREATE TABLE tasks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id         UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    assignee_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    priority        VARCHAR(10) NOT NULL DEFAULT 'medium',
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',   -- pending | in_progress | blocked | done | skipped
    depends_on      UUID[] NOT NULL DEFAULT '{}',             -- FK references to other tasks in same goal
    integration     JSONB,                                     -- { type, config, status, result, approval_token }
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ,

    CONSTRAINT valid_task_status CHECK (status IN ('pending', 'in_progress', 'blocked', 'done', 'skipped'))
);

CREATE INDEX idx_tasks_goal ON tasks(goal_id, sort_order);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id, status);
CREATE INDEX idx_tasks_deps ON tasks USING GIN(depends_on);
```

### 2.6 `tone_profiles`

```sql
CREATE TABLE tone_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type     VARCHAR(10) NOT NULL,                     -- "group" | "user"
    target_id       UUID NOT NULL,
    tone_vector     vector(1536),                             -- OpenAI embedding
    formality       REAL DEFAULT 0.5,                         -- 0-1
    enthusiasm      REAL DEFAULT 0.5,
    directness      REAL DEFAULT 0.5,
    humor           REAL DEFAULT 0.5,
    emoji_frequency REAL DEFAULT 0.5,
    slang_terms     TEXT[] DEFAULT '{}',
    common_phrases  TEXT[] DEFAULT '{}',
    sample_count    INTEGER NOT NULL DEFAULT 0,
    last_updated    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(target_type, target_id)
);
```

### 2.7 `conversation_memories`

```sql
CREATE TABLE conversation_memories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type     VARCHAR(10) NOT NULL,                     -- "group" | "user"
    target_id       UUID NOT NULL,
    message_hash    VARCHAR(64) NOT NULL,                     -- SHA256
    role            VARCHAR(10) NOT NULL,                     -- "human" | "ai"
    content         TEXT,                                     -- encrypted at rest
    embedding       vector(1536),                              -- nullable, populated async
    metadata        JSONB NOT NULL DEFAULT '{}',              -- { platform, message_type, referenced_goal_id, sentiment }
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ttl             TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),

    UNIQUE(target_type, target_id, message_hash)
);

CREATE INDEX idx_memories_target ON conversation_memories(target_type, target_id);
CREATE INDEX idx_memories_ttl ON conversation_memories(ttl) WHERE ttl < NOW();
```

### 2.8 `nudges`

```sql
CREATE TABLE nudges (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id             UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    recipient_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nudge_type          VARCHAR(30) NOT NULL,                  -- check_in | deadline_warning | congratulatory | accountability | blocker
    channel             VARCHAR(10) NOT NULL,                  -- group_dm | dm | digest
    content             TEXT NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'scheduled', -- scheduled | sent | delivered | read | clicked
    effectiveness       REAL,                                  -- 0-1, computed 24h after sent
    platform_msg_id     VARCHAR(255),                          -- platform-specific message ID
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at             TIMESTAMPTZ,
    read_at             TIMESTAMPTZ,
    clicked_at          TIMESTAMPTZ,

    CONSTRAINT valid_nudge_type CHECK (nudge_type IN ('check_in', 'deadline_warning', 'congratulatory', 'accountability', 'blocker')),
    CONSTRAINT valid_nudge_channel CHECK (channel IN ('group_dm', 'dm', 'digest'))
);

CREATE INDEX idx_nudges_recipient ON nudges(recipient_id, status);
CREATE INDEX idx_nudges_goal ON nudges(goal_id);
CREATE INDEX idx_nudges_scheduled ON nudges(status, sent_at) WHERE status = 'scheduled';
```

### 2.9 `state_machine_instances`

```sql
CREATE TABLE state_machine_instances (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id           UUID NOT NULL UNIQUE REFERENCES goals(id) ON DELETE CASCADE,
    state_definition_id UUID NOT NULL REFERENCES state_definitions(id),
    current_state     VARCHAR(30) NOT NULL DEFAULT 'created',
    transitions       JSONB[] NOT NULL DEFAULT '[]',          -- [{ from, to, trigger, triggered_by, timestamp }]
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sm_goal ON state_machine_instances(goal_id);
CREATE INDEX idx_sm_state ON state_machine_instances(current_state);
```

### 2.10 `state_definitions`

```sql
CREATE TABLE state_definitions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_type   VARCHAR(20) NOT NULL UNIQUE,                  -- travel | project | fitness | finance | event | custom
    states      JSONB NOT NULL,                                -- [{ name, allowed_transitions, triggers }]
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed data
INSERT INTO state_definitions (goal_type, states) VALUES
('travel', '[
    {"name": "created", "allowed_transitions": ["planning"], "triggers": ["manual"]},
    {"name": "planning", "allowed_transitions": ["booking", "cancelled"], "triggers": ["tasks_assigned"]},
    {"name": "booking", "allowed_transitions": ["confirmed", "cancelled"], "triggers": ["flights_booked"]},
    {"name": "confirmed", "allowed_transitions": ["in_progress", "cancelled"], "triggers": ["all_booked"]},
    {"name": "in_progress", "allowed_transitions": ["completed", "cancelled"], "triggers": ["trip_started"]},
    {"name": "completed", "allowed_transitions": [], "triggers": ["trip_ended"]},
    {"name": "cancelled", "allowed_transitions": [], "triggers": ["manual"]}
]'),
('project', '[
    {"name": "created", "allowed_transitions": ["scoping", "cancelled"], "triggers": ["manual"]},
    {"name": "scoping", "allowed_transitions": ["in_progress", "cancelled"], "triggers": ["tasks_assigned"]},
    {"name": "in_progress", "allowed_transitions": ["review", "blocked", "cancelled"], "triggers": ["work_started"]},
    {"name": "blocked", "allowed_transitions": ["in_progress", "cancelled"], "triggers": ["dependency_met"]},
    {"name": "review", "allowed_transitions": ["completed", "in_progress"], "triggers": ["all_done"]},
    {"name": "completed", "allowed_transitions": [], "triggers": ["approved"]},
    {"name": "cancelled", "allowed_transitions": [], "triggers": ["manual"]}
]'),
('fitness', '[
    {"name": "created", "allowed_transitions": ["active", "cancelled"], "triggers": ["manual"]},
    {"name": "active", "allowed_transitions": ["maintenance", "completed", "cancelled"], "triggers": ["week_1_complete"]},
    {"name": "maintenance", "allowed_transitions": ["active", "completed"], "triggers": ["streak_established"]},
    {"name": "completed", "allowed_transitions": [], "triggers": ["goal_met"]},
    {"name": "cancelled", "allowed_transitions": [], "triggers": ["manual"]}
]');
```

### 2.11 `integration_logs`

```sql
CREATE TABLE integration_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID REFERENCES tasks(id) ON DELETE CASCADE,
    provider    VARCHAR(50) NOT NULL,                          -- google_flights | opentable | trello | google_docs
    action      VARCHAR(20) NOT NULL,                          -- search | execute
    request     JSONB NOT NULL,
    response    JSONB,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending',        -- pending | pending_approval | success | failed
    latency_ms  INTEGER,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_integration_task ON integration_logs(task_id);
CREATE INDEX idx_integration_status ON integration_logs(status);
```

---

## 3. Index Strategy

| Table | Index | Type | Purpose |
|-------|-------|------|---------|
| `users` | `phone` | B-tree (unique) | Auth lookup |
| `users` | `last_active_at` | B-tree | Inactive user cleanup |
| `groups` | `platform_group_id + platform` | B-tree (unique) | Platform dedup |
| `groups` | `last_active_at` | B-tree | Inactive group cleanup |
| `group_members` | `user_id` | B-tree | User's groups lookup |
| `goals` | `group_id + status` | B-tree (composite) | Active goals per group |
| `goals` | `creator_id` | B-tree | User's created goals |
| `goals` | `deadline` (where active) | B-tree (partial) | Overdue goal detection |
| `tasks` | `goal_id + sort_order` | B-tree (composite) | Task ordering |
| `tasks` | `assignee_id + status` | B-tree (composite) | User's pending tasks |
| `tasks` | `depends_on` | GIN | DAG dependency query |
| `conversation_memories` | `(target_type, target_id, message_hash)` | B-tree (unique) | Dedup |
| `conversation_memories` | `ttl` | B-tree (partial) | Data purge |
| `nudges` | `recipient_id + status` | B-tree (composite) | User's nudge history |
| `nudges` | `status + sent_at` (where scheduled) | B-tree (partial) | Nudge scheduler query |
| `state_machine_instances` | `current_state` | B-tree | Stuck machines alert |
| `integration_logs` | `task_id` | B-tree | Per-task history |

---

## 4. Migration Strategy

### Initial Setup
```bash
# Install dependencies
npm install prisma @prisma/client @prisma/extension-pgvector

# Initialize
npx prisma init

# Create initial migration
npx prisma migrate dev --name init

# Seed data
npx prisma db seed
```

### Migration Workflow
```bash
# Development: create + apply
npx prisma migrate dev --name add_integration_logs

# Staging/Production: generate and apply
npx prisma migrate deploy

# If schema only (no data changes):
npx prisma db push
```

### Migration Guardrails
1. No breaking changes without a dual-write phase (add before remove)
2. All migrations must be reversible (include `down` SQL in comments)
3. Large table migrations use `pt-online-schema-change` or `pgroll`
4. Back up before any production migration

---

## 5. Data Retention & Purging

| Entity | Retention | Mechanism |
|--------|-----------|-----------|
| `conversation_memories` | 30 days from creation | `DELETE FROM conversation_memories WHERE ttl < NOW()` (cron) |
| `nudges` | 90 days from sent | `DELETE FROM nudges WHERE sent_at < NOW() - INTERVAL '90 days'` |
| `integration_logs` | 1 year | Archive to S3, then delete |
| `users` (soft deleted) | 30 days from `deleted_at` | Hard delete via purge job |
| `goals` (completed) | 1 year | Archive to S3 Parquet for analytics |
| `tone_profiles` | 30 days without updates | Delete unused profiles |

Purge jobs run daily at 03:00 UTC via the background worker.

---

## 6. Connection Pool Configuration

```json
{
  "min": 2,
  "max": 10,          // per ECS task
  "idleTimeoutMillis": 30000,
  "connectionTimeoutMillis": 5000,
  "maxUses": 5000      // auto-reconnect after 5000 queries (connection rotation)
}
```

- 4 API tasks × 10 connections = 40 max connections
- 2 worker tasks × 5 connections = 10 max connections
- Total: 50 connections (well under RDS default of ~200 for db.r6g.xlarge)

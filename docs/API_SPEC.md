# GroupGoalAI — API Specification

> Version: 1.0  
> Base URL: `https://api.groupgoalai.app/v1`  
> Format: OpenAPI 3.0 (YAML/JSON)

---

## 1. Authentication

### 1.1 Phone OTP Flow (Consumer)

```mermaid
sequenceDiagram
    User->>+API: POST /auth/otp/send { phone }
    API->>+Twilio: Send OTP via SMS
    Twilio-->>-User: SMS with 6-digit code
    API-->>-User: { ok: true }
    User->>+API: POST /auth/otp/verify { phone, code }
    API->>API: Verify code with Twilio
    API-->>-User: { token, refresh_token, user }
```

### 1.2 SSO Flow (Enterprise)

```mermaid
sequenceDiagram
    User->>+API: GET /auth/sso/{provider}
    API-->>-User: Redirect to IdP
    User->>+IdP: Authenticate
    IdP-->>-API: POST /auth/callback { SAML/OIDC token }
    API->>API: Validate, create/link user
    API-->>-User: { token, refresh_token, user }
```

### 1.3 Auth Headers

| Header | Value | Required For |
|--------|-------|-------------|
| `Authorization: Bearer <jwt>` | Access token (15min expiry) | All authenticated endpoints |
| `X-Refresh-Token: <token>` | Refresh token (30d expiry) | `/auth/refresh` |
| `X-Api-Key: <key>` | Enterprise API key | Server-to-server calls |
| `X-Idempotency-Key: <uuid>` | Unique request idempotency key | POST/PATCH/PUT mutations |

### 1.4 Error Responses

All errors follow standard envelope:

```json
{
  "errors": [{
    "code": "VALIDATION_ERROR",
    "message": "phone is required",
    "field": "phone",
    "status": 400
  }]
}
```

| HTTP Code | Error Code | Description |
|-----------|-----------|-------------|
| 400 | `VALIDATION_ERROR` | Invalid request body/params |
| 401 | `UNAUTHORIZED` | Missing or expired token |
| 403 | `FORBIDDEN` | Insufficient permissions |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `CONFLICT` | Duplicate resource (e.g., phone already registered) |
| 422 | `UNPROCESSABLE` | Business logic violation (e.g., invalid goal state transition) |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Server error (retry with backoff) |
| 502 | `LLM_ERROR` | AI model returned error or timeout |

---

## 2. Endpoints

### 2.1 Auth

#### `POST /auth/otp/send`
Send OTP to phone number.

```
Request:
{
  "phone": "+15551234567",    // E.164 format
  "channel": "sms"            // "sms" | "whatsapp" (default: sms)
}

Response (200):
{
  "data": {
    "ok": true,
    "verify_sid": "sid_abc123"  // Twilio Verify SID, for debugging
  }
}

Errors:
  400 - VALIDATION_ERROR (invalid phone format)
  429 - RATE_LIMITED (too many OTP requests)
```

#### `POST /auth/otp/verify`
Verify OTP and receive JWT.

```
Request:
{
  "phone": "+15551234567",
  "code": "123456"              // 6-digit code from SMS
}

Response (200):
{
  "data": {
    "token": "eyJhbG...",       // JWT access token (15min)
    "refresh_token": "eyJhb...", // JWT refresh token (30d)
    "user": {
      "id": "uuid",
      "phone": "+15551234567",
      "display_name": null,
      "is_new_user": true        // first sign-in → onboarding
    }
  }
}

Errors:
  401 - UNAUTHORIZED (invalid code)
  429 - RATE_LIMITED (too many attempts)
```

#### `POST /auth/refresh`
Exchange refresh token for new access token.

```
Request:
{
  "refresh_token": "eyJhb..."
}

Response (200):
{
  "data": {
    "token": "eyJhb...",
    "refresh_token": "eyJhb..."  // rotated
  }
}
```

#### `GET /auth/sso/{provider}`
Redirect user to SSO provider. Providers: `google`, `microsoft`, `okta`.

```
Response (302): Redirect to IdP login page
```

#### `POST /auth/callback`
SSO callback handler (called by IdP).

```
Request:
{
  "code": "auth_code_from_idp",
  "state": "state_token"       // CSRF protection
}

Response (200):
{ "data": { "token": "...", "refresh_token": "...", "user": {...} } }
```

---

### 2.2 Users

#### `GET /users/me`
Get current user profile.

```
Response (200):
{
  "data": {
    "id": "uuid",
    "phone": "+15551234567",
    "display_name": "Alex",
    "avatar_url": "https://...",
    "timezone": "America/New_York",
    "email": "alex@example.com",       // enterprise only
    "tone_profile_id": "uuid",
    "preferences": {
      "nudge_schedule": "default",     // "default" | "aggressive" | "gentle"
      "quiet_hours_start": "22:00",
      "quiet_hours_end": "08:00",
      "max_daily_nudges": 3,
      "notification_channels": ["push", "whatsapp"]
    },
    "plan": "premium",                 // "free" | "premium" | "family" | "startup" | "enterprise"
    "created_at": "2026-05-01T00:00:00Z",
    "group_count": 3,
    "active_goal_count": 2,
    "completion_rate": 0.72
  }
}
```

#### `PATCH /users/me`
Update profile.

```
Request:
{
  "display_name": "Alex K.",
  "timezone": "America/Chicago",
  "preferences": {
    "nudge_schedule": "gentle"
  }
}

Response (200): { "data": { ...updated user... } }
```

#### `DELETE /users/me`
Delete account and all data (GDPR).

```
Response (200): { "data": { "deleted": true } }
```

#### `POST /users/me/export`
Request data export (GDPR).

```
Response (200): { "data": { "export_url": "https://...", "expires_at": "..." } }
```

---

### 2.3 Groups

#### `GET /groups`
List user's groups.

```
Query params:
  ?cursor=      Pagination cursor
  &limit=20     Items per page (max 100)
  &search=      Name search

Response (200):
{
  "data": [
    {
      "id": "uuid",
      "display_name": "Cancun Trip",
      "platform": "whatsapp",
      "platform_group_id": "jid_abc123",
      "language": "en",
      "goal_count": 2,
      "member_count": 8,
      "my_role": "admin",              // "member" | "admin" | "owner"
      "last_active_at": "2026-05-20T..."
    }
  ],
  "meta": { "cursor": "...", "has_more": false }
}
```

#### `POST /groups`
Create group.

```
Request:
{
  "display_name": "Cancun Trip",
  "platform": "whatsapp",                               // "whatsapp" | "telegram" | "slack" | "discord"
  "platform_group_id": "jid_abc123",                    // platform-specifc group ID
  "language": "en"                                      // BCP-47
}

Response (201): { "data": { ...group... } }
```

#### `GET /groups/{id}`
Get group detail.

```
Response (200):
{
  "data": {
    "id": "uuid",
    "display_name": "Cancun Trip",
    "platform": "whatsapp",
    "language": "en",
    "tone_profile": {
      "formality": 0.3,
      "enthusiasm": 0.8,
      "directness": 0.6,
      "humor": 0.9,
      "emoji_frequency": 0.7,
      "slang_terms": ["vibe", "slay", "no cap"]
    },
    "goals": [
      {
        "id": "uuid",
        "title": "Plan Cancun trip",
        "status": "active",
        "progress": 0.45,
        "deadline": "2026-06-10"
      }
    ],
    "members": [
      {
        "user_id": "uuid",
        "display_name": "Alex",
        "role": "admin",
        "response_rate": 0.92,
        "active_task_count": 2
      }
    ],
    "settings": {
      "nudge_rules": { "frequency": "daily", "channel": "dm" },
      "quiet_hours": { "start": "22:00", "end": "08:00" }
    }
  }
}
```

#### `PATCH /groups/{id}`
Update group settings.

```
Request:
{
  "display_name": "Cancun 2026",
  "language": "en",
  "settings": {
    "nudge_rules": { "frequency": "every_12h", "channel": "dm" }
  }
}
```

#### `POST /groups/{id}/members`
Add members.

```
Request:
{
  "user_ids": ["uuid1", "uuid2"]   // must already be registered users
}

Response (200): { "data": { "added": 2, "already_member": 0 } }
```

#### `DELETE /groups/{id}/members/{userId}`
Remove member.

```
Response (200): { "data": { "removed": true } }
```

---

### 2.4 Goals

#### `GET /goals`
List user's goals across all groups.

```
Query params:
  ?status=active        // "active" | "completed" | "cancelled" | "all"
  &group_id=uuid        Filter by group
  &priority=high        Filter by priority
  &cursor=              Pagination
  &limit=50

Response (200):
{
  "data": [
    {
      "id": "uuid",
      "group_id": "uuid",
      "group_name": "Cancun Trip",
      "title": "Plan Cancun trip",
      "description": "10-person bachelor party, June 10-14",
      "deadline": "2026-06-10T00:00:00Z",
      "priority": "high",
      "status": "active",
      "progress": 0.45,             // tasks completed / total
      "task_count": 8,
      "completed_task_count": 3,
      "overdue_task_count": 1,
      "my_task_count": 2,
      "days_remaining": 15,
      "state_machine_id": "uuid",
      "created_at": "2026-05-01T00:00:00Z"
    }
  ],
  "meta": { "cursor": "...", "has_more": true }
}
```

#### `POST /goals`
Create goal (with optional AI decomposition).

```
Request:
{
  "group_id": "uuid",
  "title": "Plan bachelor party in Cancun",
  "description": "10 guys, June 10-14, budget $2000/person",
  "deadline": "2026-06-10T00:00:00Z",
  "priority": "high",
  "goal_type": "travel",            // "travel" | "project" | "fitness" | "finance" | "event" | "custom"
  "decompose": true                 // true → AI generates task breakdown
}

Response (201):
{
  "data": {
    "id": "uuid",
    "title": "Plan bachelor party in Cancun",
    "status": "active",
    "progress": 0,
    "tasks": [                      // AI-generated if decompose=true
      { "title": "Book flights", "assignee_id": null, "status": "pending" },
      { "title": "Reserve hotel", "assignee_id": null, "status": "pending" },
      { "title": "Plan itinerary", "assignee_id": null, "status": "pending" },
      { "title": "Book restaurants", "assignee_id": null, "status": "pending" },
      { "title": "Arrange airport transfers", "assignee_id": null, "status": "pending" }
    ],
    "state_machine": {
      "id": "uuid",
      "current_state": "created",
      "allowed_transitions": ["assign", "start"]
    }
  }
}
```

#### `POST /goals/decompose`
Preview AI decomposition without saving.

```
Request:
{
  "title": "Plan bachelor party in Cancun",
  "description": "10 guys, June 10-14, budget $2000/person",
  "goal_type": "travel"
}

Response (200):
{
  "data": {
    "tasks": [
      { "title": "Book flights", "estimated_duration": "1 day", "depends_on": [] },
      { "title": "Reserve hotel", "estimated_duration": "1 day", "depends_on": [] },
      { "title": "Plan itinerary", "estimated_duration": "2 days", "depends_on": ["Book flights", "Reserve hotel"] }
    ]
  }
}
```

#### `GET /goals/{id}`
Get goal detail with full task DAG.

```
Response (200):
{
  "data": {
    "id": "uuid",
    "title": "Plan bachelor party in Cancun",
    "status": "active",
    "progress": 0.45,
    "deadline": "2026-06-10T00:00:00Z",
    "priority": "high",
    "goal_type": "travel",
    "description": "10 guys, June 10-14, budget $2000/person",
    "state_machine": {
      "id": "uuid",
      "current_state": "in_progress",
      "transitions": [
        { "from": "created", "to": "assigned", "trigger": "manual", "at": "..." },
        { "from": "assigned", "to": "in_progress", "trigger": "first_task_started", "at": "..." }
      ]
    },
    "tasks": [
      {
        "id": "uuid",
        "title": "Book flights",
        "assignee": { "id": "uuid", "name": "Alex" },
        "status": "done",
        "depends_on": [],
        "integration": null
      },
      {
        "id": "uuid",
        "title": "Reserve hotel",
        "assignee": { "id": "uuid", "name": "Jordan" },
        "status": "in_progress",
        "depends_on": [],
        "integration": {
          "type": "google_flights",
          "status": "completed",
          "result": {
            "option": "Delta, $375, Jun 10 08:00 - 12:30",
            "booking_ref": "DL1234"
          }
        }
      },
      {
        "id": "uuid",
        "title": "Plan itinerary",
        "assignee": null,
        "status": "blocked",
        "depends_on": ["book_flights_task_id", "reserve_hotel_task_id"],
        "integration": null,
        "blocked_by": ["reserve_hotel_task_id"]  // dependency not met
      }
    ],
    "nudge_history": [
      {
        "id": "uuid",
        "recipient_id": "uuid",
        "type": "deadline_warning",
        "sent_at": "2026-05-20T10:00:00Z",
        "effectiveness": 0.8
      }
    ],
    "created_at": "2026-05-01T00:00:00Z",
    "completed_at": null
  }
}
```

#### `PATCH /goals/{id}`
Update goal.

```
Request:
{
  "title": "Updated title",
  "description": "Updated description",
  "deadline": "2026-06-15T00:00:00Z",
  "priority": "critical"
}
```

#### `DELETE /goals/{id}`
Delete goal and all associated tasks.

```
Response (200): { "data": { "deleted": true } }
```

#### `POST /goals/{id}/complete`
Mark goal as complete (triggers celebration flow).

```
Response (200):
{
  "data": {
    "status": "completed",
    "completed_at": "2026-05-20T12:00:00Z",
    "celebration": {
      "type": "confetti",
      "message": "Cancun trip fully planned! 🎉",
      "stats": {
        "total_tasks": 8,
        "completed_on_time": 6,
        "total_cost_saved": "$450",
        "total_nudges_sent": 12,
        "average_lag_per_task": "1.2 days"
      }
    }
  }
}
```

---

### 2.5 Tasks

#### `GET /goals/{goalId}/tasks`
List tasks for a goal.

```
Query params:
  ?status=pending,done    Filter by status (comma-separated)
  &assignee_id=uuid       Filter by assignee

Response (200):
{
  "data": [
    {
      "id": "uuid",
      "title": "Book flights",
      "assignee": { "id": "uuid", "name": "Alex" },
      "status": "done",
      "priority": "high",
      "depends_on": [],
      "blocked_by": [],
      "integration": { "type": "google_flights", "status": "completed" },
      "completed_at": "2026-05-18T14:00:00Z"
    }
  ]
}
```

#### `POST /goals/{goalId}/tasks`
Add task to goal.

```
Request:
{
  "title": "Buy travel insurance",
  "assignee_id": "uuid",               // optional, null = unassigned
  "priority": "medium",
  "depends_on": ["task_uuid_1"],       // optional DAG dependencies
  "integration": null                   // optional: { type: "opentable", config: {...} }
}
```

#### `PATCH /tasks/{id}`
Update task.

```
Request:
{
  "title": "Updated title",
  "status": "in_progress",             // "pending" | "in_progress" | "blocked" | "done" | "skipped"
  "assignee_id": "uuid",
  "priority": "high"
}
```

#### `POST /tasks/{id}/complete`
Mark task done. Validates DAG (dependencies must be complete).

```
Response (200):
{
  "data": {
    "status": "done",
    "completed_at": "2026-05-20T12:00:00Z",
    "unblocked_tasks": ["task_uuid_1"]   // tasks that were waiting on this one
  }
}

Errors:
  422 - UNPROCESSABLE (dependencies not met: "blocked_by": ["task_uuid_x"])
```

---

### 2.6 Nudges

#### `GET /nudges`
List user's nudge history.

```
Query params:
  ?status=sent                "scheduled" | "sent" | "read" | "clicked"
  &goal_id=uuid               Filter by goal
  &cursor=
  &limit=50

Response (200):
{
  "data": [
    {
      "id": "uuid",
      "goal_id": "uuid",
      "goal_title": "Plan Cancun trip",
      "nudge_type": "deadline_warning",
      "channel": "dm",
      "content": "Hey Alex! Just a heads-up — flights need booking by Friday. Want me to search options?",
      "status": "clicked",
      "effectiveness": 0.8,
      "sent_at": "2026-05-20T10:00:00Z",
      "read_at": "2026-05-20T10:05:00Z",
      "clicked_at": "2026-05-20T10:06:00Z"
    }
  ],
  "meta": { "cursor": "...", "has_more": true }
}
```

#### `POST /nudges/{id}/effect`
Record nudge effectiveness (user feedback or observed action).

```
Request:
{
  "follow_up_action": "task_completed",    // "task_completed" | "task_started" | "dismissed" | "snoozed"
  "follow_up_task_id": "uuid",             // optional
  "user_rating": 4                          // 1-5 (optional)
}

Response (200): { "data": { "effectiveness": 0.85 } }
```

---

### 2.7 Integrations

#### `POST /integrations/{provider}/search`
Search via integration provider.

```
Providers: "google_flights" | "opentable" | "trello" | "google_docs"

Request (google_flights):
{
  "origin": "JFK",
  "destination": "CUN",
  "departure_date": "2026-06-10",
  "return_date": "2026-06-14",
  "passengers": 10
}

Response (200):
{
  "data": {
    "provider": "google_flights",
    "results": [
      {
        "id": "opt_1",
        "airline": "Delta",
        "price": 375,
        "currency": "USD",
        "departure": "2026-06-10T08:00:00Z",
        "arrival": "2026-06-10T12:30:00Z",
        "stops": 0,
        "booking_url": "https://..."
      }
    ]
  }
}
```

#### `POST /integrations/{provider}/execute`
Execute an action (requires human approval).

```
Request (opentable):
{
  "action": "book",
  "selection_id": "opt_2",        // from earlier search
  "booking_details": {
    "date": "2026-06-12",
    "time": "20:00",
    "party_size": 8
  },
  "approval_token": "hplt_abc"    // from approval flow
}

Response (201):
{
  "data": {
    "provider": "opentable",
    "status": "confirmed",
    "confirmation": {
      "reference": "OT123456",
      "restaurant": "Da Nico",
      "date": "2026-06-12T20:00:00Z",
      "party_size": 8
    }
  }
}
```

**Approval Flow:**

```
POST /tasks/{id}/approve
Response: { approval_token, expires_at }
→ User reviews in dashboard
→ POST /tasks/{id}/confirm with approval_token
→ Integration executes
```

---

### 2.8 Analytics (Enterprise)

#### `GET /analytics/goals`
Goal completion analytics for org.

```
Query params:
  ?period=30d                 "7d" | "30d" | "90d" | "12m"
  &group_id=uuid              Filter by group

Response (200):
{
  "data": {
    "total_goals": 45,
    "completed_goals": 28,
    "completion_rate": 0.62,
    "avg_completion_days": 14.3,
    "overdue_goals": 5,
    "trend": [
      { "date": "2026-04-01", "completion_rate": 0.55 },
      { "date": "2026-05-01", "completion_rate": 0.62 }
    ],
    "nudge_effectiveness": {
      "check_in": 0.72,
      "deadline_warning": 0.85,
      "congratulatory": 0.45
    },
    "top_blockers": [
      { "task": "Book flights", "frequency": 8 },
      { "task": "Get approvals", "frequency": 5 }
    ]
  }
}
```

#### `GET /analytics/team`
Team performance metrics.

```
Response (200):
{
  "data": {
    "active_users": 24,
    "avg_response_rate": 0.78,
    "avg_completion_rate": 0.65,
    "member_heatmap": [
      { "user_id": "uuid", "name": "Alex", "response_rate": 0.92, "tasks_completed": 12, "avg_lag_days": 1.2 }
    ]
  }
}
```

---

### 2.9 Admin (Enterprise)

#### `GET /admin/audit`
Audit log of all AI interactions.

```
Query params:
  ?from=2026-05-01
  &to=2026-05-20
  &user_id=uuid
  &action=goal_created         "message_processed" | "nudge_sent" | "integration_executed" | "goal_created"
  &cursor=
  &limit=100

Response (200):
{
  "data": [
    {
      "id": "uuid",
      "timestamp": "2026-05-20T10:00:00Z",
      "actor_id": "uuid",
      "action": "nudge_sent",
      "details": {
        "nudge_type": "deadline_warning",
        "goal_id": "uuid",
        "recipient_id": "uuid",
        "llm_model": "gpt-4o-mini",
        "tokens_used": 450,
        "latency_ms": 320
      }
    }
  ],
  "meta": { "cursor": "...", "has_more": true }
}
```

---

### 2.10 Health

#### `GET /health`
Basic health check.

```
Response (200):
{
  "data": {
    "status": "ok",
    "version": "1.0.0",
    "uptime_seconds": 86400,
    "dependencies": {
      "postgres": "connected",
      "redis": "connected",
      "pinecone": "connected",
      "openai": "available"
    }
  }
}
```

#### `GET /health/ready`
Readiness probe (for load balancer).

```
Response (200): { "status": "ready" }
Response (503): { "status": "not_ready", "reason": "database connection failed" }
```

---

## 3. WebSocket Events

Connect at `wss://api.groupgoalai.app/v1/ws`

### 3.1 Authentication
```
→ { "type": "auth", "token": "jwt_token" }
← { "type": "auth_ok", "user_id": "uuid" }
```

### 3.2 Server → Client Events

| Event | Payload | Trigger |
|-------|---------|---------|
| `nudge.new` | `{ nudge_id, goal_id, type, content, sender }` | New nudge dispatched |
| `goal.updated` | `{ goal_id, progress, status, updated_field }` | Goal/task state change |
| `task.completed` | `{ task_id, goal_id, title, completed_by }` | Teammate finished a task |
| `milestone.reached` | `{ goal_id, title, milestone_percent }` | 25/50/75/100% progress |
| `ai.response` | `{ platform, group_id, content, tone_profile }` | AI responded in group |
| `member.joined` | `{ group_id, user_id, name }` | New member added to group |
| `member.left` | `{ group_id, user_id, name }` | Member removed |

### 3.3 Client → Server Events

| Event | Payload | Effect |
|-------|---------|--------|
| `nudge.read` | `{ nudge_id }` | Marks nudge as read |
| `nudge.ack` | `{ nudge_id, action }` | User responded to nudge |
| `typing` | `{ group_id, is_typing }` | Typing indicator (chat) |

---

## 4. Rate Limits

| Scope | Limit | Header |
|-------|-------|--------|
| Per user (authenticated) | 100 req/min | `X-RateLimit-User` |
| Per IP (unauthenticated) | 30 req/min | `X-RateLimit-IP` |
| OTP send | 3/phone/hour | `X-RateLimit-OTP` |
| OTP verify | 5/phone/hour | |
| Goal decompose | 10/user/hour | |
| Integration search | 30/user/hour | |
| Integration execute | 10/user/hour | |

Rate limit response:
```
Status: 429
Headers:
  Retry-After: 60
  X-RateLimit-Reset: 1684567890
Body: { "errors": [{ "code": "RATE_LIMITED", "message": "Too many requests", "retry_after": 60 }] }
```

---

## 5. Pagination

All list endpoints use cursor-based pagination:

```
Request:  GET /goals?cursor=eyJpZCI6IjEyMyJ9&limit=20
Response: {
  "data": [...],
  "meta": {
    "cursor": "eyJpZCI6IjEyNCJ9",   // next cursor (null if last page)
    "has_more": true
  }
}
```

Cursor is a base64-encoded JSON `{ id: "last_item_uuid" }`. Always use the returned cursor — never construct your own.

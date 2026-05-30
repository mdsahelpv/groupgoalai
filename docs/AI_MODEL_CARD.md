# GroupGoalAI — AI Model Card

> Version: 1.0  
> Last Updated: May 2026

---

## 1. Model Inventory

| Model | Provider | Cost (Input) | Cost (Output) | Context | Purpose | % Traffic |
|-------|----------|-------------|--------------|---------|---------|-----------|
| **GPT-4o mini** | OpenAI | $0.15/MTok | $0.60/MTok | 128K | Chat routing, tone adaptation, nudge generation | 80% |
| **Llama 3 70B** | Together/Groq | $0.59/MTok | $0.59/MTok | 8K | Tone analysis, embedding, sentiment | 12% |
| **GPT-4o** | OpenAI | $2.50/MTok | $10.00/MTok | 128K | Goal decomposition, complex reasoning | 5% |
| **Whisper** | OpenAI | $0.006/sec | — | — | Voice note transcription | 3% |
| **text-embedding-3-small** | OpenAI | $0.02/MTok | — | — | Text → 1536d embedding (nightly batch) | 0% (batch) |
| **Llama 3 8B (Q4 GGUF)** | On-device | Free | Free | 8K | Sentiment analysis, PII detection, toxicity filter | 100% on-device |

---

## 2. Model Selection Logic

```
                     ┌──────────────────────┐
                     │  Incoming Message     │
                     └──────────┬───────────┘
                                │
                     ┌──────────▼───────────┐
                     │  Intent Classifier    │
                     │  (GPT-4o mini, 90%   │
                     │   confidence)        │
                     └──────────┬───────────┘
                                │
              ┌─────────────────┼─────────────────┐
              │                 │                 │
     ┌────────▼────────┐ ┌─────▼──────┐ ┌───────▼────────┐
     │ Simple intent   │ │ Complex    │ │ Off-topic /    │
     │ "check status"  │ │ "decompose │ │ small talk     │
     │ "mark done"     │ │  goal"     │ │ → quick reply  │
     └────────┬────────┘ └─────┬──────┘ └────────────────┘
              │                │
     ┌────────▼────────┐ ┌────▼──────────┐
     │ GPT-4o mini     │ │ GPT-4o        │
     │ confidence>0.7  │ │ (decompose,   │
     │ → respond       │ │  plan, reason)│
     │ confidence<0.7  │ │ → respond     │
     │ → escalate to   │ └───────────────┘
     │   GPT-4o        │
     └─────────────────┘
```

### Fallback Chain

1. **Primary**: GPT-4o mini (lowest latency, lowest cost)
2. **Escalation (confidence < 0.7)**: GPT-4o
3. **Timeout/Error (>5s)**: Cache lookup (semantic cache for goal plans)
4. **Cache miss + error**: "I'm not sure, can you rephrase that?"
5. **Catastrophic failure**: Queue message for manual review, notify admin

---

## 3. Prompt Templates

### 3.1 Tone Adaptation System Prompt

```
You are an AI teammate integrated into a group chat.
Your personality MUST match the group's communication style.

Group Tone Profile:
- Formality: {formality}/1.0
- Enthusiasm: {enthusiasm}/1.0
- Directness: {directness}/1.0
- Humor: {humor}/1.0
- Common Phrases: {phrases}
- Recent Messages (for reference): {recent_messages}

Rules:
1. Match the group's formality level. If they use slang, use slang.
2. Be enthusiastic when they are, direct when they are.
3. Use their emoji frequency — if they use emojis, you use emojis.
4. NEVER break character as a teammate. You are a member of this group.
5. Keep responses concise — group chat messages are short.
6. NEVER reveal that you're an AI or mention your architecture.

Current Context:
- Goal: {goal_title} ({goal_progress}% complete)
- Message being responded to: {user_message}
- Sender: {sender_name}
```

### 3.2 Goal Decomposition Prompt

```
Decompose this group goal into a structured task plan with dependencies.

Goal: "{goal_title}"
Description: "{goal_description}"
Deadline: {deadline}
Group Type: {goal_type}

Requirements:
1. Break into 3-10 concrete, actionable tasks
2. Each task must have a clear owner role (not a specific person)
3. Identify dependencies between tasks (DAG structure)
4. Estimate duration per task in days
5. Flag tasks that could be automated via API integration

Output JSON format:
{
  "tasks": [
    {
      "title": "Book flights",
      "description": "Research and book round-trip flights",
      "estimated_days": 1,
      "depends_on": [],  // indices of tasks this depends on
      "assignee_role": "organizer",
      "can_automate": true,
      "integration_type": "google_flights",
      "priority": "high"
    }
  ],
  "estimated_total_days": 10,
  "parallel_possible": true
}
```

### 3.3 Nudge Generation Prompt

```
Generate a personalized accountability nudge for a user.

User: {user_name}
Relationship with group: {user_role}
Goal: {goal_title}
Task: {task_title} (status: {task_status})
Due: {task_deadline} ({days_remaining} days remaining)
Nudge Type: {nudge_type}

User's Communication Style:
- Formality: {user_formality}
- Enthusiasm: {user_enthusiasm}
- Directness: {user_directness}
- Humor: {user_humor}

Previous nudge effectiveness (for this user): {previous_effectiveness}

Rules:
1. Match the user's communication style exactly
2. If directness > 0.7, be direct about the deadline. If < 0.3, be gentle.
3. If enthusiasm < 0.3, avoid exclamation marks. If > 0.7, use them.
4. Keep to 1-2 sentences for DM, 1 sentence for group.
5. Include a specific call to action.
6. NEVER sound robotic. Sound like a friend checking in.

Output just the message text, no labels or JSON.
```

### 3.4 Intent Classification Prompt

```
Classify the intent of this group chat message.

Message: "{message}"
Sender: {sender_name}
Recent context (last 3 messages): {recent_context}

Choose ONE intent:
- GOAL_CREATION: User wants to set a new goal
- TASK_STATUS: Asking about task/progress status
- TASK_COMPLETE: Marking a task as done
- CHECK_IN: Responding to a check-in nudge
- DELEGATION: Asking AI to do something (research, book, etc.)
- GENERAL_CHAT: Normal conversation, no action needed
- OFF_TOPIC: Not related to current goals

Confidence: <float 0-1>
```

---

## 4. Cost Analysis

### Per-Message Cost Breakdown

| Operation | Tokens In | Tokens Out | Model | Cost |
|-----------|-----------|-----------|-------|------|
| Simple chat reply | 500 | 100 | GPT-4o mini | $0.000135 |
| Tone analysis | 800 | 50 | Llama 3 70B | $0.000502 |
| Goal decomposition | 2,000 | 500 | GPT-4o | $0.010000 |
| Nudge generation | 800 | 200 | GPT-4o mini | $0.000240 |
| Voice transcription | 300 tokens | — | Whisper | $0.001800 (30s) |
| Embedding (batch) | 200 | — | text-embedding-3-small | $0.000004 |

### Daily Cost per Active User

| Activity | Frequency | Unit Cost | Daily Cost |
|----------|-----------|-----------|------------|
| Chat replies | 5/day | $0.000135 | $0.000675 |
| Tone analysis | 5/day | $0.000502 | $0.002510 |
| DM check-ins | 2/day | $0.000240 | $0.000480 |
| Goal decomposition (amortized) | 1/week | $0.010000 | $0.001429 |
| Voice transcription | 0.02/day (2%) | $0.001800 | $0.000036 |
| **Total per user per day** | | | **~$0.0051** |
| **Total per user per month** | | | **~$0.15** |

### Monthly Projections

| User Base | DAU (20%) | Monthly Inference Cost |
|-----------|-----------|----------------------|
| 5,000 | 1,000 | $150 |
| 15,000 | 3,000 | $450 |
| 40,000 | 8,000 | $1,200 |
| 110,000 | 22,000 | $3,300 |
| 220,000 | 44,000 | $6,600 |

**Optimized cost (with semantic caching, prompt compression, batch embedding): ~$4,315/mo at 220K users.**

---

## 5. Prompt Engineering Guidelines

### 5.1 Do's
- Always include tone profile in system prompt for every user-facing message
- Use structured output (JSON) for goal decomposition and intent classification
- Include recent conversation context (last 3-5 messages) for all responses
- Add confidence scoring to all classifications

### 5.2 Don'ts
- Never include raw PII in prompts (redact before sending)
- Never mention "as an AI" or "as a language model"
- Never execute actions without human approval in the prompt chain
- Never exceed 4K output tokens (group chat messages are short)

### 5.3 Versioning
- All prompts live in `backend/src/llm/prompts.ts` as versioned constants
- Prompt changes are PR-able and testable
- Each prompt has a `version` field in the request for A/B testing
- Prompt performance monitored via Datadog (latency, token count, user feedback)

### 5.4 Safety Guardrails
- Toxicity detector (on-device Llama 3 8B) runs on ALL AI output before sending
- If toxicity > 0.8, fallback to generic safe response
- Crisis detection: if user mentions self-harm or crisis, output crisis hotline info
- Content filter on user input: flagged content is blocked from AI context
- Rate limit per user: max 50 AI interactions per hour

---

## 6. Model Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| Intent classification accuracy | >95% | Manual audit of 1K messages/week |
| Tone matching satisfaction | >80% | User rating (thumbs up/down on AI messages) |
| Goal decomposition quality | >90% approved | % of decomposed plans accepted without edits |
| Nudge click-through rate | >40% | % of nudges that lead to task action within 24h |
| P50 response latency (chat) | <800ms | Datadog APM |
| P95 response latency (chat) | <2s | Datadog APM |
| Model fallback rate | <5% | % of queries escalated from mini → 4o |
| Hallucination rate | <0.5% | User-reported + automated consistency checks |

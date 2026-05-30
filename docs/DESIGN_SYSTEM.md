# GroupGoalAI — Design System

> Version: 1.0  
> Framework: Next.js (Tailwind CSS) + shadcn/ui + Android Material 3 + iOS SwiftUI  
> Last Updated: May 2026

---

## 1. Brand Identity

### Personality
**"Hyper-competent friend"** — Warm, capable, slightly playful. Like the friend who remembers everyone's deadlines and makes the group chat actually productive without being annoying.

### Voice
- First-person: "I noticed you haven't booked the hotel yet"
- Never robotic: no "processing your request", no "as an AI"
- Concise: group chat messages are 1-2 sentences
- Adaptive: mirrors the group's energy exactly

### Tone Scale
```
Formal ────────────────────────────────────────────────── Casual
  │          │          │          │          │          │
  0.0       0.2        0.4        0.6        0.8        1.0
  (Legal    (Business  (Polite    (Friendly  (Close     (Group of
   doc)      email)     stranger)  colleague) friends)    besties)
```

---

## 2. Color Palette

### Brand Colors

| Token | Hex (Light) | Hex (Dark) | Usage |
|-------|-------------|------------|-------|
| `--color-primary` | `#6C5CE7` | `#A29BFE` | Primary actions, links, AI identity |
| `--color-secondary` | `#00B894` | `#55EFC4` | Success, completion, growth |
| `--color-accent` | `#FDCB6E` | `#F9CA24` | Celebrations, highlights, warnings |
| `--color-danger` | `#E17055` | `#FC5C65` | Errors, overrides, blockers |
| `--color-info` | `#74B9FF` | `#74B9FF` | Information, notifications |

### Neutral Palette

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `--bg-primary` | `#FFFFFF` | `#0A0A1A` | Main background |
| `--bg-secondary` | `#F8F9FA` | `#1A1A2E` | Card/panel background |
| `--bg-tertiary` | `#F1F3F5` | `#2D2D44` | Hover/active states |
| `--border` | `#E9ECEF` | `#3D3D54` | Dividers, borders |
| `--text-primary` | `#1A1A2E` | `#F8F9FA` | Primary text |
| `--text-secondary` | `#6C757D` | `#ADB5BD` | Secondary/muted text |
| `--text-tertiary` | `#ADB5BD` | `#6C757D` | Placeholder, disabled |

### Semantic Colors by Progress

| Progress | Color | Hex | Emoji |
|----------|-------|-----|-------|
| 0-24% | `--color-muted` | `#ADB5BD` | 📋 |
| 25-49% | `--color-info` | `#74B9FF` | 🏃 |
| 50-74% | `--color-accent` | `#FDCB6E` | 🔥 |
| 75-99% | `--color-secondary` | `#00B894` | 🎯 |
| 100% | Gold animation | `#FFD700` | 🎉 |

---

## 3. Typography

### Font Stack

| Usage | Font | Fallback |
|-------|------|----------|
| UI (headings, body) | **Inter** | system-ui, -apple-system, sans-serif |
| Code, data, numbers | **JetBrains Mono** | monospace |

### Type Scale (Tailwind tokens)

```
text-xs:   12px / 16px    (captions, metadata)
text-sm:   14px / 20px    (secondary text, labels)
text-base: 16px / 24px    (body text)         ← Default
text-lg:   18px / 28px    (large body)
text-xl:   20px / 28px    (card titles)
text-2xl:  24px / 32px    (section headers)
text-3xl:  30px / 36px    (page titles)
text-4xl:  36px / 44px    (hero headers)
```

### Font Weights

| Weight | CSS Token | Usage |
|--------|-----------|-------|
| 400 | `font-normal` | Body text |
| 500 | `font-medium` | Labels, nav items |
| 600 | `font-semibold` | Card titles, buttons |
| 700 | `font-bold` | Headings |
| 800 | `font-extrabold` | Hero text (rare) |

---

## 4. Spacing

### Scale (Tailwind tokens)

```
p-0:   0px
p-1:   4px
p-2:   8px
p-3:   12px
p-4:   16px     ← Default padding
p-5:   20px
p-6:   24px     ← Card padding
p-8:   32px     ← Section padding
p-10:  40px
p-12:  48px
p-16:  64px     ← Page padding
```

### Component Spacing

| Component | Padding | Gap |
|-----------|---------|-----|
| Card | `p-6` | `gap-4` |
| Modal | `p-6` | `gap-6` |
| List item | `px-4 py-3` | `gap-3` |
| Button | `px-4 py-2` | `gap-2` |
| Input | `px-3 py-2` | — |
| Badge | `px-2 py-0.5` | — |

---

## 5. Component Specifications

### 5.1 Button

```
┌─────────────────────┐
│  Primary (Purple)   │  ← bg-primary, white text, full or auto width
├─────────────────────┤
│  Secondary (Green)  │  ← bg-secondary, white text (success actions)
├─────────────────────┤
│  Ghost              │  ← transparent bg, primary text (secondary actions)
├─────────────────────┤
│  Danger             │  ← bg-danger, white text (destructive actions)
├─────────────────────┤
│  Loading            │  ← spinner icon + "Loading..." text, disabled
└─────────────────────┘

States: default → hover → active → disabled → loading
Border radius: rounded-lg (8px)
```

### 5.2 Card

```
┌──────────────────────────────────────┐
│ ┌──────────┐                         │
│ │ Avatar   │  Title                  │
│ │ (48x48)  │  Subtitle (muted)        │
│ └──────────┘                         │
│                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │  Progress bar
│  65% 🔥                              │
│                                      │
│  • Task 1                     ✅     │
│  • Task 2               ◻ Pending   │
│  • Task 3               ◻ Pending   │
│                                      │
│  ┌──────┐ ┌──────┐ ┌──────────────┐ │
│  │Alex  │ │Jordan│ │ +3 more       │ │  Avatar stack (assignees)
│  └──────┘ └──────┘ └──────────────┘ │
│                                      │
│  Due May 30 (8 days left)    🔔 3   │  Footer metadata
└──────────────────────────────────────┘

Hover: lift shadow, slight scale (transform: translateY(-2px))
Tap: scale(0.98)
```

### 5.3 Progress Bar

```
┌──────────────────────────────────────┐
│  Plan bachelor party     🏃 45%     │  ← title + emoji + percent
│  ┌━━━━━━━━━━━━━━━━━╸━━━━━━━━━━━━━━┐ │
│  ████████████████████░░░░░░░░░░░░░ │ │  ← filled (primary) + empty (bg-tertiary)
│  └─────────────────────────────────┘ │
│  ━━━━━━ ━━━━━━━━ ━━━━━━━━━ ━━━━━─── │  ← micro-tasks below
│  ✅ done 🔄 in progress ◻ pending   │
└──────────────────────────────────────┘

Emoji Thresholds:
  0%: 📋 "Not started"
  25%: 🏃 "Making moves"
  50%: 🔥 "Halfway there"
  75%: 🎯 "Almost done"
  100%: 🎉 Celebration animation (confetti)

Height: 8px (thin), 16px (default), 24px (large)
Animation: width transition 500ms ease-out
```

### 5.4 Avatar

```
Sizes:
  sm: 24px    (inline, comment)
  md: 32px    (list items)         ← Default
  lg: 40px    (card headers)
  xl: 64px    (profile page)

Types:
  [Photo]  — User uploaded image, rounded-full
  [AL]     — Initials fallback (first 2 of name), brand-colored bg
  [🤖]     — AI avatar: purple gradient circle, robot emoji or icon

AI Avatar: bg gradient #6C5CE7 → #A29BFE, single "goal eye" icon
```

### 5.5 Badge

```
┌──────────┐
│  High    │  ← priority: red bg (critical), orange (high), blue (medium), gray (low)
├──────────┤
│  Active  │  ← status: green (completed), yellow (active), gray (cancelled)
├──────────┤
│  Travel  │  ← goal_type: category colors
└──────────┘

Size: text-xs, px-2 py-0.5, rounded-full
```

### 5.6 Toast

```
┌──────────────────────────────────────┐
│  🎉 Task completed!              ✕   │  ← icon + message + dismiss
│  "Booked flight" was marked done     │
└──────────────────────────────────────┘

Types: success (green), error (red), info (blue), warning (yellow)
Position: bottom-right (desktop), bottom-center (mobile)
Duration: auto-dismiss after 5s, manual dismiss on click
Stack: max 3 visible, newer pushes older up
```

### 5.7 Empty State

```
┌──────────────────────────────────────┐
│                                      │
│          ┌──────────────┐            │
│          │  Illustration │            │  ← 200x200 SVG illustration
│          │  (no goals)   │            │     (friendly robot looking at empty list)
│          └──────────────┘            │
│                                      │
│    No goals yet                       │  ← text-lg font-semibold
│    Ready to plan something?          │  ← text-sm text-secondary
│                                      │
│    ┌──────────────────────────┐      │
│    │  Create your first goal  │      │  ← Primary button
│    └──────────────────────────┘      │
│                                      │
└──────────────────────────────────────┘
```

---

## 6. Layout

### 6.1 Web Dashboard

```
┌──────────────────────────────────────────────────────────────────┐
│ ┌──────────┐ ┌──────────────────────────────────────────────────┐│
│ │          │ │  Top Navigation                                  ││
│ │  Sidebar │ │  ┌──────┐ ┌──────┐ ┌──────┐ ┌─────┐ ┌────────┐ ││
│ │           │ │  │Home  │ │Goals │ │Tasks │ │ ... │ │ Avatar │ ││
│ │  🎯 Home │ │  └──────┘ └──────┘ └──────┘ └─────┘ └────────┘ ││
│ │           │ ├──────────────────────────────────────────────────┤│
│ │  📋 Goals│ │                                                  ││
│ │           │ │            Main Content Area                     ││
│ │  ✅ Tasks │ │                                                  ││
│ │           │ │  ┌──────┐ ┌──────┐ ┌──────┐                    ││
│ │  👥 Groups│ │  │Card 1│ │Card 2│ │Card 3│                    ││
│ │           │ │  └──────┘ └──────┘ └──────┘                    ││
│ │  🔔 Nudge │ │                                                  ││
│ │  History  │ │                                                  ││
│ │           │ └──────────────────────────────────────────────────┘│
│ │  ⚙️       │                                                    │
│ │  Settings │                                                    │
│ └──────────┘                                                      │
└──────────────────────────────────────────────────────────────────┘

Sidebar: w-64 (collapsible to w-16 on mobile)
Content: flex-1, overflow-y-auto
Max content width: 1200px, centered
```

### 6.2 Mobile Layout (iOS/Android)

```
┌──────────────────────────────────────┐
│  Status Bar                          │
├──────────────────────────────────────┤
│  Header: "My Goals"            +     │  ← Title + create button
├──────────────────────────────────────┤
│                                      │
│  ┌────────────────────────────────┐  │
│  │ Goal Card 1                    │  │
│  │ Plan Cancun Trip       🔥 65% │  │
│  │ Due Jun 10     3 tasks left   │  │
│  │ Alex · Jordan · +2            │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │ Goal Card 2                    │  │
│  │ Q2 Launch            🏃 30%    │  │
│  │ Due Jul 15    8 tasks left    │  │
│  │ Marcus · Priya · +3           │  │
│  └────────────────────────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │ Goal Card 3                    │  │
│  │ Workout Challenge    📋 0%     │  │
│  │ Due Aug 1     5 tasks left    │  │
│  │ Jordan                         │  │
│  └────────────────────────────────┘  │
│                                      │
├──────────────────────────────────────┤
│  Home    Goals    Tasks    Profile   │  ← Bottom tab bar
└──────────────────────────────────────┘

Cards: full-width, scroll vertically
Tab bar: 48px height, SF Symbols (iOS) / Material icons (Android)
FAB: 56px, bottom-right, for quick goal creation
```

---

## 7. Animations

| Element | Animation | Duration | Easing |
|---------|-----------|----------|--------|
| Card hover | translateY(-2px) + shadow increase | 200ms | ease-out |
| Card tap | scale(0.98) | 100ms | ease-in-out |
| Progress bar | width change | 500ms | ease-out |
| Goal completion | Confetti (canvas-based) | 2s | — |
| Toast enter | slideUp + fadeIn | 300ms | ease-out |
| Toast exit | slideDown + fadeOut | 200ms | ease-in |
| Page transition | fadeIn | 200ms | ease-out |
| Modal overlay | fadeIn | 150ms | ease-out |
| Modal content | scale(0.95→1) + fadeIn | 200ms | ease-out |
| Skeleton loading | shimmer (gradient sweep) | 1.5s | linear, infinite |
| Nudge notification | slideIn from top | 300ms | ease-out |

---

## 8. Dark Mode

### Activation
- Follow `prefers-color-scheme` by default
- Manual toggle in settings (persisted to localStorage / UserDefaults)
- No flash on page load (inline script in `<head>`)

### Strategy
- All component colors use CSS custom properties (tokens)
- `dark` class on `<html>` swaps token values
- Images/illustrations: use dark-mode variants or CSS filters

### Color Adjustments
- Primary purple: `#6C5CE7` → `#A29BFE` (lighter for dark bg contrast)
- Shadows on dark bg: use lighter overlays (`rgba(255,255,255,0.05)`) instead of dark
- Borders: lighter (`#3D3D54`) to create depth
- Cards: slightly lighter than background (`#1A1A2E` on `#0A0A1A`)

---

## 9. Tailwind Config

```typescript
// tailwind.config.ts
export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6C5CE7",
          light: "#A29BFE",
          dark: "#5A4BD1",
        },
        secondary: {
          DEFAULT: "#00B894",
          light: "#55EFC4",
          dark: "#00A381",
        },
        accent: {
          DEFAULT: "#FDCB6E",
          dark: "#F9CA24",
        },
        danger: {
          DEFAULT: "#E17055",
          light: "#FC5C65",
          dark: "#C0392B",
        },
        info: {
          DEFAULT: "#74B9FF",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          secondary: "#F8F9FA",
          tertiary: "#F1F3F5",
          "dark": "#0A0A1A",
          "dark-secondary": "#1A1A2E",
          "dark-tertiary": "#2D2D44",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
      },
      animation: {
        "skeleton": "skeleton 1.5s ease-in-out infinite",
        "fade-in": "fadeIn 200ms ease-out",
        "slide-up": "slideUp 300ms ease-out",
        "confetti": "confetti 2s ease-out forwards",
      },
    },
  },
};
```

---

## 10. Platform-Specific Implementation

| Element | Web (Tailwind) | Android (Material 3) | iOS (SwiftUI) |
|---------|---------------|----------------------|---------------|
| Primary color | `bg-primary text-white` | `MaterialTheme.colorScheme.primary` | `Color.accentColor` |
| Typography | `font-sans text-base` | `MaterialTheme.typography.bodyLarge` | `.font(.body)` |
| Card | `rounded-xl bg-white p-6 shadow-sm` | `Card(modifier = Modifier)` | `List { Section }` or `VStack` |
| Progress | Custom component | `LinearProgressIndicator` | `ProgressView` |
| Button | `<Button variant="primary">` | `Button(modifier = Modifier)` | `Button(action:)` |
| Navigation | Next.js App Router | `NavigationBar` (bottom) | `TabView` |
| Dark mode | `class` strategy on `<html>` | `isSystemInDarkTheme()` | `preferredColorScheme(.dark)` |
| Icons | Lucide React | Material Icons | SF Symbols |
| Animations | Tailwind animate + Framer Motion | `animateContentSize()` | `.animation(.spring())` |

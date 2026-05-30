# Contributing to GroupGoalAI

We love contributions! Here's how to get started.

## Getting Started

1. Fork the repo and clone your fork
2. Run `docker compose up -d --build` to start all services
3. Make your changes
4. Run tests: `cd backend && npx vitest run`
5. Submit a PR

## Development Setup

See [README.md](README.md#quick-start) for full setup instructions.

## Code Style

- TypeScript strict mode — no `any` unless absolutely necessary
- No comments in code (self-documenting names preferred)
- Follow existing patterns for routes, services, and middleware
- ESLint + Prettier configs are in the repo

## Testing

- All PRs must include tests for new functionality
- Run full test suite: `cd backend && npx vitest run`
- Test files live alongside the code they test in `backend/tests/`

## Pull Request Guidelines

- One feature/fix per PR
- Keep PRs small and focused
- Update docs if changing public APIs
- Ensure all tests pass before requesting review

## Code of Conduct

Be respectful and constructive. We're all here to learn and build something great together.

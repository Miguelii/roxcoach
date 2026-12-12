# RoxCoach

A training app for endurance and strength athletes. Originally built to prepare for my first Ironman, it combines workout tracking, performance analytics, race management and an AI coach.

## Architecture

A pnpm monorepo with a Next.js web application,
a type-safe BFF, and a dedicated sync engine.

![RoxCoach Architecture](tech-specs/assets/architecture.svg)

| Directory          | Description                                       |
| ------------------ | ------------------------------------------------- |
| `apps/web`         | Next.js application                               |
| `apps/sync-engine` | Sync API and background workers                   |
| `packages/bff`     | Backend for frontend and business logic           |
| `packages/env`     | Environment configuration                         |
| `db`               | Database migrations and tests                     |
| `tech-specs`       | Technical specifications and implementation plans |
| `tools`            | Development tooling                               |

## Docs

The project follows a spec-driven development workflow with AI coding agents.

- [Architecture](tech-specs/core/architecture.md)
- [Technical specifications and implementation plans](tech-specs/)
- [Database](db/README.md)
- [Project guidelines](CLAUDE.md)

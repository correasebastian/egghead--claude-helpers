# Claude Helpers Diagrams

Diagram Driven Development (DDD) documentation for the Claude Helpers project.

**Last Updated:** 2026-01-03

## Directory Structure

```
ai/diagrams/
├── README.md           # This index
├── features/           # Feature-specific user flows
├── architecture/       # System-level diagrams
├── journeys/           # User journey sequences
├── tests/              # Test coverage diagrams
└── refactoring/        # Before/After improvements
```

## Architecture

- [System Overview](architecture/arch-system-overview.md) - How CLI and web dashboard share core services to browse Claude Code sessions

## Features

- [Web Dashboard](features/feature-web-dashboard.md) - Visual interface for browsing and exploring session history
- [Search System](features/feature-search-system.md) - Text and semantic search across conversation history

## Journeys

*No journey diagrams yet.*

## Tests

*No test coverage diagrams yet.*

## Refactoring

*No refactoring diagrams yet.*

---

## DDD Principles

Every diagram in this directory follows Diagram Driven Development:

1. **Front-Stage + Back-Stage** - Shows both user experience and technical implementation
2. **Impact Annotations** - Every component explains its user value
3. **Error Paths** - Shows what happens when things fail and how users recover
4. **User-Centric** - Starts and ends with user actions

See the [DDD Principles](~/.claude/skills/diagram/references/DDD_PRINCIPLES.md) for full methodology.

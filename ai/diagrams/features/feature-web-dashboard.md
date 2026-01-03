# Web Dashboard Session Browser

**Type:** Feature Diagram
**Last Updated:** 2026-01-03
**Related Files:**
- `src/ui/server.ts`
- `src/ui/app.tsx`
- `docs/WEB-DASHBOARD.md`

## Purpose

Provides developers with a visual interface to browse, filter, and explore their Claude Code conversation history, making it easier to find past solutions and resume context.

## Diagram

```mermaid
graph TD
    subgraph "Front-Stage (User Experience)"
        User[Developer Opens Dashboard] --> Home[Sessions List ⚡ Instant load]
        Home --> Filter[Filter by Project/Date ✅ Narrow results]
        Filter --> Select[Click Session]
        Select --> Detail[Conversation View 📊 Full history]
        Detail --> InSearch[In-Session Search ⚡ Find within chat]
        InSearch --> Navigate[Navigate Matches ↑↓]
    end

    subgraph "Back-Stage (Implementation)"
        Home --> API1[GET /api/sessions 💾 Loads from disk]
        API1 --> Sessions[Session Loader ⚡ Parses JSONL]
        Sessions --> JSONL[(~/.claude/projects/*.jsonl)]

        Filter --> API2[GET /api/sessions?project=X 🎯 Filtered query]
        API2 --> Sessions

        Select --> API3[GET /api/sessions/:id/messages 💾 Full conversation]
        API3 --> Messages[Message Parser ✅ Structures data]
        Messages --> JSONL

        InSearch --> ClientSearch[Client-side Filter ⚡ No network delay]
    end

    JSONL --> Results[Formatted Sessions]
    Results --> Home
    Messages --> Detail

    API1 -->|No Sessions| Empty[Show "No sessions found" 🔄 Suggest adjusting filters]
    API3 -->|Invalid ID| NotFound[Show 404 🔄 Return to list]
```

## Key Insights

- **Instant Browsing**: Sessions load immediately from local JSONL files
- **Project Context**: Filter by project to focus on relevant conversations
- **Deep Search**: In-session search with match navigation finds specific exchanges
- **No Data Loss**: Reads Claude Code's native format - no import needed

## Change History

- **2026-01-03:** Initial creation

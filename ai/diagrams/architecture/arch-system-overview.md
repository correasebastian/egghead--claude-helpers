# Claude Helpers System Architecture

**Type:** Architecture Diagram
**Last Updated:** 2026-01-03
**Related Files:**
- `src/ui/server.ts`
- `src/ui/app.tsx`
- `src/sessions.ts`
- `src/search.ts`
- `src/agents.ts`
- `index.ts`

## Purpose

Enables developers to efficiently browse, search, and resume their Claude Code conversation history through both CLI and web interfaces, saving time and preventing context loss.

## Diagram

```mermaid
graph TB
    subgraph "Front-Stage (User Experience)"
        CLI[CLI Interface]
        Web[Web Dashboard]
        User[Developer] --> CLI
        User --> Web
    end

    subgraph "Back-Stage (Implementation)"
        subgraph "Web Server"
            Hono[Hono Server 🛡️ API routing]
            Transpiler[Bun Transpiler ⚡ On-the-fly TSX]
        end

        subgraph "Core Services"
            Sessions[Session Loader 💾 Parses JSONL files]
            Search[Search Engine 🎯 Text + semantic search]
            Agents[Agent Definitions 📊 Predefined workflows]
        end

        subgraph "Data Layer"
            JSONL[(~/.claude/projects/*.jsonl 💾 Session history)]
            Semtools[Semtools 🎯 Optional AI embeddings]
        end
    end

    CLI --> Sessions
    CLI --> Search
    CLI --> Agents

    Web --> Hono
    Hono --> Transpiler
    Hono --> Sessions
    Hono --> Search
    Hono --> Agents

    Sessions --> JSONL
    Search --> JSONL
    Search -.->|Optional| Semtools

    Sessions --> Results[Session List ✅]
    Search --> SearchResults[Search Results ⚡ Ranked matches]
    Agents --> AgentList[Agent Commands 🎯]

    Results --> CLI
    Results --> Web
    SearchResults --> CLI
    SearchResults --> Web
    AgentList --> CLI
    AgentList --> Web

    alt Session Not Found
        Sessions -->|Error| NotFound[Show "No sessions" 🔄 User can adjust filters]
    end

    alt Search Fails
        Search -->|Error| Fallback[Fallback to text search 🔄 Always works]
    end
```

## Key Insights

- **Dual Interface**: Both CLI and web dashboard access the same data, letting users choose their preferred workflow
- **Zero Config**: Reads directly from Claude Code's JSONL files - no import or setup needed
- **Graceful Degradation**: Semantic search falls back to text search if semtools unavailable
- **Fast Response**: On-the-fly transpilation and efficient file parsing for instant results

## Change History

- **2026-01-03:** Initial creation

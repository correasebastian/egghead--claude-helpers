# Session Search System

**Type:** Feature Diagram
**Last Updated:** 2026-01-03
**Related Files:**
- `src/search.ts`
- `src/ui/server.ts`
- `src/ui/app.tsx`

## Purpose

Enables developers to quickly find past conversations by keyword or meaning, surfacing relevant solutions and context from their Claude Code history.

## Diagram

```mermaid
graph TD
    subgraph "Front-Stage (User Experience)"
        User[Developer Enters Query] --> SearchUI[Search Page ⚡ Real-time input]
        SearchUI --> Filters[Apply Filters ✅ Project/Date/Type]
        Filters --> Results[Search Results 📊 Ranked by relevance]
        Results --> Click[Click Result]
        Click --> Session[View Full Conversation]
    end

    subgraph "Back-Stage (Implementation)"
        SearchUI --> API[GET /api/search?q=... 🎯 Query processing]

        API --> Router{Search Type?}

        Router -->|Text Search| TextEngine[Text Search Engine ⚡ Always available]
        Router -->|Semantic| SemanticCheck{Semtools Available?}

        SemanticCheck -->|Yes| Semantic[Semantic Search 🎯 AI embeddings]
        SemanticCheck -->|No| TextEngine

        TextEngine --> Tokenize[Tokenize Query ✅ Remove stop words]
        Tokenize --> Score[Score Algorithm 📊]
        Score --> Scoring[
            Exact phrase: +10
            Word boundary: +2
            Substring: +1
            Position bonus
        ]

        Semantic --> Embeddings[Generate Embeddings 🎯]
        Embeddings --> Similarity[Vector Similarity 📊]

        Scoring --> Rank[Rank Results ⚡ Best matches first]
        Similarity --> Rank
        Rank --> Highlight[Highlight Matches ✅ Visual feedback]
    end

    Highlight --> Results

    TextEngine -->|No Matches| NoResults[Show "No results" 🔄 Suggest broader query]
    Semantic -->|API Error| TextEngine

    API --> Method[Response includes method: "text" | "semantic"]
    Method --> Badge[Method Badge 📊 User knows search type]
```

## Key Insights

- **Dual Search Modes**: Text search always works; semantic search adds AI-powered relevance
- **Graceful Fallback**: If semantic search fails, automatically uses text search
- **Smart Scoring**: Exact phrases ranked higher than partial matches
- **Transparent**: Method badge shows users which search type was used

## Change History

- **2026-01-03:** Initial creation

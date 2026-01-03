# Web Dashboard Documentation

The Claude Helpers Web Dashboard is a React-based single-page application that provides a visual interface for browsing and searching Claude Code sessions.

## Quick Start

```bash
# Start the dashboard
bun run ui

# Open in browser
open http://localhost:3000
```

## Architecture

```
src/ui/
├── server.ts    # Hono web server + API routes
└── app.tsx      # React SPA (transpiled on-the-fly)
```

### How It Works

1. **Server (`server.ts`)**: A Hono-based web server that:
   - Serves API endpoints under `/api/*`
   - Transpiles `app.tsx` on-the-fly using Bun's transpiler
   - Serves the SPA for all non-API routes

2. **Frontend (`app.tsx`)**: A React 18 SPA that:
   - Loads React/ReactDOM from esm.sh CDN
   - Uses Tailwind CSS from CDN for styling
   - Implements client-side routing

### Transpilation Flow

```
app.tsx → Bun.Transpiler (TSX→JS) → CDN imports injected → Browser
```

The server handles JSX transform quirks by replacing Bun's mangled identifiers:
- `jsxDEV_*` → `jsxDEV`
- `jsxsDEV_*` → `jsxsDEV`
- `Fragment_*` → `_Fragment`

## API Endpoints

### Sessions

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/sessions` | GET | List sessions |
| `/api/sessions/:id` | GET | Get session by ID |
| `/api/sessions/:id/messages` | GET | Get session messages |

**Query Parameters for `/api/sessions`:**
- `limit` - Max sessions to return (default: 100)
- `days` - Filter by days ago
- `project` - Filter by project name

### Search

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/search` | GET | Search across sessions |

**Query Parameters:**
- `q` (required) - Search query
- `days` - Time range (default: 30)
- `topK` - Max results (default: 20)
- `project` - Filter by project
- `searchType` - `user`, `assistant`, or `both` (default: `both`)

**Response:**
```json
{
  "results": [...],
  "method": "text" | "semantic",
  "query": "search terms"
}
```

### Stats & Agents

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/stats` | GET | Dashboard statistics |
| `/api/agents` | GET | List available agents |
| `/api/health` | GET | Health check |

## UI Pages

### Sessions Page (`/`)
- List all Claude Code sessions
- Filter by project
- Sort by recent, project, or message count
- Click to view session details

### Session Detail Page
- View full conversation history
- **In-session search** with highlighting
- Navigate between matches (↑/↓ buttons)
- Message bubbles with timestamps

### Search Page (`/search`)
- Full-text search across all sessions
- **Filters:**
  - Project dropdown
  - Date range (7d, 30d, 90d, year, all)
  - Message type (user, assistant, both)
- **Method badge** shows "Text" or "Semantic"
- Highlighted matched terms in results
- Click results to view session

### Stats Page (`/stats`)
- Total sessions and messages
- Average messages per session
- Top projects bar chart
- 30-day activity chart

### Agents Page (`/agents`)
- List predefined agents
- Copy command button
- Shows tools for each agent

### Timeline Page (`/timeline`)
- Chronological session view
- Grouped by date
- Color-coded by project

## Search System

### Text Search (Default)
Works without external dependencies:
- Tokenizes query into keywords
- Filters stop words
- Scores by:
  - Exact phrase match (+10)
  - Word boundary matches (+2 each)
  - Partial substring matches (+1)
  - Position bonus (early matches score higher)
- Returns deduplicated results sorted by score

### Semantic Search (Optional)
Requires `@llamaindex/semtools`:
```bash
bun add --global @llamaindex/semtools
```

- Uses AI embeddings for semantic similarity
- Only available when searching "User Only" messages
- Falls back to text search on failure

### Search Response Format

```typescript
interface SearchResponse {
  results: SearchResult[];
  method: "semantic" | "text";
  query: string;
}

interface SearchResult {
  session: Session;
  matchedContent: string;
  score: number;
  query?: string;
  messageType?: "user" | "assistant";
}
```

## Data Sources

Sessions are loaded from:
```
~/.claude/projects/**/*.jsonl
```

Each JSONL file contains conversation entries:
```json
{"type": "user", "message": {"content": "..."}, "timestamp": "..."}
{"type": "assistant", "message": {"content": "..."}, "timestamp": "..."}
```

## Styling

- **Dark theme** with custom Tailwind colors:
  - `dark-bg`: #0d1117
  - `dark-surface`: #161b22
  - `dark-border`: #30363d
  - `dark-text`: #c9d1d9
  - `dark-muted`: #8b949e
  - `dark-accent`: #58a6ff
  - `dark-success`: #3fb950

- Custom scrollbar styling
- Monospace font for code blocks

## Development

### Adding New API Routes

```typescript
// In server.ts
app.get("/api/new-endpoint", async (c) => {
  // Your logic
  return c.json({ data: "..." });
});
```

### Adding New Pages

1. Add route type in `app.tsx`:
```typescript
type Route = "sessions" | "search" | "newpage" | ...;
```

2. Add sidebar item:
```typescript
const items = [
  // ...
  { id: "newpage", label: "New Page", icon: "..." },
];
```

3. Add page component and render:
```typescript
{route === "newpage" && <NewPage />}
```

### Debugging

Check browser console for errors. Common issues:
- Fragment errors: Check server.ts transpiler replacements
- Import errors: Verify esm.sh CDN URLs
- API errors: Check server logs

## File Structure

```
src/
├── ui/
│   ├── server.ts      # Web server and API
│   └── app.tsx        # React frontend
├── search.ts          # Search logic (text + semantic)
├── sessions.ts        # Session loading/parsing
├── agents.ts          # Agent definitions
├── types.ts           # TypeScript interfaces
└── ui.ts              # Terminal UI helpers

docs/
└── WEB-DASHBOARD.md   # This file
```

# Claude Helpers Web Dashboard

> Ralph autonomous task to build a modern web dashboard for managing Claude Code sessions.

## Objective

Create a full-featured web dashboard for the Claude Helpers CLI tool. The dashboard should provide a visual interface for browsing sessions, searching conversations, viewing statistics, managing agents, and displaying a session timeline. The web server runs standalone via `bun run ui` and serves a React-based SPA that communicates with the existing session management logic.

## Success Criteria

All must pass for Ralph to stop:

- [ ] TypeScript compiles without errors (`bun run check`)
- [ ] Web server starts without errors (`bun run ui`)
- [ ] **Browser Validation**: Dashboard renders at http://localhost:3000 with NO console errors
- [ ] **Browser Validation**: Sessions page lists sessions with sorting/filtering
- [ ] **Browser Validation**: Session detail page shows full conversation transcript
- [ ] **Browser Validation**: Stats page shows usage analytics with charts
- [ ] **Browser Validation**: Agents page lists all available agents
- [ ] **Browser Validation**: Timeline page shows sessions grouped by date
- [ ] **Browser Validation**: Navigation between all pages works without errors

## Verification Commands

```bash
# Code verification - run after each iteration
bun run check          # TypeScript type checking
```

## UI Validation

**CRITICAL**: This is a UI task. Do NOT declare SUCCESS until all routes are validated in the browser using Chrome DevTools MCP.

```yaml
server_command: bun run ui
port: 3000
routes:
  - path: /
    expect: "Sessions"
    description: "Main sessions list page"
  - path: /session/[any-valid-id]
    expect: "Session"
    description: "Session detail with conversation"
  - path: /search
    expect: "Search"
    description: "Search page with input"
  - path: /stats
    expect: "Statistics"
    description: "Stats with total sessions and charts"
  - path: /agents
    expect: "Agents"
    description: "List of available agents"
  - path: /timeline
    expect: "Timeline"
    description: "Sessions grouped by date"
error_tolerance: 0  # No console errors allowed
```

### Browser Validation Workflow

After code passes type checking, you MUST:

1. **Start the server** in background:
   ```bash
   bun run ui &
   ```

2. **Wait for server ready**:
   ```bash
   timeout 10 bash -c 'until nc -z localhost 3000; do sleep 1; done'
   ```

3. **Validate each route using Chrome DevTools MCP**:
   ```
   mcp__chrome-devtools__navigate_page
     url: http://localhost:3000

   mcp__chrome-devtools__wait_for
     text: "Sessions"

   mcp__chrome-devtools__list_console_messages
     types: ["error"]

   mcp__chrome-devtools__take_snapshot
   ```

4. **Check for console errors** - ANY error means FAIL

5. **Repeat for ALL routes** in the UI Validation section

6. **Only declare SUCCESS** when:
   - All code verification passes
   - All routes load without errors
   - All expected content is visible
   - Zero console errors

## Constraints

### Must Follow

- Use **Bun** as runtime (no Node.js, no npm)
- Use **Hono** as web framework (lightweight, Bun-native)
- Use **React 18** for frontend (client-side rendering via CDN)
- Use **Tailwind CSS** for styling (via CDN)
- Reuse existing code from `src/sessions.ts`, `src/search.ts`, `src/agents.ts`, `src/types.ts`
- Keep the CLI functionality unchanged - dashboard is additive
- All new UI code goes in `src/ui/` directory
- Use TypeScript strict mode
- Handle Bun's TSX transpiler quirks (JSX runtime imports)

### Must NOT

- Modify existing CLI code (index.ts, src/*.ts except src/ui/)
- Add heavy frameworks (Next.js, Remix - too heavy for this use case)
- Use npm or yarn (Bun only)
- Create separate package.json for UI (extend existing)
- Skip TypeScript types
- **Declare SUCCESS without browser validation**
- **Leave console errors unfixed**

## Protected Files (DO NOT MODIFY)

- `index.ts` (main CLI entry)
- `src/sessions.ts`
- `src/search.ts`
- `src/agents.ts`
- `src/types.ts`
- `src/ui.ts`

## Architecture

```
claude-helpers/
├── index.ts              # CLI entry (PROTECTED)
├── src/
│   ├── types.ts          # Shared types (PROTECTED)
│   ├── sessions.ts       # Session loading (PROTECTED, reuse)
│   ├── search.ts         # Search logic (PROTECTED, reuse)
│   ├── agents.ts         # Agent definitions (PROTECTED, reuse)
│   ├── ui.ts             # CLI formatting (PROTECTED)
│   └── ui/               # NEW: Web UI
│       ├── server.ts     # Hono server + API routes + TSX transpilation
│       └── app.tsx       # React app (all pages in single file)
├── package.json          # Add "ui" script
└── tsconfig.json         # Existing config
```

## API Routes (Hono)

```typescript
// GET /api/health - Health check
// GET /api/sessions - List all sessions (with query params: limit, days, project)
// GET /api/sessions/:id - Get single session
// GET /api/sessions/:id/messages - Get session transcript
// GET /api/search?q=<query> - Search across sessions
// GET /api/stats - Get usage statistics
// GET /api/agents - List available agents
```

## Page Specifications

### 1. Sessions Page (/)
- List all sessions in a table/card grid
- Columns: Project, First Message (preview), Messages, Last Active
- Sort by: Recent, Project Name, Message Count
- Filter by: Project
- Click to view session detail

### 2. Session Detail (/session/:id)
- Full conversation transcript
- User messages (right-aligned, blue)
- Assistant messages (left-aligned, gray)
- Back navigation

### 3. Search Page (/search)
- Search input with results
- Results show: Session, Matched Content, Relevance Score
- Click result to jump to session detail

### 4. Stats Page (/stats)
- Total sessions count
- Total messages count
- Average messages per session
- Sessions by project (top 10)
- Sessions per day (last 30 days)

### 5. Agents Page (/agents)
- List all available agents
- Show: Name, Description, Available Tools
- Visual cards for each agent

### 6. Timeline (/timeline)
- Sessions grouped by day
- Show project color coding
- Click to view session

## UI Design Requirements

- Dark mode by default (matches terminal aesthetic)
- Color scheme:
  - Background: #0d1117 (GitHub dark)
  - Surface: #161b22
  - Border: #30363d
  - Text: #c9d1d9
  - Accent: #58a6ff (blue)
  - Success: #3fb950
  - Warning: #d29922
- Responsive design
- Clean scrollbars

## Dependencies to Add

```json
{
  "dependencies": {
    "hono": "^4.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}
```

## Scripts to Add

```json
{
  "scripts": {
    "ui": "bun run src/ui/server.ts",
    "check": "bun x tsc --noEmit"
  }
}
```

## Technical Notes

### Bun TSX Transpilation for Browser

Bun's transpiler mangles JSX function names. The server must:
1. Transpile TSX to JS using `Bun.Transpiler`
2. Remove duplicate React imports
3. Replace mangled JSX names: `.replace(/jsxDEV_[a-z0-9]+/g, "jsxDEV")`
4. Import React and jsx-runtime from esm.sh CDN

```typescript
// In server.ts
const transpiler = new Bun.Transpiler({ loader: "tsx", target: "browser" });
let jsCode = transpiler.transformSync(appCode);
jsCode = jsCode
  .replace(/import\s+.*\s+from\s+['"]react['"];?/g, "")
  .replace(/import\s+.*\s+from\s+['"]react-dom\/client['"];?/g, "")
  .replace(/jsxDEV_[a-z0-9]+/g, "jsxDEV")
  .replace(/jsxsDEV_[a-z0-9]+/g, "jsxsDEV");

const bundledCode = `
import React, { useState, useEffect, useCallback } from 'https://esm.sh/react@18.2.0';
import ReactDOM from 'https://esm.sh/react-dom@18.2.0/client';
import { jsx as jsxDEV, jsxs as jsxsDEV, Fragment as _Fragment } from 'https://esm.sh/react@18.2.0/jsx-runtime';
${jsCode}
`;
```

## Context

### Existing Data Structures (from src/types.ts)

```typescript
interface Session {
  id: string;
  project: string;
  projectPath: string;
  originalDir: string;
  filePath: string;
  firstMessage: string;
  messageCount: number;
  modifiedAt: Date;
}

interface SessionMessage {
  type: "user" | "assistant";
  content: string;
  timestamp?: string;
}

interface SearchResult {
  session: Session;
  matchedContent: string;
  score: number;
  query?: string;
}

interface Agent {
  name: string;
  description: string;
  prompt: string;
  tools: string[];
}
```

### Existing Functions to Reuse

```typescript
// From src/sessions.ts
getSessions(options): Promise<Session[]>
getSessionMessages(session: Session): Promise<SessionMessage[]>

// From src/search.ts
semanticSearch(query: string, options): Promise<SearchResult[]>

// From src/agents.ts
listAgents(): Agent[]
```

## Output Format

At the end of each iteration, output:

```
═══════════════════════════════════════════════════════════
ITERATION {N} SUMMARY
═══════════════════════════════════════════════════════════
Files Created: [list new files]
Files Modified: [list changed files]

Verification Results:
  - type-check: PASS/FAIL
  - lint: PASS/FAIL (if available)
  - build: PASS/FAIL (if available)
  - browser-check: PASS/FAIL (REQUIRED for UI tasks)

Browser Validation Details:
  - Server running: YES/NO
  - / (Sessions): PASS/FAIL - [details]
  - /stats: PASS/FAIL - [details]
  - /agents: PASS/FAIL - [details]
  - /timeline: PASS/FAIL - [details]
  - Console errors: [count]

Status: CONTINUE / SUCCESS / BLOCKED
Next Action: [what to do next]
═══════════════════════════════════════════════════════════
```

**IMPORTANT**: Status can only be SUCCESS when browser-check is PASS for ALL routes with ZERO console errors.

# Self-Learning Engine: Automated Log Analysis

> Ralph autonomous task to build a "Miner" system that analyzes Claude Code session logs by project, extracts patterns (corrections, errors, repeated questions, tool failures), and generates dated learnings files.

## Objective

Create a learning extraction system within claude-helpers that:
1. Analyzes all session logs grouped by project
2. Identifies "Correction Events" (user said no/wrong/stop), tool failures, repeated questions, and retry patterns
3. Generates structured `YYYY-MM-DD-learnings.md` files per project
4. Provides both a CLI command (`ch learn`) and a standalone script for cron scheduling

The goal is to prevent repeating mistakes by crystallizing insights from past conversations into actionable rules.

## Success Criteria

All must pass for Ralph to stop:

- [ ] TypeScript compiles without errors (`bun run check`)
- [ ] `ch learn` command exists and runs without error
- [ ] `ch learn --project <name>` filters to specific project
- [ ] `ch learn --days 7` limits analysis window
- [ ] Standalone `scripts/learn.ts` can run via `bun scripts/learn.ts`
- [ ] Learnings output to `{project-path}/learnings/YYYY-MM-DD-learnings.md`
- [ ] Learnings file contains structured sections: Corrections, Errors, Patterns, Rules
- [ ] Deduplication: same insight not repeated across days
- [ ] Integration test passes: analyze test fixture, verify output structure

## Verification Commands

```bash
# Type checking
bun run check

# Run the CLI command
bun run dev learn --days 1

# Run standalone script
bun scripts/learn.ts --days 1

# Verify output exists
ls ~/.claude/projects/*/learnings/*.md 2>/dev/null || echo "No learnings yet"
```

## Constraints

### Must Follow
- Use existing `sessions.ts` and `types.ts` patterns
- Use Bun APIs (`Bun.file`, `Bun.$`) over Node.js equivalents
- Follow existing CLI structure in `index.ts`
- Output must be human-readable Markdown
- Store learnings in the decoded `originalDir` path (real filesystem)

### Must NOT
- Add external AI/LLM dependencies (analysis must work locally via pattern matching)
- Modify existing session parsing logic
- Create new npm dependencies (use what's already installed)
- Store learnings in the encoded Claude path

## Protected Files (DO NOT MODIFY)
- `src/ui/server.ts`
- `src/ui/app.tsx`
- `docs/WEB-DASHBOARD.md`

## Architecture

```
src/
├── learn.ts              # Core learning extraction logic (NEW)
├── sessions.ts           # Existing - provides getSessions, getSessionMessages
├── types.ts              # Add Learning types
└── ...

scripts/
└── learn.ts              # Standalone cron-able script (NEW)

index.ts                   # Add 'learn' command to CLI
```

## Data Structures

```typescript
// Add to src/types.ts
interface CorrectionEvent {
  trigger: string;        // What agent did/said
  correction: string;     // What user wanted instead
  category: "style" | "architecture" | "tooling" | "logic" | "other";
  sessionId: string;
  timestamp?: string;
}

interface ToolFailure {
  toolName: string;
  errorPattern: string;
  context: string;
  sessionId: string;
}

interface PatternInsight {
  pattern: string;
  frequency: number;
  examples: string[];
  suggestedRule?: string;
}

interface LearningReport {
  project: string;
  projectPath: string;
  dateGenerated: string;
  sessionsAnalyzed: number;
  corrections: CorrectionEvent[];
  toolFailures: ToolFailure[];
  patterns: PatternInsight[];
  suggestedRules: string[];
}
```

## Pattern Detection Logic

### Correction Event Detection
Look for user messages containing:
- "no," / "No," / "NO" at start of message
- "wrong" / "incorrect" / "that's not"
- "don't" / "never" / "stop"
- "use X instead" / "should be X"
- "I said" / "I meant" / "I wanted"

Extract the previous assistant message as "trigger" and user correction as "correction".

### Tool Failure Detection
Look for assistant messages containing:
- "error" / "Error" / "ERROR"
- "failed" / "Failed"
- "couldn't" / "could not"
- Tool call results with error states

### Repeated Questions Detection
Find user messages that are semantically similar (same keywords) appearing 2+ times across sessions.

### Retry Pattern Detection
Find sequences where same/similar action was attempted 3+ times in a row.

## Output Format

```markdown
# Learning Report: {project-name}

**Generated:** YYYY-MM-DD HH:MM
**Sessions Analyzed:** N
**Period:** Last {days} days

## Corrections Received

### Style
- **Trigger:** "Used class-based component"
  **Correction:** "Use functional components with hooks"
  **Session:** abc123

### Architecture
- ...

## Tool Failures

| Tool | Error Pattern | Frequency |
|------|---------------|-----------|
| bash | "permission denied" | 3 |
| write | "file exists" | 2 |

## Repeated Questions

These questions came up multiple times - consider adding to project docs:

1. "How do I run tests?" (3 times)
2. "Where is the config?" (2 times)

## Retry Patterns

Actions that required multiple attempts:

1. **File edit loop** - 4 retries in session xyz789
   Context: Trying to fix TypeScript error

## Suggested Rules

Based on this analysis, consider adding to CLAUDE.md:

1. "Always use functional React components with hooks, not class components"
2. "Check file permissions before write operations"
3. "Run type check after file edits"

---
*Auto-generated by claude-helpers learn command*
```

## Implementation Order

1. **Iteration 1: Types and Core Logic**
   - Add types to `src/types.ts`
   - Create `src/learn.ts` with pattern detection functions
   - Export `analyzeSessions()` and `generateReport()`

2. **Iteration 2: CLI Integration**
   - Add `learn` command to `index.ts`
   - Support `--days`, `--project`, `--dry-run` flags
   - Write output to `{originalDir}/learnings/` directory

3. **Iteration 3: Standalone Script**
   - Create `scripts/learn.ts`
   - Accept same flags as CLI
   - Suitable for cron: `0 2 * * * cd /path && bun scripts/learn.ts --days 1`

4. **Iteration 4: Deduplication**
   - Read existing learnings files
   - Skip insights already captured
   - Only append truly new findings

## Context: Existing Code Patterns

The CLI uses @inquirer/prompts for interactive menus. See `index.ts` for the pattern:

```typescript
const action = await select({
  message: "What would you like to do?",
  choices: [
    { name: "Search sessions", value: "search" },
    // ...
  ],
});
```

Session data access via:
```typescript
import { getSessions, getSessionMessages } from "./src/sessions";

const sessions = await getSessions({ days: 7, project: "myproject" });
for (const session of sessions) {
  const messages = await getSessionMessages(session);
  // messages: Array<{ type: "user" | "assistant", content: string, timestamp? }>
}
```

## Example Cron Setup (for reference)

```bash
# Run nightly at 2 AM, analyze last day's sessions
0 2 * * * cd /Users/correa_s/Documents/subway/egghead/claude-helpers && bun scripts/learn.ts --days 1 >> /tmp/claude-learn.log 2>&1
```

## Notes

- The `originalDir` field in Session type contains the real filesystem path
- Output should go to `{originalDir}/learnings/` not the encoded Claude path
- Pattern matching should be case-insensitive where appropriate
- Keep the analysis local (no LLM calls) - pure regex/keyword matching

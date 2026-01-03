import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { getSessions, getSessionMessages } from "../sessions";
import { search } from "../search";
import { listAgents } from "../agents";
import type { Session, SearchResponse } from "../types";

const app = new Hono();

// API Routes
app.get("/api/health", (c) => c.json({ status: "ok" }));

app.get("/api/sessions", async (c) => {
  const limit = Number(c.req.query("limit")) || 100;
  const days = c.req.query("days") ? Number(c.req.query("days")) : undefined;
  const project = c.req.query("project") || undefined;

  const sessions = await getSessions({ limit, days, project });
  return c.json(sessions);
});

app.get("/api/sessions/:id", async (c) => {
  const id = c.req.param("id");
  const sessions = await getSessions({ limit: 1000 });
  const session = sessions.find((s) => s.id === id);

  if (!session) {
    return c.json({ error: "Session not found" }, 404);
  }

  return c.json(session);
});

app.get("/api/sessions/:id/messages", async (c) => {
  const id = c.req.param("id");
  const sessions = await getSessions({ limit: 1000 });
  const session = sessions.find((s) => s.id === id);

  if (!session) {
    return c.json({ error: "Session not found" }, 404);
  }

  const messages = await getSessionMessages(session);
  return c.json(messages);
});

app.get("/api/search", async (c) => {
  const query = c.req.query("q");
  if (!query) {
    return c.json({ error: "Query parameter 'q' is required" }, 400);
  }

  const days = c.req.query("days") ? Number(c.req.query("days")) : 30;
  const topK = c.req.query("topK") ? Number(c.req.query("topK")) : 20;
  const project = c.req.query("project") || undefined;
  const searchType = (c.req.query("searchType") as "user" | "assistant" | "both") || "both";

  try {
    const response = await search(query, { days, topK, project, searchType });
    return c.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    return c.json({ error: message }, 500);
  }
});

app.get("/api/stats", async (c) => {
  const sessions = await getSessions({ limit: 1000 });

  // Calculate stats
  const totalSessions = sessions.length;
  let totalMessages = 0;
  const projectCounts: Record<string, number> = {};
  const dailyCounts: Record<string, number> = {};

  for (const session of sessions) {
    totalMessages += session.messageCount;

    // Count by project
    const project = session.project;
    projectCounts[project] = (projectCounts[project] || 0) + 1;

    // Count by day
    const day = session.modifiedAt.toISOString().split("T")[0];
    if (day) {
      dailyCounts[day] = (dailyCounts[day] || 0) + 1;
    }
  }

  // Sort projects by count
  const projectStats = Object.entries(projectCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Sort daily counts
  const dailyStats = Object.entries(dailyCounts)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30);

  const avgMessagesPerSession =
    totalSessions > 0 ? Math.round(totalMessages / totalSessions) : 0;

  return c.json({
    totalSessions,
    totalMessages,
    avgMessagesPerSession,
    projectStats,
    dailyStats,
  });
});

app.get("/api/agents", (c) => {
  const agents = listAgents();
  return c.json(agents);
});

// Serve the SPA
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Claude Helpers Dashboard</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            dark: {
              bg: '#0d1117',
              surface: '#161b22',
              border: '#30363d',
              text: '#c9d1d9',
              muted: '#8b949e',
              accent: '#58a6ff',
              success: '#3fb950',
              warning: '#d29922',
            }
          }
        }
      }
    }
  </script>
  <style>
    body { background: #0d1117; color: #c9d1d9; }
    .scrollbar-thin::-webkit-scrollbar { width: 6px; height: 6px; }
    .scrollbar-thin::-webkit-scrollbar-track { background: #161b22; }
    .scrollbar-thin::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
    .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #484f58; }
    pre { background: #161b22 !important; }
    code { font-family: 'SF Mono', 'Fira Code', monospace; }
  </style>
</head>
<body class="dark">
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

// Serve index.html for all non-API routes
app.get("/", (c) => c.html(html));

// Serve the React app bundle
app.get("/app.js", async (c) => {
  const appCode = await Bun.file(
    import.meta.dir + "/app.tsx"
  ).text();

  // Transpile TSX to JS
  const transpiler = new Bun.Transpiler({
    loader: "tsx",
    target: "browser",
  });

  let jsCode = transpiler.transformSync(appCode);

  // Replace React imports with CDN versions
  jsCode = jsCode
    .replace(/import\s+.*\s+from\s+['"]react['"];?/g, "")
    .replace(/import\s+.*\s+from\s+['"]react-dom\/client['"];?/g, "")
    // Replace Bun's mangled JSX function names with our imports
    .replace(/jsxDEV_[a-z0-9]+/g, "jsxDEV")
    .replace(/jsxsDEV_[a-z0-9]+/g, "jsxsDEV")
    // Replace Bun's mangled Fragment with our import
    .replace(/Fragment_[a-z0-9]+/g, "_Fragment");

  // Bundle React imports - we'll use esm.sh CDN for browser
  // Also import jsx-runtime for the automatic JSX transform
  const bundledCode = `
import React, { useState, useEffect, useCallback } from 'https://esm.sh/react@18.2.0';
import ReactDOM from 'https://esm.sh/react-dom@18.2.0/client';
import { jsx as jsxDEV, jsxs as jsxsDEV, Fragment as _Fragment } from 'https://esm.sh/react@18.2.0/jsx-runtime';

${jsCode}
`;

  c.header("Content-Type", "application/javascript");
  return c.body(bundledCode);
});

// Catch-all for client-side routing
app.get("*", (c) => c.html(html));

const port = 3000;
console.log(`🚀 Dashboard running at http://localhost:${port}`);

export default {
  port,
  fetch: app.fetch,
};

import React, { useState, useEffect, useCallback, type ChangeEvent } from "react";
import ReactDOM from "react-dom/client";

// Types matching backend
interface Session {
  id: string;
  project: string;
  projectPath: string;
  originalDir: string;
  filePath: string;
  firstMessage: string;
  messageCount: number;
  modifiedAt: string;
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
  messageType?: "user" | "assistant";
}

interface Agent {
  name: string;
  description: string;
  prompt: string;
  tools: string[];
}

interface Stats {
  totalSessions: number;
  totalMessages: number;
  avgMessagesPerSession: number;
  projectStats: { name: string; count: number }[];
  dailyStats: { date: string; count: number }[];
}

// Simple router
type Route = "sessions" | "session" | "search" | "stats" | "agents" | "timeline";

function App() {
  const [route, setRoute] = useState<Route>("sessions");
  const [sessionId, setSessionId] = useState<string | null>(null);

  const navigate = useCallback((newRoute: Route, id?: string) => {
    setRoute(newRoute);
    if (id) setSessionId(id);
  }, []);

  return (
    <div className="flex h-screen">
      <Sidebar route={route} navigate={navigate} />
      <main className="flex-1 overflow-auto scrollbar-thin">
        {route === "sessions" && <SessionsPage navigate={navigate} />}
        {route === "session" && sessionId && (
          <SessionDetailPage sessionId={sessionId} navigate={navigate} />
        )}
        {route === "search" && <SearchPage navigate={navigate} />}
        {route === "stats" && <StatsPage />}
        {route === "agents" && <AgentsPage />}
        {route === "timeline" && <TimelinePage navigate={navigate} />}
      </main>
    </div>
  );
}

function Sidebar({
  route,
  navigate,
}: {
  route: Route;
  navigate: (r: Route) => void;
}) {
  const items: { id: Route; label: string; icon: string }[] = [
    { id: "sessions", label: "Sessions", icon: "📋" },
    { id: "search", label: "Search", icon: "🔍" },
    { id: "stats", label: "Stats", icon: "📊" },
    { id: "agents", label: "Agents", icon: "🤖" },
    { id: "timeline", label: "Timeline", icon: "📅" },
  ];

  return (
    <aside className="w-56 bg-dark-surface border-r border-dark-border p-4">
      <h1 className="text-xl font-bold text-dark-accent mb-6">
        Claude Helpers
      </h1>
      <nav className="space-y-1">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
              route === item.id
                ? "bg-dark-accent/20 text-dark-accent"
                : "text-dark-muted hover:bg-dark-border/50 hover:text-dark-text"
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}

function SessionsPage({
  navigate,
}: {
  navigate: (r: Route, id?: string) => void;
}) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"recent" | "project" | "messages">(
    "recent"
  );
  const [filterProject, setFilterProject] = useState("");

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((data: Session[]) => {
        setSessions(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const projects = [...new Set(sessions.map((s) => s.project))];

  const filteredSessions = sessions
    .filter((s) => !filterProject || s.project === filterProject)
    .sort((a, b) => {
      if (sortBy === "recent") {
        return (
          new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime()
        );
      }
      if (sortBy === "project") {
        return a.project.localeCompare(b.project);
      }
      return b.messageCount - a.messageCount;
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Loading sessions...</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Sessions</h2>
        <div className="flex gap-4">
          <select
            value={filterProject}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setFilterProject(e.target.value)}
            className="bg-dark-surface border border-dark-border rounded px-3 py-1.5 text-sm"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setSortBy(e.target.value as typeof sortBy)}
            className="bg-dark-surface border border-dark-border rounded px-3 py-1.5 text-sm"
          >
            <option value="recent">Recent</option>
            <option value="project">Project</option>
            <option value="messages">Messages</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {filteredSessions.map((session) => (
          <div
            key={session.id}
            onClick={() => navigate("session", session.id)}
            className="bg-dark-surface border border-dark-border rounded-lg p-4 cursor-pointer hover:border-dark-accent/50 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-dark-accent font-medium">
                    {session.project}
                  </span>
                  <span className="text-dark-muted text-sm">
                    {session.messageCount} messages
                  </span>
                </div>
                <div className="text-dark-muted text-xs font-mono mb-1 truncate" title={session.originalDir}>
                  {session.originalDir}
                </div>
                <p className="text-dark-text truncate">{session.firstMessage}</p>
              </div>
              <div className="text-dark-muted text-sm ml-4">
                {formatDate(session.modifiedAt)}
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredSessions.length === 0 && (
        <div className="text-center text-dark-muted py-12">
          No sessions found
        </div>
      )}
    </div>
  );
}

function SessionDetailPage({
  sessionId,
  navigate,
}: {
  sessionId: string;
  navigate: (r: Route) => void;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  useEffect(() => {
    Promise.all([
      fetch(`/api/sessions/${sessionId}`).then((r) => r.json()) as Promise<Session>,
      fetch(`/api/sessions/${sessionId}/messages`).then((r) => r.json()) as Promise<SessionMessage[]>,
    ])
      .then(([sessionData, messagesData]) => {
        setSession(sessionData);
        setMessages(messagesData);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [sessionId]);

  // Find matching message indices
  const matchingIndices = searchQuery.trim()
    ? messages.reduce<number[]>((acc, msg, i) => {
        if (msg.content.toLowerCase().includes(searchQuery.toLowerCase())) {
          acc.push(i);
        }
        return acc;
      }, [])
    : [];

  const matchCount = matchingIndices.length;

  // Reset current match when search changes
  useEffect(() => {
    setCurrentMatchIndex(0);
  }, [searchQuery]);

  // Scroll to current match
  useEffect(() => {
    if (matchingIndices.length > 0 && currentMatchIndex < matchingIndices.length) {
      const msgIndex = matchingIndices[currentMatchIndex];
      const element = document.getElementById(`message-${msgIndex}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [currentMatchIndex, matchingIndices]);

  const goToNextMatch = () => {
    if (matchCount > 0) {
      setCurrentMatchIndex((prev) => (prev + 1) % matchCount);
    }
  };

  const goToPrevMatch = () => {
    if (matchCount > 0) {
      setCurrentMatchIndex((prev) => (prev - 1 + matchCount) % matchCount);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Loading session...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Session not found</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <button
        onClick={() => navigate("sessions")}
        className="flex items-center gap-2 text-dark-muted hover:text-dark-text mb-4"
      >
        ← Back to Sessions
      </button>

      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">{session.project}</h2>
        <div className="text-dark-muted text-sm">
          {session.messageCount} messages • {formatDate(session.modifiedAt)}
        </div>
        <div className="text-dark-muted text-xs mt-1 font-mono">
          {session.originalDir}
        </div>
      </div>

      {/* Search bar */}
      <div className="mb-6 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            placeholder="Search in conversation..."
            className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-2 pr-20 text-sm focus:outline-none focus:border-dark-accent"
          />
          {searchQuery && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-dark-muted">
              {matchCount > 0 ? `${currentMatchIndex + 1}/${matchCount}` : "0/0"}
            </span>
          )}
        </div>
        {matchCount > 0 && (
          <div className="flex gap-1">
            <button
              onClick={goToPrevMatch}
              className="px-2 py-1.5 bg-dark-surface border border-dark-border rounded hover:border-dark-accent/50 text-sm"
            >
              ↑
            </button>
            <button
              onClick={goToNextMatch}
              className="px-2 py-1.5 bg-dark-surface border border-dark-border rounded hover:border-dark-accent/50 text-sm"
            >
              ↓
            </button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {messages.map((msg, i) => {
          const isMatch = matchingIndices.includes(i);
          const isCurrentMatch = matchingIndices[currentMatchIndex] === i;

          return (
            <div
              key={i}
              id={`message-${i}`}
              className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-lg p-4 ${
                  msg.type === "user"
                    ? "bg-dark-accent/20 border border-dark-accent/30"
                    : "bg-dark-surface border border-dark-border"
                } ${isCurrentMatch ? "ring-2 ring-yellow-500/50" : ""} ${
                  isMatch && !isCurrentMatch ? "ring-1 ring-yellow-500/30" : ""
                }`}
              >
                <div className="text-xs text-dark-muted mb-2">
                  {msg.type === "user" ? "You" : "Claude"}
                  {msg.timestamp && ` • ${formatTime(msg.timestamp)}`}
                </div>
                <div className="text-dark-text whitespace-pre-wrap break-words">
                  <MessageContent content={msg.content} searchQuery={searchQuery} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MessageContent({ content, searchQuery = "" }: { content: string; searchQuery?: string }) {
  // Simple code block detection
  const parts = content.split(/(```[\s\S]*?```)/g);

  const highlightText = (text: string): React.ReactNode => {
    if (!searchQuery.trim()) return text;

    const query = searchQuery.toLowerCase();
    const lowerText = text.toLowerCase();
    const idx = lowerText.indexOf(query);

    if (idx === -1) return text;

    // Recursively highlight all occurrences
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + searchQuery.length);
    const after = text.slice(idx + searchQuery.length);

    return (
      <>
        {before}
        <mark className="bg-yellow-500/40 text-dark-text rounded px-0.5">{match}</mark>
        {highlightText(after)}
      </>
    );
  };

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.split("\n");
          const lang = lines[0]?.replace("```", "") || "";
          const code = lines.slice(1, -1).join("\n");
          return (
            <pre
              key={i}
              className="bg-dark-bg rounded p-3 my-2 overflow-x-auto text-sm"
            >
              {lang && (
                <div className="text-dark-muted text-xs mb-2">{lang}</div>
              )}
              <code>{highlightText(code)}</code>
            </pre>
          );
        }
        return <span key={i}>{highlightText(part)}</span>;
      })}
    </>
  );
}

interface SearchResponse {
  results: SearchResult[];
  method: "semantic" | "text";
  query: string;
}

interface SearchApiResponse {
  error?: string;
  results?: SearchResult[];
  method?: "semantic" | "text";
  query?: string;
}

function highlightMatches(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;

  const queryLower = query.toLowerCase();
  const words = queryLower.split(/\s+/).filter(w => w.length > 2);

  if (words.length === 0) return text;

  // Build regex pattern for all query words
  const pattern = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (words.some(w => part.toLowerCase() === w)) {
      return <mark key={i} className="bg-yellow-500/40 text-dark-text rounded px-0.5">{part}</mark>;
    }
    return part;
  });
}

function SearchPage({
  navigate,
}: {
  navigate: (r: Route, id?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchMethod, setSearchMethod] = useState<"semantic" | "text" | null>(null);

  // Filters
  const [days, setDays] = useState<number>(30);
  const [searchType, setSearchType] = useState<"user" | "assistant" | "both">("both");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [filterProject, setFilterProject] = useState("");

  // Load sessions for project filter
  useEffect(() => {
    fetch("/api/sessions?limit=500")
      .then((r) => r.json())
      .then((data: Session[]) => setSessions(data))
      .catch(() => {});
  }, []);

  const projects = [...new Set(sessions.map((s) => s.project))].sort();

  const search = useCallback(async (q: string, d: number, st: string, proj: string) => {
    if (!q.trim()) {
      setResults([]);
      setSearchMethod(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        q,
        days: String(d),
        searchType: st,
      });
      if (proj) params.set("project", proj);

      const res = await fetch(`/api/search?${params}`);
      const data: SearchApiResponse = await res.json();

      if (data.error) {
        setError(data.error);
        setResults([]);
        setSearchMethod(null);
      } else if (data.results) {
        setResults(data.results);
        setSearchMethod(data.method || "text");
      }
    } catch {
      setError("Search failed");
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => void search(query, days, searchType, filterProject), 300);
    return () => clearTimeout(timer);
  }, [query, days, searchType, filterProject, search]);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Search</h2>
        {searchMethod && (
          <span className={`text-xs px-2 py-1 rounded ${
            searchMethod === "semantic"
              ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
              : "bg-dark-border text-dark-muted"
          }`} title={searchMethod === "semantic" ? "Using AI-powered semantic search" : "Using keyword text search"}>
            {searchMethod === "semantic" ? "Semantic" : "Text"} Search
          </span>
        )}
      </div>

      <input
        type="text"
        value={query}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        placeholder="Search across all sessions..."
        className="w-full bg-dark-surface border border-dark-border rounded-lg px-4 py-3 text-lg mb-4 focus:outline-none focus:border-dark-accent"
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <select
          value={filterProject}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setFilterProject(e.target.value)}
          className="bg-dark-surface border border-dark-border rounded px-3 py-1.5 text-sm"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          value={days}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setDays(Number(e.target.value))}
          className="bg-dark-surface border border-dark-border rounded px-3 py-1.5 text-sm"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
          <option value={9999}>All time</option>
        </select>

        <select
          value={searchType}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setSearchType(e.target.value as typeof searchType)}
          className="bg-dark-surface border border-dark-border rounded px-3 py-1.5 text-sm"
        >
          <option value="both">All Messages</option>
          <option value="user">User Only</option>
          <option value="assistant">Assistant Only</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 mb-6 text-red-400">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-dark-muted">Searching...</div>
      )}

      {!loading && results.length > 0 && (
        <div className="text-dark-muted text-sm mb-3">
          {results.length} result{results.length !== 1 ? "s" : ""} found
        </div>
      )}

      <div className="space-y-3">
        {results.map((result, i) => (
          <div
            key={i}
            onClick={() => navigate("session", result.session.id)}
            className="bg-dark-surface border border-dark-border rounded-lg p-4 cursor-pointer hover:border-dark-accent/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-dark-accent font-medium">
                  {result.session.project}
                </span>
                {result.messageType && (
                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                    result.messageType === "user"
                      ? "bg-dark-accent/20 text-dark-accent"
                      : "bg-dark-border text-dark-muted"
                  }`}>
                    {result.messageType}
                  </span>
                )}
              </div>
              <span className="text-dark-success text-sm">
                {(result.score * 100).toFixed(0)}% match
              </span>
            </div>
            <div className="text-dark-muted text-xs font-mono mb-2 truncate" title={result.session.originalDir}>
              {result.session.originalDir}
            </div>
            <p className="text-dark-text text-sm">
              {highlightMatches(result.matchedContent, query)}
            </p>
          </div>
        ))}
      </div>

      {!loading && query && results.length === 0 && !error && (
        <div className="text-center text-dark-muted py-12">
          No results found for "{query}"
        </div>
      )}
    </div>
  );
}

function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((data: Stats) => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Loading stats...</div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Failed to load stats</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6">Statistics</h2>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <StatCard label="Total Sessions" value={stats.totalSessions} />
        <StatCard label="Total Messages" value={stats.totalMessages} />
        <StatCard label="Avg Messages/Session" value={stats.avgMessagesPerSession} />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-4">Top Projects</h3>
          <div className="space-y-2">
            {stats.projectStats.map((p) => (
              <div key={p.name} className="flex items-center justify-between">
                <span className="text-dark-text truncate">{p.name}</span>
                <div className="flex items-center gap-2">
                  <div
                    className="h-2 bg-dark-accent rounded"
                    style={{
                      width: `${(p.count / (stats.projectStats[0]?.count || 1)) * 100}px`,
                    }}
                  />
                  <span className="text-dark-muted text-sm w-8">{p.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-4">Activity (Last 30 Days)</h3>
          <div className="flex items-end gap-1 h-32">
            {stats.dailyStats.map((d) => {
              const maxCount = Math.max(...stats.dailyStats.map((x) => x.count));
              const height = maxCount > 0 ? (d.count / maxCount) * 100 : 0;
              return (
                <div
                  key={d.date}
                  className="flex-1 bg-dark-accent/50 hover:bg-dark-accent transition-colors rounded-t"
                  style={{ height: `${Math.max(height, 4)}%` }}
                  title={`${d.date}: ${d.count} sessions`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-dark-surface border border-dark-border rounded-lg p-4">
      <div className="text-dark-muted text-sm mb-1">{label}</div>
      <div className="text-3xl font-bold text-dark-accent">
        {value.toLocaleString()}
      </div>
    </div>
  );
}

function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data: Agent[]) => {
        setAgents(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const copyCommand = (name: string) => {
    void navigator.clipboard.writeText(`ch agent ${name}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Loading agents...</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6">Agents</h2>

      <div className="grid grid-cols-2 gap-4">
        {agents.map((agent) => (
          <div
            key={agent.name}
            className="bg-dark-surface border border-dark-border rounded-lg p-4"
          >
            <div className="flex items-start justify-between mb-2">
              <h3 className="text-lg font-semibold text-dark-accent">
                {agent.name}
              </h3>
              <button
                onClick={() => copyCommand(agent.name)}
                className="text-dark-muted hover:text-dark-text text-sm px-2 py-1 border border-dark-border rounded"
              >
                Copy cmd
              </button>
            </div>
            <p className="text-dark-text mb-3">{agent.description}</p>
            <div className="flex flex-wrap gap-1">
              {agent.tools.map((tool) => (
                <span
                  key={tool}
                  className="text-xs bg-dark-bg px-2 py-0.5 rounded text-dark-muted"
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TimelinePage({
  navigate,
}: {
  navigate: (r: Route, id?: string) => void;
}) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/sessions?limit=200")
      .then((r) => r.json())
      .then((data: Session[]) => {
        setSessions(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-dark-muted">Loading timeline...</div>
      </div>
    );
  }

  // Group by date
  const grouped: Record<string, Session[]> = {};
  for (const session of sessions) {
    const date = new Date(session.modifiedAt).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    if (!grouped[date]) grouped[date] = [];
    grouped[date]!.push(session);
  }

  // Color per project
  const projectColors: Record<string, string> = {};
  const colors = [
    "bg-blue-500",
    "bg-green-500",
    "bg-purple-500",
    "bg-yellow-500",
    "bg-pink-500",
    "bg-cyan-500",
    "bg-orange-500",
  ];
  let colorIdx = 0;
  for (const session of sessions) {
    if (!projectColors[session.project]) {
      projectColors[session.project] = colors[colorIdx % colors.length] || colors[0]!;
      colorIdx++;
    }
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6">Timeline</h2>

      <div className="space-y-8">
        {Object.entries(grouped).map(([date, daySessions]) => (
          <div key={date}>
            <h3 className="text-lg font-semibold text-dark-muted mb-3">{date}</h3>
            <div className="border-l-2 border-dark-border pl-4 space-y-3">
              {daySessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => navigate("session", session.id)}
                  className="relative cursor-pointer group"
                >
                  <div
                    className={`absolute -left-[21px] top-2 w-3 h-3 rounded-full ${projectColors[session.project]}`}
                  />
                  <div className="bg-dark-surface border border-dark-border rounded-lg p-3 group-hover:border-dark-accent/50 transition-colors">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-dark-accent text-sm font-medium">
                        {session.project}
                      </span>
                      <span className="text-dark-muted text-xs">
                        {formatTime(session.modifiedAt)}
                      </span>
                    </div>
                    <div className="text-dark-muted text-xs font-mono mb-1 truncate" title={session.originalDir}>
                      {session.originalDir}
                    </div>
                    <p className="text-dark-text text-sm truncate">
                      {session.firstMessage}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Utility functions
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// Mount app
const root = document.getElementById("root");
if (root) {
  ReactDOM.createRoot(root).render(<App />);
}

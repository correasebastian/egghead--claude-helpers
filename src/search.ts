import { spawn } from "child_process";
import type { SearchResult, SearchResponse } from "./types";
import { extractAllUserMessages, extractAllMessages } from "./sessions";

// Common words to exclude from text search
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
  "has", "he", "in", "is", "it", "its", "of", "on", "or", "that",
  "the", "to", "was", "were", "will", "with", "this", "but", "they",
  "have", "had", "what", "when", "where", "who", "which", "why", "how",
  "all", "each", "every", "both", "few", "more", "most", "other", "some",
  "such", "no", "nor", "not", "only", "own", "same", "so", "than", "too",
  "very", "can", "just", "should", "now", "i", "you", "we", "my", "your",
  "me", "do", "does", "did", "if", "then", "else", "also", "any", "here",
]);

export interface SearchOptions {
  days?: number;
  topK?: number;
  project?: string;
  searchType?: "user" | "assistant" | "both";
}

/**
 * Text-based search through session messages.
 * Works without external dependencies.
 */
export async function textSearch(
  query: string,
  options: SearchOptions = {}
): Promise<SearchResult[]> {
  const { days = 30, topK = 20, project, searchType = "both" } = options;

  // Extract all messages
  const messages = await extractAllMessages({ days, project, searchType });

  if (messages.length === 0) {
    return [];
  }

  // Tokenize query
  const queryLower = query.toLowerCase();
  const queryTokens = queryLower
    .split(/\s+/)
    .filter(t => t.length > 1 && !STOP_WORDS.has(t));

  // Score each message
  const scored: Array<{
    session: typeof messages[0]["session"];
    content: string;
    type: "user" | "assistant";
    score: number;
  }> = [];

  for (const msg of messages) {
    const contentLower = msg.content.toLowerCase();
    let score = 0;

    // Exact phrase match (highest priority)
    if (contentLower.includes(queryLower)) {
      score += 10;
    }

    // Individual token matches
    for (const token of queryTokens) {
      const regex = new RegExp(`\\b${escapeRegex(token)}\\b`, "gi");
      const matches = contentLower.match(regex);
      if (matches) {
        score += matches.length * 2;
      } else if (contentLower.includes(token)) {
        // Partial match (substring)
        score += 1;
      }
    }

    // Position bonus: matches at start score higher
    if (queryTokens.length > 0 && queryTokens[0]) {
      const firstToken = queryTokens[0];
      const firstPos = contentLower.indexOf(firstToken);
      if (firstPos !== -1 && firstPos < 100) {
        score += Math.max(0, (100 - firstPos) / 50);
      }
    }

    if (score > 0) {
      scored.push({
        session: msg.session,
        content: msg.content,
        type: msg.type,
        score,
      });
    }
  }

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Deduplicate by session ID (keep highest scoring match per session)
  const seen = new Set<string>();
  const results: SearchResult[] = [];

  for (const item of scored) {
    if (seen.has(item.session.id)) continue;
    seen.add(item.session.id);

    // Find the best snippet around the match
    const snippet = extractSnippet(item.content, query, 200);

    results.push({
      session: item.session,
      matchedContent: snippet,
      score: Math.min(item.score / 10, 1), // Normalize to 0-1
      query,
      messageType: item.type,
    });

    if (results.length >= topK) break;
  }

  return results;
}

/**
 * Semantic search using external semtools.
 * Falls back to textSearch if semtools is not available.
 */
export async function search(
  query: string,
  options: SearchOptions = {}
): Promise<SearchResponse> {
  const { days = 30, topK = 20, project, searchType = "both" } = options;

  // Check if semtools is available
  const hasSemanticSearch = await checkSearchAvailable();

  if (hasSemanticSearch && searchType === "user") {
    // Use semantic search (only works with user messages currently)
    try {
      const results = await runSemanticSearch(query, { days, topK });
      return { results, method: "semantic", query };
    } catch {
      // Fall back to text search
      const results = await textSearch(query, options);
      return { results, method: "text", query };
    }
  }

  // Use text search
  const results = await textSearch(query, options);
  return { results, method: "text", query };
}

/**
 * Legacy semantic search function for backward compatibility.
 */
export async function semanticSearch(
  query: string,
  options: { days?: number; topK?: number } = {}
): Promise<SearchResult[]> {
  const response = await search(query, { ...options, searchType: "user" });
  return response.results;
}

async function runSemanticSearch(
  query: string,
  options: { days?: number; topK?: number }
): Promise<SearchResult[]> {
  const { days = 30, topK = 20 } = options;

  // Extract all user messages with session context
  const messages = await extractAllUserMessages({ days });

  if (messages.length === 0) {
    return [];
  }

  // Create input for search tool
  const searchInput = messages
    .map((m, i) => `[${i}] ${m.content.replace(/\n/g, " ")}`)
    .join("\n");

  // Run semantic search
  const searchOutput = await runSearchCommand(searchInput, query, topK);

  // Parse results
  const results: SearchResult[] = [];
  const lines = searchOutput.split("\n");

  for (const line of lines) {
    // Match lines like: <stdin>:123::124 (0.456)
    const match = line.match(/<stdin>:(\d+)::\d+ \(([0-9.]+)\)/);
    if (match) {
      const index = parseInt(match[1]!, 10);
      const score = parseFloat(match[2]!);
      const msg = messages[index];

      if (msg) {
        results.push({
          session: msg.session,
          matchedContent: msg.content.slice(0, 200),
          score,
          query,
          messageType: "user",
        });
      }
    }
  }

  // Deduplicate by session ID
  const seen = new Set<string>();
  return results.filter((r) => {
    if (seen.has(r.session.id)) return false;
    seen.add(r.session.id);
    return true;
  });
}

async function checkSearchAvailable(): Promise<boolean> {
  try {
    const proc = Bun.spawn(["which", "search"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    await proc.exited;
    return proc.exitCode === 0;
  } catch {
    return false;
  }
}

async function runSearchCommand(
  input: string,
  query: string,
  topK: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn("search", [query, "--top-k", String(topK), "--n-lines", "0"], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(stderr || `Search failed with code ${code}`));
      }
    });

    proc.stdin.write(input);
    proc.stdin.end();
  });
}

/**
 * Extract a snippet from content around the query match.
 */
function extractSnippet(content: string, query: string, maxLength: number): string {
  const contentLower = content.toLowerCase();
  const queryLower = query.toLowerCase();

  // Find the best position to start the snippet
  let startPos = contentLower.indexOf(queryLower);
  if (startPos === -1) {
    // Try finding first query word
    const firstWord = queryLower.split(/\s+/)[0];
    if (firstWord) {
      startPos = contentLower.indexOf(firstWord);
    }
  }

  if (startPos === -1) {
    // No match found, return from beginning
    return content.length <= maxLength
      ? content
      : content.slice(0, maxLength) + "...";
  }

  // Center the snippet around the match
  const halfLength = Math.floor(maxLength / 2);
  let snippetStart = Math.max(0, startPos - halfLength);
  let snippetEnd = Math.min(content.length, snippetStart + maxLength);

  // Adjust to not cut words
  if (snippetStart > 0) {
    const nextSpace = content.indexOf(" ", snippetStart);
    if (nextSpace !== -1 && nextSpace < snippetStart + 20) {
      snippetStart = nextSpace + 1;
    }
  }

  if (snippetEnd < content.length) {
    const prevSpace = content.lastIndexOf(" ", snippetEnd);
    if (prevSpace > snippetEnd - 20) {
      snippetEnd = prevSpace;
    }
  }

  let snippet = content.slice(snippetStart, snippetEnd);

  // Add ellipsis
  if (snippetStart > 0) snippet = "..." + snippet;
  if (snippetEnd < content.length) snippet = snippet + "...";

  return snippet;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

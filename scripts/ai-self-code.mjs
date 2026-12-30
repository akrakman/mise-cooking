#!/usr/bin/env node
/**
 * Mise Self-Coding Agent (Gemini Function-Calling Loop)
 *
 * Reads the user's change request from process.env.PROMPT, inspects and edits
 * the React/Vite app using Gemini tool calls, verifies `npm run build` passes
 * (with automatic self-healing retries on build errors), and writes a short
 * commit message to `.ai-commit-msg.txt`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const API_KEY = process.env.GEMINI_API_KEY;
let ACTIVE_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
let USE_THINKING_CONFIG = true;
const THINKING_LEVEL = process.env.GEMINI_THINKING_LEVEL || 'LOW';
const USER_PROMPT = (process.env.PROMPT || '').trim();
const MAX_TURNS = 12;
const REQUEST_TIMEOUT_MS = 90000;
const START_TIME = Date.now();

function elapsedTag() {
  return `+${Math.round((Date.now() - START_TIME) / 1000)}s`;
}

if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY environment variable.');
  process.exit(1);
}

if (!USER_PROMPT) {
  console.error('Missing PROMPT environment variable.');
  process.exit(1);
}

// Paths that are strictly off-limits for writes/deletes so the AI can never
// break the self-coding pipeline, auth, workflows, or package dependencies.
const PROTECTED_WRITE_PREFIXES = [
  '.git/',
  '.github/',
  'worker/',
  'scripts/',
  'node_modules/',
  'dist/',
  'android/',
  '.wrangler/',
];

const PROTECTED_WRITE_EXACT = new Set([
  'wrangler.toml',
  'package.json',
  'package-lock.json',
  'vite.config.js',
  '.gitignore',
  'src/components/AiCoderModal.jsx',
]);

const HIDDEN_READ_PREFIXES = [
  '.git/',
  '.github/',
  'node_modules/',
  'dist/',
  'android/',
  '.wrangler/',
];

function normalizeRel(relPath) {
  if (typeof relPath !== 'string' || !relPath.trim()) {
    throw new Error('Path must be a non-empty string.');
  }
  const resolved = path.resolve(ROOT, relPath);
  if (!resolved.startsWith(ROOT + path.sep) && resolved !== ROOT) {
    throw new Error(`Path escapes repository root: ${relPath}`);
  }
  const rel = path.relative(ROOT, resolved).replace(/\\/g, '/');
  if (rel.startsWith('.env') || rel.includes('/.env')) {
    throw new Error('Access to .env files is forbidden.');
  }
  return { abs: resolved, rel };
}

function assertWritable(rel) {
  if (PROTECTED_WRITE_EXACT.has(rel)) {
    throw new Error(`Protected file cannot be modified: ${rel}`);
  }
  for (const prefix of PROTECTED_WRITE_PREFIXES) {
    if (rel === prefix.slice(0, -1) || rel.startsWith(prefix)) {
      throw new Error(`Protected directory cannot be modified: ${rel}`);
    }
  }
}

function assertReadable(rel) {
  for (const prefix of HIDDEN_READ_PREFIXES) {
    if (rel === prefix.slice(0, -1) || rel.startsWith(prefix)) {
      throw new Error(`Directory is not readable: ${rel}`);
    }
  }
}

function listFiles(dirRel = '') {
  const startAbs = dirRel ? normalizeRel(dirRel).abs : ROOT;
  const results = [];

  function walk(absDir) {
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(absDir, entry.name);
      const rel = path.relative(ROOT, full).replace(/\\/g, '/');
      if (HIDDEN_READ_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) {
        continue;
      }
      if (entry.name.startsWith('.env')) continue;
      if (entry.isDirectory()) {
        walk(full);
      } else {
        results.push(rel);
      }
    }
  }

  walk(startAbs);
  results.sort();
  return results;
}

function readFile(relPath, startLine = 1, endLine = 400) {
  const { abs, rel } = normalizeRel(relPath);
  assertReadable(rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${rel}`);
  }
  const text = fs.readFileSync(abs, 'utf8');
  const lines = text.split('\n');
  const s = Math.max(1, Number(startLine) || 1);
  const e = Math.min(lines.length, Number(endLine) || lines.length);
  const slice = lines.slice(s - 1, e).map((l, idx) => `${s + idx}: ${l}`).join('\n');
  return {
    path: rel,
    totalLines: lines.length,
    shown: `${s}-${e}`,
    content: slice,
  };
}

function writeFile(relPath, content) {
  const { abs, rel } = normalizeRel(relPath);
  assertWritable(rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, String(content), 'utf8');
  return { ok: true, path: rel, bytes: Buffer.byteLength(String(content), 'utf8') };
}

function editFile(relPath, target, replacement) {
  const { abs, rel } = normalizeRel(relPath);
  assertWritable(rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${rel}`);
  }
  const text = fs.readFileSync(abs, 'utf8');
  if (!text.includes(target)) {
    throw new Error(`Target snippet not found in ${rel}. Re-read the file and provide an exact match.`);
  }
  const occurrences = text.split(target).length - 1;
  if (occurrences > 1) {
    throw new Error(`Target snippet matched ${occurrences} times in ${rel}. Provide more surrounding context so it matches once.`);
  }
  const next = text.replace(target, replacement);
  fs.writeFileSync(abs, next, 'utf8');
  return { ok: true, path: rel };
}

function deleteFile(relPath) {
  const { abs, rel } = normalizeRel(relPath);
  assertWritable(rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${rel}`);
  }
  fs.unlinkSync(abs);
  return { ok: true, deleted: rel };
}

function runBuild() {
  try {
    const out = execSync('npm run build', {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120000,
    });
    return { ok: true, output: out.slice(-2500) };
  } catch (err) {
    const combined = `${err.stdout || ''}\n${err.stderr || ''}`.trim();
    return { ok: false, output: combined.slice(-3500) };
  }
}

const TOOL_DECLARATIONS = [
  {
    name: 'list_files',
    description: 'List project files in the repository (optionally inside a subdirectory like "src").',
    parameters: {
      type: 'OBJECT',
      properties: {
        dir: { type: 'STRING', description: 'Optional relative subdirectory, e.g. "src"' },
      },
    },
  },
  {
    name: 'read_file',
    description: 'Read lines from a file in the repository with line numbers.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Relative file path, e.g. "src/App.jsx"' },
        start_line: { type: 'INTEGER', description: '1-based start line (default 1)' },
        end_line: { type: 'INTEGER', description: '1-based end line (default 400)' },
      },
      required: ['path'],
    },
  },
  {
    name: 'edit_file',
    description: 'Replace an exact unique snippet in an existing file. Preferred for targeted edits.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Relative file path' },
        target: { type: 'STRING', description: 'Exact existing text to replace (must match uniquely)' },
        replacement: { type: 'STRING', description: 'Replacement text' },
      },
      required: ['path', 'target', 'replacement'],
    },
  },
  {
    name: 'write_file',
    description: 'Create a new file or completely overwrite an existing editable file.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Relative file path' },
        content: { type: 'STRING', description: 'Complete file content' },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'delete_file',
    description: 'Delete an unused file you created or no longer need.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Relative file path' },
      },
      required: ['path'],
    },
  },
  {
    name: 'run_build',
    description: 'Run `npm run build` (Vite production build) to verify there are no syntax, import, or bundler errors.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
];

function dispatchTool(name, args = {}) {
  switch (name) {
    case 'list_files':
      return { files: listFiles(args.dir || '') };
    case 'read_file':
      return readFile(args.path, args.start_line, args.end_line);
    case 'edit_file':
      return editFile(args.path, args.target, args.replacement);
    case 'write_file':
      return writeFile(args.path, args.content);
    case 'delete_file':
      return deleteFile(args.path);
    case 'run_build':
      return runBuild();
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

const SYSTEM_INSTRUCTION = `You are the built-in self-coding engineer for **Mise** (a React 19 + Vite + Tailwind CSS v4 meal prep, recipe catalogue, and grocery planner PWA).

Your job is to implement the user's requested change cleanly, completely, and FAST (ideally in 2–4 turns total).

Rules:
1. BE DECISIVE AND FAST: Key project files are ALREADY preloaded in the first message. Do NOT re-read preloaded files. Only read other files if you genuinely need to edit them, and read full files (e.g. lines 1–400) in parallel in a single turn rather than tiny 40-line slices across many turns.
2. BATCH YOUR EDITS: Prefer minimal, surgical changes. Call multiple \`edit_file\` / \`write_file\` tools in the SAME turn whenever editing multiple files. For global styling changes like dark mode, use clean CSS rules in \`src/index.css\` (e.g. \`html.dark ...\`) plus minimal state/toggle UI in \`App.jsx\` / \`Navbar.jsx\` rather than rewriting every component.
3. Match Mise's existing visual aesthetic: warm cream background (#FAF7F2), deep forest green (#264638 / #2F6B4F), terracotta accent (#C85A32), soft warm borders (#E7E0D6), clean Tailwind utility classes, mobile-first layout, and lucide-react icons.
4. Only use packages already listed in \`package.json\` (React 19, lucide-react, clsx, Tailwind CSS). Do NOT import packages that are not installed. Built-in recipes live in \`public/recipes.json\`.
5. NEVER remove or break the AI Studio button (\`onOpenAiCoder\`) or \`AiCoderModal\` in \`src/App.jsx\` or \`src/components/Navbar.jsx\`.
6. Keep any user data persisted in \`localStorage\` cleanly backwards-compatible so existing users don't lose saved plans or recipes.
7. Only call \`run_build\` AFTER you have made your code edits. Confirm it succeeds with \`ok: true\`. If it fails, fix the error and re-run \`run_build\`.
8. When finished and the build passes, respond with a concise plain-text summary (first line: short <=65-char commit subject describing the change, no markdown prefix).`;

const TRIED_MODELS = new Set();

async function pickBackupModel(currentModel) {
  TRIED_MODELS.add(currentModel);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(API_KEY)}`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const candidates = (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => /^gemini-/i.test(name) && !/(embedding|image|tts|audio|live|vision|exp-image)/i.test(name))
      .filter((name) => !TRIED_MODELS.has(name));

    // Prefer modern flash/pro models (3.x first, then 2.5 flash/lite)
    const preferred =
      candidates.find((n) => /^gemini-3.*flash(?!.*lite)/i.test(n)) ||
      candidates.find((n) => /^gemini-3.*pro/i.test(n)) ||
      candidates.find((n) => /^gemini-2\.5-flash$/i.test(n)) ||
      candidates.find((n) => /^gemini-3/i.test(n)) ||
      candidates.find((n) => /flash/i.test(n)) ||
      candidates[0];

    return preferred || null;
  } catch {
    return null;
  }
}

async function callGemini(contents, allowModelFallback = true, attempt = 1) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    ACTIVE_MODEL
  )}:generateContent?key=${encodeURIComponent(API_KEY)}`;

  const generationConfig = { temperature: 0.2 };
  if (USE_THINKING_CONFIG && /^gemini-3/i.test(ACTIVE_MODEL)) {
    generationConfig.thinkingConfig = { thinkingLevel: THINKING_LEVEL };
  }

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        generationConfig,
      }),
    });
  } catch (err) {
    if (attempt < 4) {
      const waitMs = attempt * 4000;
      console.log(
        `[ai-self-code] [${elapsedTag()}] Request timed out / network error (${err.message}); retrying in ${waitMs / 1000}s (attempt ${attempt + 1}/4)...`
      );
      await new Promise((r) => setTimeout(r, waitMs));
      return callGemini(contents, allowModelFallback, attempt + 1);
    }
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || '';
    // Retry transient rate limits or 5xx high-demand spikes
    if (res.status === 429 || res.status >= 500) {
      if (attempt < 4) {
        const waitMs = [5000, 10000, 20000][attempt - 1] || 15000;
        console.log(
          `[ai-self-code] [${elapsedTag()}] Gemini API ${res.status} (${ACTIVE_MODEL}); retrying in ${waitMs / 1000}s (attempt ${attempt + 1}/4)...`
        );
        await new Promise((r) => setTimeout(r, waitMs));
        return callGemini(contents, allowModelFallback, attempt + 1);
      }
      if (allowModelFallback) {
        const backup = await pickBackupModel(ACTIVE_MODEL);
        if (backup) {
          console.log(
            `[ai-self-code] [${elapsedTag()}] ${ACTIVE_MODEL} still overloaded (${res.status}); falling back to ${backup}...`
          );
          ACTIVE_MODEL = backup;
          USE_THINKING_CONFIG = true;
          return callGemini(contents, false, 1);
        }
      }
    }
    // If thinkingConfig is rejected by a model variant, disable it and retry once
    if (res.status === 400 && USE_THINKING_CONFIG && /thinking/i.test(msg)) {
      console.log(`[ai-self-code] [${elapsedTag()}] Disabling thinkingConfig for ${ACTIVE_MODEL} and retrying...`);
      USE_THINKING_CONFIG = false;
      return callGemini(contents, allowModelFallback, attempt);
    }
    // If Google deprecates the configured model and recommends a replacement in the 404 message, switch automatically
    if (res.status === 404 && allowModelFallback) {
      const suggested = msg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i)?.[1] || (await pickBackupModel(ACTIVE_MODEL));
      if (suggested && suggested !== ACTIVE_MODEL) {
        console.log(`[ai-self-code] [${elapsedTag()}] Model ${ACTIVE_MODEL} unavailable; switching to ${suggested}`);
        ACTIVE_MODEL = suggested;
        USE_THINKING_CONFIG = true;
        return callGemini(contents, false, 1);
      }
    }
    throw new Error(`Gemini API ${res.status}: ${JSON.stringify(data).slice(0, 800)}`);
  }
  return data;
}

function preloadCoreContext() {
  const corePaths = [
    'package.json',
    'index.html',
    'src/index.css',
    'src/App.jsx',
    'src/components/Navbar.jsx',
    'src/components/MobileBottomNav.jsx',
  ];
  const chunks = [];
  for (const p of corePaths) {
    try {
      const f = readFile(p, 1, 250);
      chunks.push(`=== ${p} (${f.totalLines} lines) ===\n${f.content}`);
    } catch {
      // Ignore if missing
    }
  }
  return chunks.join('\n\n');
}

async function main() {
  console.log(`[ai-self-code] Model: ${ACTIVE_MODEL} (thinkingLevel=${THINKING_LEVEL})`);
  console.log(`[ai-self-code] Request: ${USER_PROMPT}`);

  const initialFiles = listFiles();
  const coreContext = preloadCoreContext();
  const contents = [
    {
      role: 'user',
      parts: [
        {
          text: `Repository files:\n${initialFiles.join('\n')}\n\nPreloaded core files (DO NOT re-read these — you already have their exact contents):\n\n${coreContext}\n\nUser request:\n${USER_PROMPT}\n\nImplement this cleanly in as few turns as possible (ideally edit in Turn 1 or Turn 2, then run_build).`,
        },
      ],
    },
  ];

  let finalText = '';
  let buildVerified = false;
  let buildRetries = 0;
  let hasEditedAnyFile = false;

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    console.log(`[ai-self-code] [${elapsedTag()}] Turn ${turn}/${MAX_TURNS}...`);
    const data = await callGemini(contents);
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    if (parts.length === 0) {
      throw new Error(`Empty response from Gemini: ${JSON.stringify(data).slice(0, 500)}`);
    }

    contents.push({ role: 'model', parts });

    const functionCalls = parts.filter((p) => p.functionCall);
    const textParts = parts.filter((p) => p.text).map((p) => p.text).join('\n').trim();
    if (textParts) {
      console.log(`[ai-self-code] [${elapsedTag()}] Assistant: ${textParts.slice(0, 300)}`);
      finalText = textParts;
    }

    if (functionCalls.length === 0) {
      // Model thinks it is done — enforce a final build verification
      if (!buildVerified) {
        const check = runBuild();
        if (check.ok) {
          buildVerified = true;
          break;
        }
        buildRetries++;
        if (buildRetries > 3) {
          throw new Error(`Build still failing after retries:\n${check.output}`);
        }
        console.log(`[ai-self-code] [${elapsedTag()}] Final build failed (retry ${buildRetries}/3), feeding error back...`);
        contents.push({
          role: 'user',
          parts: [
            {
              text: `\`npm run build\` failed with:\n\n${check.output}\n\nPlease fix these errors and run \`run_build\` again.`,
            },
          ],
        });
        continue;
      }
      break;
    }

    const responseParts = [];
    for (const part of functionCalls) {
      const { name, args } = part.functionCall;
      console.log(`[ai-self-code] [${elapsedTag()}] Tool: ${name}(${JSON.stringify(args || {}).slice(0, 140)})`);
      try {
        const result = dispatchTool(name, args);
        if (name === 'write_file' || name === 'edit_file' || name === 'delete_file') {
          buildVerified = false;
          hasEditedAnyFile = true;
        }
        if (name === 'run_build') {
          buildVerified = Boolean(result.ok);
          console.log(`[ai-self-code] [${elapsedTag()}] Build ok=${result.ok}`);
        }
        responseParts.push({
          functionResponse: { name, response: { result } },
        });
      } catch (err) {
        console.log(`[ai-self-code] [${elapsedTag()}] Tool error (${name}): ${err.message}`);
        responseParts.push({
          functionResponse: { name, response: { error: err.message } },
        });
      }
    }

    // Nudge the model if it has spent 3+ turns only reading without making any edits yet
    if (!hasEditedAnyFile && turn >= 3 && responseParts.length > 0) {
      const lastResp = responseParts[responseParts.length - 1].functionResponse.response;
      lastResp._reminder = `You are on turn ${turn}/${MAX_TURNS} and have not edited any files yet. Stop browsing and make your edits now using edit_file / write_file in this next turn, then call run_build.`;
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  // Final hard build check
  const finalBuild = runBuild();
  if (!finalBuild.ok) {
    console.error('[ai-self-code] Final build failed:\n' + finalBuild.output);
    process.exit(1);
  }

  // Derive clean commit subject
  const firstLine = (finalText.split('\n').find((l) => l.trim().length > 0) || USER_PROMPT)
    .replace(/^[-*#`>\s]+/, '')
    .replace(/[`*]/g, '')
    .trim()
    .slice(0, 72);

  const commitMsg = `[ai-coder] ${firstLine || 'Apply requested app update'}`;
  fs.writeFileSync(path.join(ROOT, '.ai-commit-msg.txt'), commitMsg + '\n', 'utf8');
  console.log(`[ai-self-code] Done! Commit message: ${commitMsg}`);
}

main().catch((err) => {
  console.error('[ai-self-code] Fatal error:', err);
  process.exit(1);
});

function decodeHtml(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#8217;/g, "'")
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&frac12;/g, '1/2')
    .replace(/&frac14;/g, '1/4')
    .replace(/&frac34;/g, '3/4')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIsoMinutes(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.match(/P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const h = parseInt(m[1] || '0', 10);
  const mins = parseInt(m[2] || '0', 10);
  const total = h * 60 + mins;
  return total > 0 ? total : null;
}

function extractNumber(val) {
  if (typeof val === 'number') return Math.round(val);
  if (typeof val !== 'string') return null;
  const m = val.match(/(\d+(?:\.\d+)?)/);
  return m ? Math.round(parseFloat(m[1])) : null;
}

function findRecipeNode(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findRecipeNode(item);
      if (hit) return hit;
    }
    return null;
  }
  const type = node['@type'];
  const isRecipe =
    type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'));
  if (isRecipe) return node;
  if (Array.isArray(node['@graph'])) {
    return findRecipeNode(node['@graph']);
  }
  return null;
}

function flattenInstructions(inst) {
  if (!inst) return [];
  if (typeof inst === 'string') {
    return inst
      .split(/\n+/)
      .map(decodeHtml)
      .filter((s) => s.length > 3);
  }
  if (Array.isArray(inst)) {
    const out = [];
    for (const item of inst) {
      if (typeof item === 'string') {
        const clean = decodeHtml(item);
        if (clean.length > 3) out.push(clean);
      } else if (item && typeof item === 'object') {
        if (Array.isArray(item.itemListElement)) {
          out.push(...flattenInstructions(item.itemListElement));
        } else if (item.text) {
          const clean = decodeHtml(item.text);
          if (clean.length > 3) out.push(clean);
        }
      }
    }
    return out;
  }
  return [];
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function timingSafeEqual(a = '', b = '') {
  const strA = String(a);
  const strB = String(b);
  const len = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < len; i++) {
    diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function requireStudioAuth(request, env) {
  const configuredPin = (env.STUDIO_PIN || '').trim();
  if (!configuredPin) {
    return jsonResponse(
      {
        error: 'AI Studio is not configured yet. Set the STUDIO_PIN secret in Cloudflare Workers.',
        needsSetup: true,
      },
      503
    );
  }

  const providedPin = (request.headers.get('X-Studio-Pin') || '').trim();
  if (!providedPin || !timingSafeEqual(providedPin, configuredPin)) {
    return jsonResponse({ error: 'Incorrect Studio PIN.' }, 401);
  }

  return null;
}

async function githubRequest(env, apiPath, options = {}) {
  const token = (env.GITHUB_TOKEN || '').trim();
  if (!token) {
    return {
      ok: false,
      status: 503,
      error: 'GITHUB_TOKEN secret is not configured in Cloudflare Workers yet.',
    };
  }

  const res = await fetch(`https://api.github.com${apiPath}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'mise-cooking-worker',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) {
    return { ok: true, status: 204, data: null };
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.message || `GitHub API returned status ${res.status}`,
      data,
    };
  }

  return { ok: true, status: res.status, data };
}

async function handleAiCodeRoute(request, env, pathname) {
  const authErr = requireStudioAuth(request, env);
  if (authErr) return authErr;

  const repo = (env.GITHUB_REPO || 'akrakman/mise-cooking').trim();

  if (pathname === '/api/ai-code/verify' && request.method === 'POST') {
    return jsonResponse({
      ok: true,
      repo,
      githubConfigured: Boolean((env.GITHUB_TOKEN || '').trim()),
    });
  }

  if (pathname === '/api/ai-code/trigger' && request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
    }

    const prompt = String(body.prompt || '').trim();
    if (prompt.length < 5) {
      return jsonResponse({ error: 'Please describe the change in at least a few words.' }, 400);
    }
    if (prompt.length > 2000) {
      return jsonResponse({ error: 'Prompt is too long (max 2000 characters).' }, 400);
    }

    const dispatched = await githubRequest(
      env,
      `/repos/${repo}/actions/workflows/ai-self-code.yml/dispatches`,
      {
        method: 'POST',
        body: JSON.stringify({
          ref: 'main',
          inputs: { prompt },
        }),
      }
    );

    if (!dispatched.ok) {
      return jsonResponse({ error: dispatched.error }, dispatched.status >= 400 ? dispatched.status : 502);
    }

    return jsonResponse({
      ok: true,
      message: 'AI coding job started! Building & deploying usually takes 1–2 minutes.',
    });
  }

  if (pathname === '/api/ai-code/rollback' && request.method === 'POST') {
    const dispatched = await githubRequest(
      env,
      `/repos/${repo}/actions/workflows/ai-rollback.yml/dispatches`,
      {
        method: 'POST',
        body: JSON.stringify({
          ref: 'main',
          inputs: { reason: 'Undo last change from Mise app' },
        }),
      }
    );

    if (!dispatched.ok) {
      return jsonResponse({ error: dispatched.error }, dispatched.status >= 400 ? dispatched.status : 502);
    }

    return jsonResponse({
      ok: true,
      message: 'Rollback started! Reverting last commit and redeploying...',
    });
  }

  if (pathname === '/api/ai-code/status' && request.method === 'GET') {
    const [runsRes, commitsRes] = await Promise.all([
      githubRequest(env, `/repos/${repo}/actions/runs?per_page=10`),
      githubRequest(env, `/repos/${repo}/commits?sha=main&per_page=6`),
    ]);

    if (!runsRes.ok) {
      return jsonResponse({ error: runsRes.error }, runsRes.status >= 400 ? runsRes.status : 502);
    }

    const runs = (runsRes.data?.workflow_runs || [])
      .filter((r) =>
        ['AI Self-Code & Deploy', 'AI Rollback & Redeploy', 'Deploy to Cloudflare Workers'].includes(r.name)
      )
      .slice(0, 6)
      .map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status, // queued | in_progress | completed
        conclusion: r.conclusion, // success | failure | cancelled | null
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        htmlUrl: r.html_url,
        title: r.display_title || r.name,
      }));

    const commits = (commitsRes.ok ? commitsRes.data || [] : []).map((c) => ({
      sha: c.sha?.slice(0, 7),
      message: (c.commit?.message || '').split('\n')[0],
      date: c.commit?.author?.date,
      author: c.commit?.author?.name,
      htmlUrl: c.html_url,
    }));

    return jsonResponse({ repo, runs, commits });
  }

  return jsonResponse({ error: 'Not Found' }, 404);
}

async function handleFetchRecipe(request) {
  try {
    const reqUrl = new URL(request.url);
    const target = reqUrl.searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) {
      return jsonResponse({ error: 'Please provide a valid http(s) recipe URL.' }, 400);
    }

    const parsedTarget = new URL(target);
    if (['localhost', '127.0.0.1', '0.0.0.0'].includes(parsedTarget.hostname)) {
      return jsonResponse({ error: 'Invalid target host.' }, 400);
    }

    const response = await fetch(target, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return jsonResponse(
        {
          error: `Site returned status ${response.status}. Try pasting the ingredients & instructions directly instead.`,
        },
        502
      );
    }

    const html = await response.text();
    const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let recipeNode = null;
    let match;

    while ((match = scriptRegex.exec(html)) !== null) {
      try {
        const json = JSON.parse(match[1].trim());
        const found = findRecipeNode(json);
        if (found) {
          recipeNode = found;
          break;
        }
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }

    if (!recipeNode) {
      return jsonResponse(
        {
          error:
            'No structured recipe metadata found on that page. Copy & paste the ingredients and instructions below instead!',
        },
        422
      );
    }

    const ingredients = Array.isArray(recipeNode.recipeIngredient)
      ? recipeNode.recipeIngredient.map(decodeHtml).filter(Boolean)
      : [];
    const steps = flattenInstructions(recipeNode.recipeInstructions);

    const nut = recipeNode.nutrition || {};
    const providedNutrition = {
      calories: extractNumber(nut.calories),
      protein: extractNumber(nut.proteinContent),
      fiber: extractNumber(nut.fiberContent),
      carbs: extractNumber(nut.carbohydrateContent),
      fat: extractNumber(nut.fatContent),
    };
    const hasAnyNut = Object.values(providedNutrition).some((v) => v !== null);

    const yieldRaw = Array.isArray(recipeNode.recipeYield)
      ? recipeNode.recipeYield[0]
      : recipeNode.recipeYield;
    const servings = extractNumber(String(yieldRaw || '4')) || 4;

    const prepTime = parseIsoMinutes(recipeNode.prepTime) || 15;
    const cookTime = parseIsoMinutes(recipeNode.cookTime) || parseIsoMinutes(recipeNode.totalTime) || 25;

    const cuisineRaw = Array.isArray(recipeNode.recipeCuisine)
      ? recipeNode.recipeCuisine[0]
      : recipeNode.recipeCuisine;

    const hostLabel = parsedTarget.hostname
      .replace(/^www\./, '')
      .split('.')[0]
      .replace(/^\w/, (c) => c.toUpperCase());

    return jsonResponse({
      title: decodeHtml(recipeNode.name || 'Imported Web Recipe'),
      cuisine: decodeHtml(cuisineRaw || 'Web Recipe'),
      sourceName: decodeHtml(recipeNode.publisher?.name || hostLabel),
      sourceUrl: target,
      servings,
      prepTime,
      cookTime,
      ingredientsText: ingredients.join('\n'),
      stepsText: steps.join('\n'),
      providedNutrition: hasAnyNut ? providedNutrition : null,
    });
  } catch (err) {
    return jsonResponse(
      {
        error: err?.message || 'Could not fetch that URL. Try pasting the recipe text instead.',
      },
      500
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/fetch-recipe') {
      return handleFetchRecipe(request);
    }

    if (url.pathname.startsWith('/api/ai-code/')) {
      return handleAiCodeRoute(request, env, url.pathname);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};

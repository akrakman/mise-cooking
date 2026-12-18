import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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

function recipeImporterPlugin() {
  return {
    name: 'mise-recipe-url-importer',
    configureServer(server) {
      server.middlewares.use('/api/fetch-recipe', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        try {
          const reqUrl = new URL(req.url, 'http://localhost');
          const target = reqUrl.searchParams.get('url');
          if (!target || !/^https?:\/\//i.test(target)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Please provide a valid http(s) recipe URL.' }));
            return;
          }

          const parsedTarget = new URL(target);
          if (['localhost', '127.0.0.1', '0.0.0.0'].includes(parsedTarget.hostname)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid target host.' }));
            return;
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
            res.statusCode = 502;
            res.end(JSON.stringify({ error: `Site returned status ${response.status}. Try pasting the ingredients & instructions directly instead.` }));
            return;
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
            res.statusCode = 422;
            res.end(
              JSON.stringify({
                error:
                  'No structured recipe metadata found on that page. Copy & paste the ingredients and instructions below instead!',
              })
            );
            return;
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

          res.end(
            JSON.stringify({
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
            })
          );
        } catch (err) {
          res.statusCode = 500;
          res.end(
            JSON.stringify({
              error: err?.message || 'Could not fetch that URL. Try pasting the recipe text instead.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), recipeImporterPlugin()],
  server: {
    port: 3000,
    host: true,
    allowedHosts: ['.lhr.life', '.trycloudflare.com'],
  },
});

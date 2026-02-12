export const config = {
  runtime: 'edge',
};

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

const SYSTEM_PROMPT = `Tu analyses des posts vagues. Génère EXACTEMENT 3 interprétations en JSON:
- bienveillante: empathique, bienveillant
- cynique: recherche d'attention, ironique
- absurde: humour, décalé
Chaque interprétation: 1-2 phrases, français, format JSON: 
{ interpretations: [{ type: string, text: string }] }`;

function computeVagueScore(post) {
  let score = 0;
  const lower = post.toLowerCase();
  // Pronoms vagues
  if (/(\bon\b|\bquelqu'un\b|\beux\b)/.test(lower)) score += 5;
  // Absence de sujet (commence par verbe ou pronom indéfini)
  if (/^([a-zéèêàùûîôç]+er|est|sont|faut|semble|semble-t-il|paraît|paraît-il|peut|doit|devrait|aurait|serait|semble|paraît|semble-t-il|paraît-il|semble|paraît|semble-t-il|paraît-il|on|quelqu'un|eux)/i.test(lower)) score += 10;
  // Émotion non attribuée ("je me sens", "ça va", "bizarre", "étrange", "drôle")
  if (/(je me sens|ça va|bizarre|étrange|drôle)/.test(lower)) score += 8;
  // Points de suspension
  if (/(\.\.\.|…)/.test(post)) score += 6;
  // Temps flou
  if (/(l'autre jour|récemment|bientôt|un de ces jours|il y a peu)/.test(lower)) score += 4;
  // Court
  if (post.length < 60) score += 10;
  if (score > 100) score = 100;
  // Label
  let label = '';
  if (score <= 20) label = 'Clair';
  else if (score <= 40) label = 'Évasif';
  else if (score <= 60) label = 'Mystérieux';
  else if (score <= 80) label = 'Cryptique';
  else label = 'Sphinx';
  return { score, label };
}

async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée' }), {
      status: 405,
      headers: corsHeaders(),
    });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Corps JSON invalide' }), {
      status: 400,
      headers: corsHeaders(),
    });
  }
  const post = (body && typeof body.post === 'string') ? body.post.trim() : '';
  if (!post) {
    return new Response(JSON.stringify({ error: 'Champ "post" requis' }), {
      status: 400,
      headers: corsHeaders(),
    });
  }
  if (!OPENAI_API_KEY) {
    return new Response(JSON.stringify({ error: 'OPENAI_API_KEY manquante' }), {
      status: 500,
      headers: corsHeaders(),
    });
  }
  // Appel OpenAI avec timeout 8s
  let openaiRes, openaiData, interpretations = null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    openaiRes = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: post },
        ],
        temperature: 0.7,
        max_tokens: 400,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!openaiRes.ok) {
      throw new Error('Erreur OpenAI');
    }
    openaiData = await openaiRes.json();
    // Extraction JSON depuis la réponse OpenAI
    const content = openaiData.choices?.[0]?.message?.content;
    if (content) {
      // Cherche le JSON dans la réponse
      const match = content.match(/\{[\s\S]*\}/);
      if (match) {
        interpretations = JSON.parse(match[0]).interpretations;
      }
    }
    if (!interpretations || !Array.isArray(interpretations) || interpretations.length !== 3) {
      throw new Error('Format OpenAI inattendu');
    }
  } catch (e) {
    const msg = e.name === 'AbortError' ? 'Timeout OpenAI' : (e.message || 'Erreur OpenAI');
    return new Response(JSON.stringify({ error: msg }), {
      status: 502,
      headers: corsHeaders(),
    });
  }
  // Score
  const { score: vagueScore, label: vagueLabel } = computeVagueScore(post);
  return new Response(JSON.stringify({ interpretations, vagueScore, vagueLabel }), {
    status: 200,
    headers: corsHeaders(),
  });
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

export default function(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  return handler(req);
}

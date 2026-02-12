// Module de scoring avancé pour VaguePost Analyzer
// Compatible client & serveur, regex only, poids configurables

// Poids configurables pour chaque critère
const WEIGHTS = {
  reference: 6,   // pronoms sans antécédent
  emotion: 8,     // émotions non attribuées
  time: 5,        // temporalité floue
  modality: 7,    // modalité (peut-être, sembler...)
  incomplete: 6   // incomplétude (points de suspension, etc)
};

// Regex pour chaque critère
const REGEX = {
  reference: /(\bon\b|\bquelqu'un\b|\beux\b|\bcertains\b|\bpersonne\b|\bautrui\b|\bça\b|\bchose\b|\btruc\b)/gi,
  emotion: /(je me sens|ça va|bizarre|étrange|drôle|sentiment|ressenti|émotion|mal à l'aise|perdu|vide|fatigué|triste|heureux|déçu|content|inquiet|angoissé|stressé|déprimé|solitaire|seul|nostalgique|blasé|envie|peur|colère|amour|haine|jaloux|jalousie|espoir|désespoir)/gi,
  time: /(l'autre jour|récemment|bientôt|un de ces jours|il y a peu|parfois|souvent|rarement|quelque temps|depuis|toujours|jamais|un jour|un soir|un matin|tard|tôt|prochainement|plus tard|autrefois|jadis|bientôt|actuellement|en ce moment)/gi,
  modality: /(semble|semble-t-il|paraît|paraît-il|peut-être|probablement|possiblement|il se pourrait|il semble|il paraît|il faudrait|il aurait fallu|il aurait pu|il aurait dû|il se peut|il doit|il devrait|il aurait|il serait|il paraît que|il semble que|on dirait|on aurait dit|aurait|serait|pourrait|devrait|semblerait|paraîtrait)/gi,
  incomplete: /(\.\.\.|…|inachevé|non fini|à suivre|suite|etc\.?|et caetera|et cetera|à compléter|à venir|à définir|à préciser)/gi
};

// Labels selon score
function getLabel(score) {
  if (score <= 20) return 'Clair';
  if (score <= 40) return 'Évasif';
  if (score <= 60) return 'Mystérieux';
  if (score <= 80) return 'Cryptique';
  return 'Sphinx';
}

// Extraction des mots-clés les plus vagues trouvés
function extractKeywords(text) {
  const found = new Set();
  for (const key in REGEX) {
    let m;
    const re = new RegExp(REGEX[key].source, 'gi');
    while ((m = re.exec(text))) {
      found.add(m[0].toLowerCase());
    }
  }
  return Array.from(found);
}

// Fonction principale
function analyzeVagueness(text) {
  if (!text || typeof text !== 'string' || text.trim().length < 8) {
    return {
      overallScore: 0,
      label: 'Clair',
      breakdown: { reference: 0, emotion: 0, time: 0, modality: 0, incomplete: 0 },
      keywords: []
    };
  }
  const breakdown = {};
  let total = 0;
  for (const key in REGEX) {
    const matches = text.match(REGEX[key]);
    breakdown[key] = matches ? Math.min(matches.length * WEIGHTS[key], WEIGHTS[key] * 3) : 0;
    total += breakdown[key];
  }
  // Bonus si très court
  if (text.length < 60) total += 8;
  if (total > 100) total = 100;
  const label = getLabel(total);
  const keywords = extractKeywords(text);
  return {
    overallScore: total,
    label,
    breakdown,
    keywords
  };
}

// Export universel (ESM + CommonJS)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { analyzeVagueness };
} else {
  window.analyzeVagueness = analyzeVagueness;
}

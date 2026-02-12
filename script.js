// VaguePost Analyzer - script principal

// Sélecteurs principaux
const textarea = document.querySelector('textarea');
const analyzeBtn = document.querySelector('.analyze-btn');
const spinner = document.querySelector('.spinner');
const resultsSection = document.querySelector('.results-section');
const resultCards = document.querySelectorAll('.result-card');
const copyBtns = document.querySelectorAll('.copy-btn');
const vagueScoreLabel = document.createElement('div');
vagueScoreLabel.className = 'vague-score-label';
resultsSection?.insertAdjacentElement('afterbegin', vagueScoreLabel);

const HISTORY_KEY = 'vaguepost_history';
const HISTORY_MAX = 5;

// Fade-in utilitaire
function fadeIn(el, duration = 400) {
  el.style.opacity = 0;
  el.style.display = '';
  el.style.transition = `opacity ${duration}ms`;
  setTimeout(() => { el.style.opacity = 1; }, 10);
}

// Fade-out utilitaire
function fadeOut(el, duration = 300) {
  el.style.transition = `opacity ${duration}ms`;
  el.style.opacity = 0;
  setTimeout(() => { el.style.display = 'none'; }, duration);
}

// 1. Analyse du post
async function handleAnalyze(e) {
  e?.preventDefault?.();
  const post = textarea.value.trim();
  if (!post) return;
  // UI: spinner, désactive bouton, cache résultats
  spinner.style.display = 'block';
  analyzeBtn.disabled = true;
  fadeOut(resultsSection, 150);
  vagueScoreLabel.textContent = '';
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post })
    });
    if (!res.ok) throw new Error('Erreur API');
    const data = await res.json();
    // Injecte les 3 interprétations
    data.interpretations.forEach((interp, i) => {
      const card = resultCards[i];
      if (card) {
        card.querySelector('.result-text').textContent = interp.text;
      }
    });
    // Affiche vagueScore et vagueLabel
    vagueScoreLabel.textContent = `Vague Score : ${data.vagueScore} • ${data.vagueLabel}`;
    // Affiche résultats
    fadeIn(resultsSection, 350);
    // Stocke dans l'historique
    addToHistory({
      post,
      date: new Date().toISOString(),
      interpretations: data.interpretations,
      vagueScore: data.vagueScore,
      vagueLabel: data.vagueLabel
    });
    renderHistory();
  } catch (err) {
    alert('Erreur lors de l’analyse.');
  } finally {
    spinner.style.display = 'none';
    analyzeBtn.disabled = false;
  }
}

// 2. Boutons Copier
function setupCopyButtons() {
  copyBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      const card = resultCards[i];
      const text = card.querySelector('.result-text').textContent;
      navigator.clipboard.writeText(text).then(() => {
        const old = btn.textContent;
        btn.textContent = 'Copié !';
        btn.disabled = true;
        setTimeout(() => {
          btn.textContent = old;
          btn.disabled = false;
        }, 1500);
      });
    });
  });
}

// 3. Historique localStorage
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}
function setHistory(arr) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));
}
function addToHistory(entry) {
  let arr = getHistory();
  arr.unshift(entry);
  if (arr.length > HISTORY_MAX) arr = arr.slice(0, HISTORY_MAX);
  setHistory(arr);
}

function renderHistory() {
  let hist = getHistory();
  let histSection = document.getElementById('vague-history');
  if (!histSection) {
    histSection = document.createElement('section');
    histSection.id = 'vague-history';
    histSection.style.margin = '2.5rem 0 1.5rem 0';
    histSection.innerHTML = '<div class="top-title" style="margin-bottom:0.7rem;">Historique</div>';
    document.querySelector('.container').insertBefore(histSection, document.querySelector('.top-vagueposts'));
  }
  histSection.innerHTML = '<div class="top-title" style="margin-bottom:0.7rem;">Historique</div>';
  if (!hist.length) {
    histSection.innerHTML += '<div style="color:#aaa;text-align:center;">Aucune analyse récente.</div>';
    return;
  }
  const list = document.createElement('div');
  list.className = 'vague-list';
  hist.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'vague-card';
    card.style.cursor = 'pointer';
    card.title = 'Recharger cette analyse';
    card.innerHTML = `
      <div class="avatar" style="background:#ede9fe;display:flex;align-items:center;justify-content:center;font-size:1.3rem;">⏳</div>
      <div class="vague-info">
        <div class="pseudo" style="color:var(--violet);font-size:1.01rem;">${new Date(item.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</div>
        <div class="extrait">${item.post.length > 60 ? item.post.slice(0,60)+'…' : item.post}</div>
        <div class="vague-index">Vague Score : ${item.vagueScore} • ${item.vagueLabel}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      textarea.value = item.post;
      // Réinjecte résultats
      item.interpretations.forEach((interp, i) => {
        const card = resultCards[i];
        if (card) card.querySelector('.result-text').textContent = interp.text;
      });
      vagueScoreLabel.textContent = `Vague Score : ${item.vagueScore} • ${item.vagueLabel}`;
      fadeIn(resultsSection, 350);
    });
    list.appendChild(card);
  });
  histSection.appendChild(list);
}

// 4. Animations cartes (hover)
function setupCardHover() {
  resultCards.forEach(card => {
    card.addEventListener('mouseenter', () => {
      card.style.transform = 'translateY(-4px) scale(1.025)';
      card.style.boxShadow = '0 6px 24px 0 rgba(139,92,246,0.13)';
      card.style.transition = 'transform 0.18s, box-shadow 0.18s';
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.boxShadow = '';
    });
  });
}

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
  analyzeBtn.addEventListener('click', handleAnalyze);
  setupCopyButtons();
  setupCardHover();
  renderHistory();
});

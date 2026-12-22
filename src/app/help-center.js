import { HELP_ARTICLES, MODULE_LABELS } from './help-articles.js';
import { createHelpVisual, hasHelpPreview } from './help-visuals.js';

export { HELP_ARTICLES };

const SEARCH_SYNONYM_GROUPS = [
  ['sicherung', 'sichern', 'backup', 'datensicherung'],
  ['sitzplan', 'sitzordnung', 'sitzplatz', 'platzierung'],
  ['lernende', 'schueler', 'schuler', 'teilnehmende', 'klasse'],
  ['verbinden', 'zusammenfuegen', 'zusammenfugen', 'mergen'],
  ['bewertung', 'leistung', 'note', 'noten', 'punkte'],
  ['ferien', 'feiertag', 'ausfall', 'sondertag'],
  ['qr', 'qrcode', 'qr code', 'scanner'],
  ['nachschreiben', 'nachschreiber', 'nachholtermin', 'nachschreibtermin', 'versaumt', 'versaeumt'],
];

export function normalizeHelpSearch(value) {
  return String(value || '')
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeHelpSearchWithMap(value) {
  const source = String(value || '');
  const characters = [];
  const map = [];
  for (let index = 0; index < source.length; index += 1) {
    const decomposed = source[index]
      .toLocaleLowerCase('de')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/ß/g, 'ss');
    for (const character of decomposed) {
      if (/[a-z0-9]/.test(character)) {
        characters.push(character);
        map.push(index);
      } else if (characters.length && characters[characters.length - 1] !== ' ') {
        characters.push(' ');
        map.push(index);
      }
    }
  }
  while (characters.length && characters[characters.length - 1] === ' ') {
    characters.pop();
    map.pop();
  }
  map.push(source.length);
  return { normalized: characters.join(''), map };
}

export function collectHighlightTerms(query) {
  return [...new Set(tokenize(query))].sort((left, right) => right.length - left.length);
}

export function findHighlightRanges(text, terms) {
  if (!text || !terms?.length) return [];
  const { normalized, map } = normalizeHelpSearchWithMap(text);
  if (!normalized) return [];
  const ranges = [];
  terms.forEach((term) => {
    if (!term) return;
    let from = 0;
    for (;;) {
      const start = normalized.indexOf(term, from);
      if (start === -1) break;
      from = start + 1;
      if (start > 0 && normalized[start - 1] !== ' ') continue;
      ranges.push({ start: map[start], end: map[start + term.length] });
    }
  });
  ranges.sort((left, right) => left.start - right.start || left.end - right.end);
  return ranges.reduce((merged, range) => {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
      return merged;
    }
    merged.push({ ...range });
    return merged;
  }, []);
}

export function applyHighlight(element, text, terms) {
  const value = String(text ?? '');
  const ranges = findHighlightRanges(value, terms);
  if (!ranges.length) {
    element.textContent = value;
    return;
  }
  const nodes = [];
  let cursor = 0;
  ranges.forEach(({ start, end }) => {
    if (start > cursor) nodes.push(document.createTextNode(value.slice(cursor, start)));
    const marker = document.createElement('mark');
    marker.className = 'help-mark';
    marker.textContent = value.slice(start, end);
    nodes.push(marker);
    cursor = end;
  });
  if (cursor < value.length) nodes.push(document.createTextNode(value.slice(cursor)));
  element.replaceChildren(...nodes);
}

function searchableText(articleItem) {
  return normalizeHelpSearch([
    articleItem.title,
    articleItem.summary,
    articleItem.module,
    MODULE_LABELS[articleItem.module],
    ...(articleItem.tags || []),
    ...(articleItem.keywords || []),
    ...(articleItem.sections || []).flatMap((section) => [section.title, section.text]),
  ].join(' '));
}

function tokenize(value) {
  return normalizeHelpSearch(value).split(' ').filter(Boolean);
}

function getSearchFields(articleItem) {
  return {
    title: normalizeHelpSearch(articleItem.title),
    tags: normalizeHelpSearch((articleItem.tags || []).join(' ')),
    keywords: normalizeHelpSearch((articleItem.keywords || []).join(' ')),
    summary: normalizeHelpSearch(articleItem.summary),
    body: normalizeHelpSearch((articleItem.sections || [])
      .flatMap((section) => [section.title, section.text]).join(' ')),
  };
}

function getSearchVocabulary(articles) {
  const words = new Set(SEARCH_SYNONYM_GROUPS.flatMap((group) => group.flatMap(tokenize)));
  articles.forEach((articleItem) => tokenize(searchableText(articleItem)).forEach((word) => words.add(word)));
  return words;
}

function levenshteinDistance(left, right) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[right.length];
}

function synonymVariants(term) {
  const group = SEARCH_SYNONYM_GROUPS.find((candidate) => candidate.includes(term));
  return [...new Set([term, ...(group || [])].flatMap(tokenize))];
}

function resolveSearchTerm(term, vocabulary) {
  if (vocabulary.has(term)) return { term, variants: synonymVariants(term), kind: 'exact' };
  if (term.length < 4) return { term, variants: synonymVariants(term), kind: 'unknown' };
  const maximumDistance = term.length <= 7 ? 1 : 2;
  let closestDistance = maximumDistance + 1;
  let closestWords = [];
  vocabulary.forEach((word) => {
    if (Math.abs(word.length - term.length) > maximumDistance) return;
    const distance = levenshteinDistance(term, word);
    if (distance > maximumDistance) return;
    if (distance < closestDistance) {
      closestDistance = distance;
      closestWords = [word];
    } else if (distance === closestDistance) {
      closestWords.push(word);
    }
  });
  if (closestWords.length !== 1) return { term, variants: synonymVariants(term), kind: 'unknown' };
  return { term: closestWords[0], variants: synonymVariants(closestWords[0]), kind: 'typo' };
}

export function resolveHelpSearchTerms(query, articles = HELP_ARTICLES) {
  const vocabulary = getSearchVocabulary(articles);
  return tokenize(query).map((term) => resolveSearchTerm(term, vocabulary));
}

function getFieldMatchScore(fields, { term, variants, kind }) {
  const correctionFactor = kind === 'typo' ? 0.45 : kind === 'unknown' ? 0.25 : 1;
  const scoreFor = (field, exactScore, synonymScore) => {
    if (field.includes(term)) return exactScore * correctionFactor;
    return variants.some((variant) => variant !== term && field.includes(variant))
      ? synonymScore * correctionFactor
      : 0;
  };
  return scoreFor(fields.title, 120, 70)
    + scoreFor(fields.tags, 92, 58)
    + scoreFor(fields.keywords, 100, 55)
    + scoreFor(fields.summary, 60, 32)
    + scoreFor(fields.body, 35, 18);
}

export function searchHelpArticles(query, articles = HELP_ARTICLES) {
  const terms = resolveHelpSearchTerms(query, articles);
  return articles
    .map((articleItem) => {
      const fields = getSearchFields(articleItem);
      const scores = terms.map((term) => getFieldMatchScore(fields, term));
      return { articleItem, score: scores.reduce((total, score) => total + score, 0), matches: scores.every(Boolean) };
    })
    .filter(({ matches }) => matches)
    .sort((left, right) => right.score - left.score || left.articleItem.title.localeCompare(right.articleItem.title, 'de'))
    .map(({ articleItem }) => articleItem);
}

function normalizedTagSet(articleItem) {
  return new Set((articleItem?.tags || []).map(normalizeHelpSearch).filter(Boolean));
}

export function resolveRelatedArticles(articleItem, articles = HELP_ARTICLES, limit = 3) {
  if (!articleItem || !Array.isArray(articles) || limit <= 0) return [];
  const byId = new Map(articles.map((candidate) => [candidate.id, candidate]));
  const related = [];
  const seen = new Set([articleItem.id]);
  (articleItem.relatedArticleIds || []).forEach((relatedId) => {
    const candidate = byId.get(relatedId);
    if (!candidate || seen.has(candidate.id) || related.length >= limit) return;
    seen.add(candidate.id);
    related.push(candidate);
  });
  if (related.length >= limit) return related;

  const sourceTags = normalizedTagSet(articleItem);
  const suggestions = articles
    .filter((candidate) => !seen.has(candidate.id))
    .map((candidate) => {
      const sharedTags = [...normalizedTagSet(candidate)].filter((tag) => sourceTags.has(tag));
      const sameModule = candidate.module === articleItem.module;
      if (!sharedTags.length || (!sameModule && sharedTags.length < 2)) return null;
      return {
        candidate,
        score: sharedTags.length * 100 + (sameModule ? 25 : 0),
      };
    })
    .filter(Boolean)
    .sort((left, right) => (
      right.score - left.score
      || left.candidate.title.localeCompare(right.candidate.title, 'de')
    ));
  suggestions.some(({ candidate }) => {
    if (related.length >= limit) return true;
    seen.add(candidate.id);
    related.push(candidate);
    return false;
  });
  return related;
}

function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (dialog.open && typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

export function createHelpCenter({ els = {}, onStartTutorial = async () => {} } = {}) {
  let selectedArticleId = '';
  let resultsAnimationFrame = 0;
  let visualCleanup = null;

  const moduleLabel = (module) => MODULE_LABELS[module] || MODULE_LABELS.allgemein;
  const selectedArticle = () => HELP_ARTICLES.find((item) => item.id === selectedArticleId) || null;
  const activeTerms = () => collectHighlightTerms(els.helpSearch?.value || '');
  const clearVisual = () => {
    const cleanup = visualCleanup;
    visualCleanup = null;
    cleanup?.();
  };

  function animateResults() {
    if (!els.helpResults) return;
    window.cancelAnimationFrame(resultsAnimationFrame);
    els.helpResults.classList.remove('is-filtering');
    resultsAnimationFrame = window.requestAnimationFrame(() => {
      els.helpResults?.classList.add('is-filtering');
    });
  }

  function renderResults({ animate = false } = {}) {
    const container = els.helpResults;
    if (!container) return;
    const results = searchHelpArticles(els.helpSearch?.value || '');
    container.replaceChildren();
    if (!results.length) {
      const empty = document.createElement('p');
      empty.className = 'help-empty-state';
      empty.textContent = 'Keine Hilfethemen gefunden. Versuche einen allgemeineren Suchbegriff.';
      container.append(empty);
      if (animate) animateResults();
      return;
    }
    const terms = activeTerms();
    results.forEach((articleItem) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'help-result-card';
      button.dataset.helpArticleId = articleItem.id;
      const title = document.createElement('strong');
      applyHighlight(title, articleItem.title, terms);
      const meta = document.createElement('span');
      meta.className = 'help-result-meta';
      const summary = document.createElement('span');
      applyHighlight(summary, articleItem.summary, terms);
      meta.append(document.createTextNode(`${moduleLabel(articleItem.module)} · `), summary);
      button.append(title, meta);
      button.addEventListener('click', () => openArticle(articleItem.id));
      container.append(button);
    });
    if (animate) animateResults();
  }

  function openArticle(id, { focusTarget = 'title' } = {}) {
    selectedArticleId = id;
    const articleItem = selectedArticle();
    if (!articleItem || !els.helpDetail) return;
    clearVisual();
    els.helpDetail.replaceChildren();
    const terms = activeTerms();
    const label = document.createElement('p');
    label.className = 'help-article-module';
    label.textContent = moduleLabel(articleItem.module);
    const title = document.createElement('h3');
    title.className = 'help-article-title';
    applyHighlight(title, articleItem.title, terms);
    const summary = document.createElement('p');
    summary.className = 'help-article-summary';
    applyHighlight(summary, articleItem.summary, terms);
    els.helpDetail.append(label, title, summary);
    if (hasHelpPreview(articleItem.id)) {
      const visual = createHelpVisual(articleItem, { doc: els.helpDetail.ownerDocument || document });
      if (visual.element) els.helpDetail.append(visual.element);
      visualCleanup = visual.destroy;
    }
    articleItem.sections.forEach((section) => {
      const sectionNode = document.createElement('section');
      const sectionTitle = document.createElement('h4');
      applyHighlight(sectionTitle, section.title, terms);
      const copy = document.createElement('p');
      applyHighlight(copy, section.text, terms);
      sectionNode.append(sectionTitle, copy);
      els.helpDetail.append(sectionNode);
    });
    if (articleItem.steps.length) {
      const stepsSection = document.createElement('section');
      stepsSection.className = 'help-article-steps-section';
      const stepsTitle = document.createElement('h4');
      stepsTitle.textContent = 'Schritt für Schritt';
      const steps = document.createElement('ol');
      steps.className = 'help-article-steps';
      articleItem.steps.forEach((step) => {
        const item = document.createElement('li');
        applyHighlight(item, step, terms);
        steps.append(item);
      });
      stepsSection.append(stepsTitle, steps);
      els.helpDetail.append(stepsSection);
    }
    const relatedArticles = resolveRelatedArticles(articleItem);
    if (relatedArticles.length) {
      const relatedSection = document.createElement('section');
      relatedSection.className = 'help-related-section';
      const relatedTitle = document.createElement('h4');
      relatedTitle.textContent = 'Das könnte dich auch interessieren';
      const relatedList = document.createElement('div');
      relatedList.className = 'help-related-list';
      relatedArticles.forEach((relatedArticle) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ghost help-related-button';
        button.textContent = relatedArticle.title;
        button.addEventListener('click', () => openArticle(relatedArticle.id));
        relatedList.append(button);
      });
      relatedSection.append(relatedTitle, relatedList);
      els.helpDetail.append(relatedSection);
    }
    els.helpResults.hidden = true;
    els.helpDetail.hidden = false;
    els.helpDetail.scrollTop = 0;
    els.helpBackButton.hidden = false;
    if (focusTarget === 'back') {
      els.helpBackButton.focus();
    } else {
      title.tabIndex = -1;
      title.focus();
    }
  }

  function showResults({ focusSearch = false, render = true } = {}) {
    selectedArticleId = '';
    clearVisual();
    if (els.helpResults) els.helpResults.hidden = false;
    if (els.helpDetail) els.helpDetail.hidden = true;
    if (els.helpBackButton) els.helpBackButton.hidden = true;
    if (render) renderResults();
    if (focusSearch) els.helpSearch?.focus();
  }

  function openHelp() {
    closeDialog(els.helpEntryDialog);
    if (els.helpSearch) els.helpSearch.value = '';
    showResults({ focusSearch: false });
    openDialog(els.helpDialog);
    window.setTimeout(() => els.helpSearch?.focus(), 0);
  }

  function openEntry({ module = '' } = {}) {
    if (els.helpEntryDialogTitle) els.helpEntryDialogTitle.textContent = 'Hilfe';
    openDialog(els.helpEntryDialog);
    window.setTimeout(() => els.helpEntryTutorialButton?.focus(), 0);
  }

  els.helpEntryTutorialButton?.addEventListener('click', async () => {
    closeDialog(els.helpEntryDialog);
    await onStartTutorial();
  });
  els.helpEntryHelpButton?.addEventListener('click', openHelp);
  els.helpEntryCloseButton?.addEventListener('click', () => closeDialog(els.helpEntryDialog));
  els.helpCloseButton?.addEventListener('click', () => closeDialog(els.helpDialog));
  els.helpBackButton?.addEventListener('click', () => showResults({ focusSearch: true }));
  els.helpSearch?.addEventListener('input', () => {
    if (selectedArticleId) showResults({ render: false });
    renderResults({ animate: true });
  });
  els.helpDialog?.addEventListener('close', () => {
    selectedArticleId = '';
    clearVisual();
  });

  return { openEntry, openHelp, showResults };
}

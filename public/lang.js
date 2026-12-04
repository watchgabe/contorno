// English / Spanish switch.
// English is the text written in the pages. When Spanish is chosen this script
// swaps each piece of text for the matching line in /i18n/es.json, and swaps
// it back for English. Text it does not know stays in English.
// To change a Spanish line, edit public/i18n/es.json (the key is the English text).
(function () {
  var KEY = 'cx_lang';
  var root = document.documentElement;
  var dict = null, loading = null, lang = 'en', observer = null;
  var ATTRS = ['placeholder', 'alt', 'aria-label', 'title'];
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 0 };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var EN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var ENL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Lines with numbers or names in them.
  var PATTERNS = [
    [/^Open photo (\d+) of (\d+)$/, 'Abrir foto $1 de $2'],
    [/^Must go \((\d+)\)$/, 'Imperdibles ($1)'],
    [/^· (\d+) active$/, '· $1 activos'],
    [/^(\d+) photos$/, '$1 fotos'],
    [/^(\d+) homes$/, '$1 casas'],
    [/^(\d+) bedrooms$/, '$1 recámaras'],
    [/^(\d+) guests?$/, function (m) { return m[1] + (m[1] === '1' ? ' huésped' : ' huéspedes'); }],
    [/^(\d+) nights?, MXN ([\d,]+) in total \(about MXN ([\d,]+) a night\)\.$/, function (m) { return m[1] + (m[1] === '1' ? ' noche' : ' noches') + ', MXN ' + m[2] + ' en total (unos MXN ' + m[3] + ' por noche).'; }],
    [/^Thank you, (.+)$/, 'Gracias, $1'],
    [/^You are booked, (.+)$/, 'Tu reserva está hecha, $1'],
    [/^Pay (MXN [\d,]+) now$/, 'Pagar $1 ahora'],
    [/^Your application is in\. We read every one, and we will write to (.+)\.$/, 'Tu solicitud llegó. Leemos todas, y te escribiremos a $1.']
  ];

  function dates(s) { // "Dec 5, 2026" -> "5 dic 2026", "December 2026" -> "diciembre 2026"
    return s
      .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (\d{4})\b/g, function (a, m, d, y) { return d + ' ' + MES[EN3.indexOf(m)] + ' ' + y; })
      .replace(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/, function (a, m, y) { return MESL[ENL.indexOf(m)] + ' ' + y; });
  }

  function tr(text) {
    var key = text.replace(/\s+/g, ' ').trim();
    if (!key) return null;
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = key.match(PATTERNS[i][0]);
      if (m) return typeof PATTERNS[i][1] === 'function' ? PATTERNS[i][1](m) : key.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    var d = dates(key);
    return d !== key ? d : null;
  }

  function textNode(n) {
    if (n.__cxt !== undefined && n.nodeValue === n.__cxt) return; // already ours
    var m = n.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var out = tr(m[2]);
    if (out === null || out === m[2]) return;
    n.__cxo = n.nodeValue;
    n.nodeValue = n.__cxt = m[1] + out + m[3];
  }

  function attrs(el) {
    var rec = el.__cxa || (el.__cxa = {});
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var v = el.getAttribute(a);
      if (rec[a] && rec[a][1] === v) return;
      var out = tr(v);
      if (out === null || out === v) return;
      rec[a] = [v, out];
      el.setAttribute(a, out);
    });
  }

  function walk(node) {
    if (node.nodeType === 3) { textNode(node); return; }
    if (node.nodeType !== 1 || SKIP[node.tagName] || node.getAttribute('translate') === 'no') return;
    attrs(node);
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }

  function undo(node) {
    if (node.nodeType === 3) {
      if (node.__cxt !== undefined && node.nodeValue === node.__cxt) node.nodeValue = node.__cxo;
      return;
    }
    if (node.nodeType !== 1) return;
    var rec = node.__cxa;
    if (rec) for (var a in rec) if (node.getAttribute(a) === rec[a][1]) node.setAttribute(a, rec[a][0]);
    node.__cxa = null;
    for (var c = node.firstChild; c; c = c.nextSibling) undo(c);
  }

  var titleEn = null, descEn = null;
  function head(on) {
    var meta = document.querySelector('meta[name="description"]');
    if (titleEn === null) { titleEn = document.title; descEn = meta ? meta.content : ''; }
    document.title = on ? (tr(titleEn) || titleEn) : titleEn;
    if (meta) meta.content = on ? (tr(descEn) || descEn) : descEn;
  }

  function startObserver() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver(function (list) {
      if (lang !== 'es') return;
      list.forEach(function (r) {
        if (r.type === 'characterData') walk(r.target);
        else r.addedNodes.forEach(walk);
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function paint() {
    document.querySelectorAll('[data-cx-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.cxLang === lang));
    });
    document.querySelectorAll('input[type="hidden"][name="lang"]').forEach(function (i) { i.value = lang; });
  }

  function apply() {
    root.lang = lang;
    if (lang === 'es') { head(true); walk(document.body); startObserver(); }
    else { head(false); undo(document.body); }
    paint();
    root.classList.remove('cx-i18n-wait');
    document.dispatchEvent(new Event('cx:lang'));
  }

  function load() {
    if (dict) return Promise.resolve();
    if (!loading) loading = fetch('/i18n/es.json').then(function (r) { return r.json(); }).then(function (j) { dict = j; });
    return loading;
  }

  function set(next, save) {
    lang = next;
    if (save) { try { localStorage.setItem(KEY, next); } catch (e) {} }
    if (next === 'es') load().then(apply, function () { root.classList.remove('cx-i18n-wait'); });
    else apply();
  }

  function init() {
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cx-lang]');
      if (b && b.dataset.cxLang !== lang) set(b.dataset.cxLang, true);
    });
    paint();
    if (saved === 'es') set('es', false);
    else root.classList.remove('cx-i18n-wait');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

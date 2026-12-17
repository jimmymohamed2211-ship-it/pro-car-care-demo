/* =====================================================================
   Pro Car Care — emoji → icon replacement
   Swaps every emoji the UI renders for a matching line icon from the local
   sprite in icons.js (Lucide). Works on static markup and on anything
   app.js renders later. Text-only places (tooltips, placeholders, select
   options, alerts) just lose the emoji, since they cannot show an icon.
   ===================================================================== */
(function () {
  'use strict';

  const MAP = window.PCC_ICON_MAP || {};
  // Pictographic emoji plus optional variation selector / skin tone / ZWJ tails
  const EMOJI = /(\p{Extended_Pictographic})(️|︎)?(\p{Emoji_Modifier})?/gu;
  // Plain typographic symbols that read fine as text and stay as they are
  const KEEP = new Set(['✓', '✕', '✔', '✖', '◀', '▶', '↺', '↗', '↘', '←', '→', '↑', '↓', '©', '®', '™', '•']);
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg', 'SVG', 'CODE', 'PRE']);

  function iconHTML(ch) {
    const name = MAP[ch];
    if (!name) return '';
    if (name.startsWith('dot:')) {
      return `<svg class="ic ic-dot" style="color:${name.slice(4)}" aria-hidden="true"><use href="#i-dot"></use></svg>`;
    }
    return `<svg class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${name}"></use></svg>`;
  }

  function hasEmoji(s) {
    EMOJI.lastIndex = 0;
    let m;
    while ((m = EMOJI.exec(s))) if (!KEEP.has(m[1])) return true;
    return false;
  }

  // For text-only contexts: drop the emoji, tidy the spaces
  function strip(s) {
    if (typeof s !== 'string' || !hasEmoji(s)) return s;
    return s.replace(EMOJI, (all, ch) => (KEEP.has(ch) ? all : ''))
      .replace(/‍/g, '').replace(/[ \t]{2,}/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  window.pccStripEmoji = strip;

  function replaceTextNode(node) {
    const text = node.data;
    if (!hasEmoji(text)) return;
    const frag = document.createDocumentFragment();
    let last = 0;
    EMOJI.lastIndex = 0;
    let m;
    while ((m = EMOJI.exec(text))) {
      const ch = m[1];
      if (KEEP.has(ch)) continue;
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const html = iconHTML(ch);
      if (html) {
        const t = document.createElement('template');
        t.innerHTML = html;
        frag.appendChild(t.content.firstChild);
      }
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last).replace(/^‍/, '')));
    node.parentNode.replaceChild(frag, node);
  }

  const ATTRS = ['placeholder', 'title', 'aria-label', 'data-tooltip'];

  function processElementAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v && hasEmoji(v)) el.setAttribute(a, strip(v));
    }
    if (el.tagName === 'OPTION' && hasEmoji(el.text)) el.text = strip(el.text);
  }

  function process(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      const p = root.parentNode;
      if (p && !SKIP_TAGS.has(p.nodeName)) replaceTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (SKIP_TAGS.has(root.nodeName)) {
      processElementAttrs(root);
      if (root.nodeName === 'SELECT') [...root.options].forEach(processElementAttrs);
      return;
    }
    processElementAttrs(root);
    root.querySelectorAll('[placeholder],[title],[aria-label],[data-tooltip],option').forEach(processElementAttrs);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        let p = n.parentNode;
        if (!p || SKIP_TAGS.has(p.nodeName)) return NodeFilter.FILTER_REJECT;
        return hasEmoji(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    const hits = [];
    while (walker.nextNode()) hits.push(walker.currentNode);
    hits.forEach(replaceTextNode);
  }

  // Native dialogs can't show icons
  const nativeAlert = window.alert.bind(window);
  const nativeConfirm = window.confirm.bind(window);
  const nativePrompt = window.prompt.bind(window);
  window.alert = (m) => nativeAlert(strip(String(m)));
  window.confirm = (m) => nativeConfirm(strip(String(m)));
  window.prompt = (m, d) => nativePrompt(strip(String(m)), d);

  function start() {
    if (window.PCC_ICON_SPRITE && !document.getElementById('pcc-icon-sprite')) {
      const holder = document.createElement('div');
      holder.id = 'pcc-icon-sprite';
      holder.innerHTML = window.PCC_ICON_SPRITE;
      document.body.prepend(holder);
    }
    document.title = strip(document.title);
    process(document.body);

    // Re-run only on what app.js adds. Observer callbacks run before the
    // browser paints, so an emoji never flashes on screen.
    new MutationObserver((records) => {
      const pending = new Set();
      for (const r of records) {
        if (r.type === 'attributes') { processElementAttrs(r.target); continue; }
        if (r.type === 'characterData') { pending.add(r.target); continue; }
        r.addedNodes.forEach((n) => pending.add(n));
      }
      pending.forEach((n) => { if (n.isConnected) process(n); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();

(() => {
  'use strict';

  const PIX_KEY = '';
  const PIX_COPY_PASTE = '00020101021126950014BR.GOV.BCB.PIX2573pix-qr.mercadopago.com/instore/ol/v2/Abaui3qvtaIndtfLUwm9IhD75YZHjARHhyAR5204000053039865802BR5908Hao Tech6009SAO PAULO62080504mpis63043B96';
  const PIX_QR_IMAGE = 'pix/qr-code.png';
  const PIX_LINK = '';
  const byId = id => document.getElementById(id);
  const language = byId('language');
  const pix = byId('pix');
  const credit = byId('credit');
  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  let selected = 0;

  // Fixed example from the Standard set: 25 × 15 cells, normal density, no exclusions.
  // Board splits are in cells. Fasteners on the right/bottom use the outer edge.
  const x = [0, 1, 7, 8, 13, 14, 19, 20, 24, 25];
  const y = [0, 1, 7, 8, 14, 15];
  const mountX = [0, 7, 13, 19, 25];
  const mountY = [0, 7, 15];

  function renderExample() {
    const frame = `
      <g fill="none" stroke="#afb6aa" stroke-width="1">
        <path d="M40 28v-9h200m100 0h200v9M21 40h-8v105m0 90v105h8"/>
      </g>
      <g fill="#f6f5ee" font-family="monospace" font-size="19" text-anchor="middle">
        <text x="290" y="25">100 cm</text>
        <text transform="translate(19 190) rotate(-90)">60 cm</text>
      </g>`;

    let face = `${frame}
      <defs>
        <pattern id="slots" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M5 5v5m10 4v5" stroke="#454943" stroke-width="2.5" stroke-linecap="round"/>
        </pattern>
      </defs>
      <g transform="translate(40 40)">`;
    for (let row = 0; row < y.length - 1; row++) {
      for (let col = 0; col < x.length - 1; col++) {
        const w = (x[col+1] - x[col]) * 20;
        const h = (y[row+1] - y[row]) * 20;
        const mount = row % 2 === 0 && col % 2 === 0;
        const rect = `<rect width="${w - 1.6}" height="${h - 1.6}" rx="2"`;
        face += `<g transform="translate(${x[col]*20+.8} ${y[row]*20+.8})">
          ${rect} fill="${mount ? '#ff743a' : '#e7e7df'}"/>
          ${mount ? '<circle cx="9.2" cy="9.2" r="3" fill="#252921"/>' : rect + ' fill="url(#slots)"/>'}
        </g>`;
      }
    }
    for (const cx of x) for (const cy of y) {
      face += `<circle cx="${20*cx}" cy="${20*cy}" r="3.25" fill="#222620" stroke="white" stroke-width="1.4"/>`;
    }
    byId('face').innerHTML = face + '</g>';

    let back = `${frame}
      <g transform="translate(40 40)">
        <rect width="500" height="300" fill="#303632" stroke="#a3ada1" rx="5"/>`;
    for (const cx of mountX.slice(1,-1)) back += `<path d="M${cx*20} 0v300" stroke="#879187" stroke-dasharray="4 6"/>`;
    back += '<path d="M0 140h500" stroke="#879187" stroke-dasharray="4 6"/>';
    for (const cx of mountX) for (const cy of mountY) {
      back += `<g transform="translate(${cx*20} ${cy*20})">
        <circle r="10" fill="#ff7538" stroke="#ffb583" stroke-width="2"/>
        <circle r="4" fill="#242822"/></g>`;
    }
    byId('rear').innerHTML = back + '</g>';
  }

  function show(index, focus = false) {
    selected = index;
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === index));
      byId(tab.getAttribute('aria-controls')).hidden = i !== index;
    });
    if (focus) tabs[index].focus({ preventScroll: true });
    credit.textContent = index === 0
      ? (en ? 'Illustrative image. Accessories are separate.' : 'Imagem ilustrativa. Acessórios à parte.')
      : (en ? 'Sample project · Standard · Normal mounting density' : 'Exemplo · Standard · Densidade normal de fixação');
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(i));
    tab.addEventListener('keydown', event => {
      const positions = { ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1 };
      if (!Object.hasOwn(positions, event.key)) return;
      event.preventDefault();
      show(positions[event.key], true);
    });
  });
  document.querySelectorAll('[data-preview]').forEach(link => {
    link.addEventListener('click', () => {
      show(tabs.findIndex(tab => tab.getAttribute('aria-controls') === link.dataset.preview), true);
    });
  });

  const translated = [];
  for (const [source, attribute] of [['data-en',null], ['data-label-en','aria-label'], ['data-alt-en','alt']]) {
    document.querySelectorAll('[' + source + ']').forEach(node => translated.push({
      node, attribute, pt:attribute ? node.getAttribute(attribute) : node.textContent, en:node.getAttribute(source)
    }));
  }
  const description = document.querySelector('meta[name=description]');
  const ptDescription = description.content;
  const ptTitle = document.title;

  function readLanguage() {
    try { return localStorage.getItem('skadis-lang') === 'en'; }
    catch { return false; }
  }
  let en = readLanguage();
  function translate() {
    document.documentElement.lang = en ? 'en' : 'pt-BR';
    document.title = en ? 'SKÅDIS 3.0 · 3D printing planner' : ptTitle;
    description.content = en ? 'Plan your SKÅDIS Modular 3.0 board, find the mounting points and see the parts to print in each 3MF file.' : ptDescription;
    for (const item of translated) {
      const value = en ? item.en : item.pt;
      if (item.attribute) item.node.setAttribute(item.attribute, value);
      else item.node.textContent = value;
    }
    if (PIX_KEY || PIX_LINK || PIX_QR_IMAGE) {
      byId('pix-info').textContent = en ? 'Choose your donation amount in your banking app.' : 'Escolha o valor da contribuição no aplicativo do seu banco.';
    }
    show(selected);
    window.SKADISAccount?.refreshLanguage?.();
  }
  language.addEventListener('click', () => {
    en = !en;
    try { localStorage.setItem('skadis-lang', en ? 'en' : 'pt'); } catch {}
    translate();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { en = readLanguage(); translate(); }
  });
  window.addEventListener('storage', event => {
    if (event.key === 'skadis-lang') { en = event.newValue === 'en'; translate(); }
  });

  const keyField = byId('pix-key');
  const status = byId('copy-status');
  const payloadField = byId('pix-payload');
  const payloadStatus = byId('paste-status');
  if (PIX_KEY) {
    keyField.value = PIX_KEY;
    byId('pix-data').hidden = false;
  }
  if (PIX_QR_IMAGE) {
    byId('pix-image').src = PIX_QR_IMAGE;
    byId('pix-image').hidden = false;
  }
  if (PIX_COPY_PASTE) {
    payloadField.value = PIX_COPY_PASTE;
    byId('pix-copy-data').hidden = false;
  }
  if (PIX_LINK) {
    byId('pay-link').href = PIX_LINK;
    byId('pay-link').hidden = false;
  }
  function openPix(event) {
    event.preventDefault();
    status.textContent = '';
    payloadStatus.textContent = '';
    pix.showModal();
  }
  byId('donate').addEventListener('click', openPix);
  byId('nav-donate').addEventListener('click', openPix);
  pix.addEventListener('click', event => {
    if (event.target !== pix) return;
    const box = pix.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) pix.close();
  });
  byId('copy').addEventListener('click', async () => {
    if (!PIX_KEY) return;
    try {
      await navigator.clipboard.writeText(PIX_KEY);
      status.textContent = en ? 'Pix key copied.' : 'Chave Pix copiada.';
    } catch {
      keyField.focus();
      keyField.select();
      status.textContent = en ? 'Copy the selected key manually.' : 'Copie a chave selecionada manualmente.';
    }
  });
  byId('copy-paste').addEventListener('click', async () => {
    if (!PIX_COPY_PASTE) return;
    try {
      await navigator.clipboard.writeText(PIX_COPY_PASTE);
      payloadStatus.textContent = en ? 'Pix code copied.' : 'Pix Copia e Cola copiado.';
    } catch {
      payloadField.focus();
      payloadField.select();
      payloadStatus.textContent = en ? 'Select and copy the Pix code.' : 'Selecione e copie o código Pix.';
    }
  });

  // Reveal sections as they enter view; keep content visible if motion is reduced.
  const motionOff = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll('.lead, .gallery, .guide-title, .steps > li, .step-art, .model-copy, .sizes, .sizes tbody tr, .support > *');
  if (!motionOff && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('motion-ready');
    revealTargets.forEach((node, index) => {
      node.classList.add('scroll-reveal');
      if (node.matches('.steps > li')) node.style.setProperty('--reveal-delay', `${(index % 3) * 90}ms`);
    });
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -7% 0px' });
    revealTargets.forEach(node => observer.observe(node));
  }

  // Subtle image parallax, disabled on small screens and for reduced motion.
  const parallaxImage = document.querySelector('.hero-photo');
  const stepArts = Array.from(document.querySelectorAll('.step-art'));
  let scrollFrame = 0;
  function updateScrollEffects() {
    scrollFrame = 0;
    const y = window.scrollY || 0;
    document.body.classList.toggle('has-scrolled', y > 12);
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    document.documentElement.style.setProperty('--scroll-progress', `${scrollable > 0 ? (y / scrollable) * 100 : 0}%`);
    if (!motionOff) {
      for (const art of stepArts) {
        const box = art.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) continue;
        const drift = Math.max(-15, Math.min(15, (window.innerHeight * .52 - box.top) * -.035));
        art.style.setProperty('--dots-y', `${drift.toFixed(1)}px`);
      }
    }
    if (!parallaxImage || motionOff || window.innerWidth < 781) return;
    const box = parallaxImage.closest('.viewer').getBoundingClientRect();
    const travel = Math.max(-16, Math.min(16, (window.innerHeight * .45 - box.top) * -.028));
    parallaxImage.style.setProperty('--parallax-y', `${travel.toFixed(1)}px`);
  }
  function requestScrollEffects() {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollEffects);
  }
  window.addEventListener('scroll', requestScrollEffects, { passive: true });
  window.addEventListener('resize', requestScrollEffects, { passive: true });
  requestScrollEffects();

  renderExample();
  translate();
})();

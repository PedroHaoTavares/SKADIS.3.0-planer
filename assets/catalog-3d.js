// Prévias STL em linha. O buffer de profundidade é reutilizado entre os cartões.
(() => {
  'use strict';

  const catalogs = [...document.querySelectorAll('#catc, #print-progress, #mount-hover, #board-hover, [data-mesh-catalog]')];
  if (!catalogs.length) return;

  const meshes = new Map();
  const base = new URL('meshes/', document.currentScript.src);
  const tr = (pt, en) => document.documentElement.lang.startsWith('pt') ? pt : en;
  const hints = () => tr('Arraste ou use as setas para girar. Clique para ampliar.',
    'Drag or use the arrow keys to rotate. Click to enlarge.');

  async function readMesh(path) {
    const tag = document.createElement('script');
    tag.src = new URL(path.replace(/^models\//, '').replace(/\.stl$/, '.js'), base);
    try {
      await new Promise((resolve, reject) => {
        tag.onload = resolve;
        tag.onerror = reject;
        document.head.append(tag);
      });
      const bytes = Uint8Array.from(atob(tag.dataset.mesh), c => c.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const data = new Float32Array(await new Response(stream).arrayBuffer());
      if (!data.length || data.length % 9 !== 0) throw Error('Invalid STL preview');

      // Centraliza os três eixos e normaliza o raio para girar sem cortar a malha.
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i++) {
        min[i % 3] = Math.min(min[i % 3], data[i]);
        max[i % 3] = Math.max(max[i % 3], data[i]);
      }
      let radius = 0;
      for (let i = 0; i < data.length; i++) {
        data[i] -= (min[i % 3] + max[i % 3]) / 2;
        if (i % 3 === 2) radius = Math.max(radius, Math.hypot(data[i-2], data[i-1], data[i]));
      }
      if (!(radius > 0)) throw Error('Invalid mesh bounds');
      for (let i = 0; i < data.length; i++) data[i] /= radius;
      return data;
    } finally {
      tag.remove();
    }
  }

  // Projeta em perspectiva ortográfica e rasteriza as faces visíveis com
  // interpolação de profundidade. A memória compartilhada evita um contexto gráfico por modelo.
  let projected = new Float32Array(0), depth = new Float32Array(0);
  function draw(view) {
    const { canvas, data, pitch, yaw, zoom, color } = view;
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    const frame = ctx.createImageData(w, h);
    const rgba = frame.data;
    if (depth.length < w * h) depth = new Float32Array(w * h);
    if (projected.length < data.length) projected = new Float32Array(data.length);
    depth.fill(-Infinity, 0, w * h);

    const sx = Math.sin(pitch), cx = Math.cos(pitch);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const sz = Math.sin(-0.39), cz = Math.cos(-0.39);
    const scale = 0.47 * Math.min(w, h) * zoom;
    for (let i = 0; i < data.length; i += 3) {
      const x = (data[i] * cz - data[i+1] * sz) * scale;
      const y = (data[i] * sz + data[i+1] * cz) * scale;
      const z = data[i+2] * scale;
      const tilted = y * sx + z * cx;
      projected[i]   = w / 2 + x * cy + tilted * sy;
      projected[i+1] = h / 2 + y * cx - z * sx;
      projected[i+2] = tilted * cy - x * sy;
    }

    for (let i = 0; i < data.length; i += 9) {
      const ax = projected[i], ay = projected[i+1], az = projected[i+2];
      const bx = projected[i+3], by = projected[i+4], bz = projected[i+5];
      const cx = projected[i+6], cy = projected[i+7], cz = projected[i+8];
      const ux = bx-ax, uy = by-ay, uz = bz-az;
      const vx = cx-ax, vy = cy-ay, vz = cz-az;
      const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
      if (nz <= 0) continue;
      const left = Math.max(0, Math.ceil(Math.min(ax,bx,cx)));
      const right = Math.min(w-1, Math.floor(Math.max(ax,bx,cx)));
      const bottom = Math.max(0, Math.ceil(Math.min(ay,by,cy)));
      const top = Math.min(h-1, Math.floor(Math.max(ay,by,cy)));
      const diffuse = (-0.44*nx + 0.56*ny + 0.70*nz) / Math.sqrt(nx*nx+ny*ny+nz*nz);
      const light = 0.48 + 0.55*Math.max(0, diffuse) + 0.18*Math.min(0, diffuse);
      for (let y = bottom; y <= top; y++) {
        let u = (left-ax)*vy - (y-ay)*vx;
        let v = (y-ay)*ux - (left-ax)*uy;
        let index = (h-1-y)*w + left;
        for (let x = left; x <= right; x++, u += vy, v -= uy, index++) {
          if (u < 0 || v < 0 || u+v > nz) continue;
          const z = az + (u*uz + v*vz)/nz;
          if (z <= depth[index]) continue;
          depth[index] = z;
          const offset = 4*index;
          const tone = light * (0.89 + 0.18*y/h);
          rgba[offset] = color[0]*tone;
          rgba[offset+1] = color[1]*tone;
          rgba[offset+2] = color[2]*tone;
          rgba[offset+3] = 255;
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
  }


  // Os entalhes dos conectores ficam mais fáceis de distinguir pela parte traseira.
  const initial = name => ({ pitch: name.startsWith('Conector') ? Math.PI - 0.72 : -0.62, yaw: 0.16, zoom: 1 });
  window.SKADIS3D = {
    async render(path, canvas, name = '') {
      const modelPath = decodeURI(path);
      if (!window.MODEL_PRINT_ESTIMATES?.[modelPath]) throw Error('No local mesh for preview');
      if (!meshes.has(modelPath)) meshes.set(modelPath, readMesh(modelPath));
      const data = await meshes.get(modelPath);
      const modelName = name || modelPath.split('/').pop();
      const color = /espaçador/i.test(modelName) ? [240,168,76] :
        /suporte|conector/i.test(modelName) ? [83,184,162] : [108,163,214];
      draw({ canvas, data, color, name:modelName, ...initial(modelName) });
    },
  };
  const actions = {
    ArrowLeft: view => view.yaw -= 0.3,
    ArrowRight: view => view.yaw += 0.3,
    ArrowUp: view => view.pitch -= 0.3,
    ArrowDown: view => view.pitch += 0.3,
    Home: view => Object.assign(view, initial(view.name)),
    '+': view => view.zoom = Math.min(4, view.zoom * 1.2),
    '-': view => view.zoom = Math.max(0.5, view.zoom / 1.2)
  };

  function interactive(surface, view, expand) {
    const canvas = view.canvas;
    let start, moved = false, pending = false;
    function repaint() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        if (canvas.isConnected) draw(view);
      });
    }
    function move(key) {
      if (!Object.hasOwn(actions, key)) return;
      actions[key](view);
      repaint();
    }
    surface.onkeydown = event => {
      if (!Object.hasOwn(actions, event.key) || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      move(event.key);
    };
    surface.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      surface.setPointerCapture(event.pointerId);
      start = { x: event.clientX, y: event.clientY, pitch: view.pitch, yaw: view.yaw };
      moved = false;
    };
    surface.onpointermove = event => {
      if (!start || !event.isPrimary) return;
      const dx = event.clientX-start.x, dy = event.clientY-start.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      const factor = Math.PI / Math.max(100, canvas.clientWidth);
      view.yaw = start.yaw + dx*factor;
      view.pitch = start.pitch + dy*factor;
      repaint();
    };
    surface.onlostpointercapture = () => { start = null; };
    if (expand) surface.onclick = event => {
      if (event.detail === 0 || !moved) expand();
    };
    return move;
  }

  function enlarge(card, name, link) {
    const dlg = document.createElement('dialog');
    dlg.className = 'model-dialog';
    dlg.setAttribute('aria-labelledby', 'model-title');
    dlg.innerHTML = `
      <div class="model-head"><h2 id="model-title"></h2>
        <button type="button" autofocus aria-label="${tr('Fechar','Close')}">×</button></div>
      <canvas width="1100" height="1100" tabindex="0" role="img" aria-describedby="model-tip"></canvas>
      <p id="model-tip">${tr('Arraste ou use as setas para girar. Use + e − para ajustar o zoom.',
        'Drag or use the arrow keys to rotate. Use + and − to zoom.')}</p>
      <div class="model-controls"></div>`;
    dlg.querySelector('h2').textContent = name;
    dlg.querySelector('button').onclick = () => dlg.close();
    dlg.onclick = event => {
      if (event.target === dlg) {
        const b = dlg.getBoundingClientRect();
        if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dlg.close();
      }
    };
    dlg.onclose = () => dlg.remove();
    const canvas = dlg.querySelector('canvas');
    canvas.setAttribute('aria-label', name);
    const view = { ...card, canvas };
    const move = interactive(canvas, view);
    dlg.onkeydown = event => {
      event.stopPropagation();
      if (event.target !== canvas) canvas.onkeydown(event);
    };
    canvas.onwheel = event => {
      if (event.ctrlKey) return;
      event.preventDefault();
      move(event.deltaY < 0 ? '+' : '-');
    };
    const controls = dlg.querySelector('.model-controls');
    for (const [key, label, title] of [
      ['ArrowLeft','←',tr('Girar à esquerda','Rotate left')],
      ['ArrowUp','↑',tr('Girar para cima','Rotate up')],
      ['ArrowDown','↓',tr('Girar para baixo','Rotate down')],
      ['ArrowRight','→',tr('Girar à direita','Rotate right')],
      ['-','−',tr('Afastar','Zoom out')], ['+','+',tr('Aproximar','Zoom in')],
      ['Home','↺',tr('Restaurar vista','Reset view')]
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.title = title;
      button.setAttribute('aria-label', title);
      button.onclick = () => move(key);
      controls.append(button);
    }
    controls.append(link.cloneNode(true));
    document.body.append(dlg);
    dlg.showModal();
    draw(view);
  }

  function fallback(slot, failed = false) {
    const note = document.createElement('span');
    note.className = 'model-note';
    note.textContent = failed ? tr('Prévia 3D indisponível','3D preview unavailable')
      : tr('Esquema · sem STL local','Diagram · no local STL');
    if (slot.closest('[data-mesh-catalog]')) slot.replaceChildren(note);
    else slot.append(note);
  }

  async function load(slot) {
    const link = slot.closest('.pc').querySelector('.pcp a[download]');
    const path = decodeURI(link.getAttribute('href'));
    const name = path.split('/').pop();
    try {
      if (!meshes.has(path)) meshes.set(path, readMesh(path));
      const data = await meshes.get(path);
      if (!slot.isConnected) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'model-preview';
      button.setAttribute('aria-haspopup','dialog');
      button.title = hints();
      button.setAttribute('aria-label', name + ' · 3D. ' + hints());
      button.innerHTML = '<canvas width="360" height="360" aria-hidden="true"></canvas><span aria-hidden="true">3D ↗</span>';
      const canvas = button.querySelector('canvas');
      const color = name.startsWith('Espaçador') ? [240,168,76] :
        name.startsWith('Suporte') || name.startsWith('Conector') ? [83,184,162] : [108,163,214];
      const view = { canvas, data, color, name, ...initial(name) };
      draw(view);
      interactive(button, view, () => enlarge(view, name, link));
      slot.replaceChildren(button);
    } catch {
      meshes.delete(path);
      fallback(slot, true);
    }
  }

  const lazy = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      lazy.unobserve(entry.target);
      if (entry.target.isConnected) load(entry.target);
    }
  });

  function attach(catalog) {
    for (const slot of catalog.querySelectorAll('.pc .pcw')) {
      if (slot.dataset.meshAttached) continue;
      slot.dataset.meshAttached = 'true';
      const link = slot.closest('.pc').querySelector('.pcp a[download]');
      const path = link?.getAttribute('href');
      if (!path || !Object.hasOwn(window.MODEL_PRINT_ESTIMATES || {}, decodeURI(path))) {
        fallback(slot);
      } else if (!window.DecompressionStream || !window.HTMLDialogElement) {
        fallback(slot, true);
      } else if (lazy) {
        lazy.observe(slot);
      } else {
        load(slot);
      }
    }
  }

  for (const catalog of catalogs) {
    new MutationObserver(() => attach(catalog)).observe(catalog, { childList: true, subtree: true });
    attach(catalog);
  }
})();

(() => {
  'use strict';

  const main = document.querySelector('[data-workspace]');
  const isStock = main.dataset.workspace === 'stock';
  const el = id => document.getElementById(id);
  const maxQuantity = 2147483647;

  let lang = 'pt';
  try {
    lang = localStorage.getItem('skadis-lang') === 'en' ? 'en' : 'pt';
    document.documentElement.dataset.theme = localStorage.getItem('skadis-theme') === 'dark' ? 'dark' : 'light';
  } catch {}
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  const text = (pt, en) => lang === 'en' ? en : pt;
  const number = new Intl.NumberFormat(document.documentElement.lang);
  const copy = {
    navigation: ['Navegação principal', 'Main navigation'],
    planner: ['Planejador', 'Planner'],
    projects: ['Projetos', 'Projects'],
    stock: ['Estoque', 'Inventory'],
    planPanel: ['Planejar painel', 'Plan a board'],
    projectIntro: ['Veja as peças de cada painel, o que seu estoque cobre e o que falta imprimir.', 'See the parts for each board, what you have, and what you still need to print.'],
    viewProjects: ['Ver projetos', 'View projects'],
    stockIntro: ['Registre as peças disponíveis para reaproveitá-las nos seus projetos.', 'Register the parts you already have and use them in your projects.'],
    loadingTitle: ['Carregando sua conta', 'Loading your account'],
    email: ['E-mail', 'Email'],
    sendLink: ['Enviar link de acesso', 'Send sign-in link'],
    accountLink: ['Abrir o planejador', 'Open planner'],
    retry: ['Tentar novamente', 'Try again'],
    myProjects: ['Meus projetos', 'My projects'],
    filterProjects: ['Filtrar projetos', 'Filter projects'],
    allProjects: ['Todos', 'All'],
    planned: ['Planejados', 'Planned'],
    completed: ['Concluídos', 'Completed'],
    manageStock: ['Gerenciar estoque', 'Manage inventory'],
    finishProject: ['Concluir projeto', 'Complete project'],
    cancel: ['Cancelar', 'Cancel'],
    deductStock: ['Concluir e baixar estoque', 'Complete and deduct inventory'],
    registerPart: ['Cadastrar peça', 'Register a part'],
    partFamily: ['Categoria', 'Category'],
    part: ['Peça', 'Part'],
    quantity: ['Quantidade', 'Quantity'],
    addPart: ['Adicionar ao estoque', 'Add to inventory'],
    myStock: ['Minhas peças', 'My parts'],
    searchStock: ['Pesquisar no estoque', 'Search inventory'],
  };
  const tr = key => text(...copy[key]);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);

  document.title = tr(main.dataset.workspace) + ' · SKÅDIS';
  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = tr(node.dataset.copy); });
  document.querySelectorAll('[data-label]').forEach(node => node.setAttribute('aria-label', tr(node.dataset.label)));
  document.querySelectorAll('[data-placeholder]').forEach(node => { node.placeholder = tr(node.dataset.placeholder); });

  const catalog = new Map();
  const families = new Map([
    ['std', text('Módulos centrais', 'Center modules')],
    ['topbot', text('Módulos superiores e inferiores', 'Top and bottom modules')],
    ['side', text('Módulos laterais', 'Side modules')],
    ['corner', text('Cantos', 'Corners')],
    ['mount', text('Suportes e espaçadores', 'Brackets and spacers')],
    ['conn', text('Conectores', 'Connectors')],
  ]);

  function addPart(family, key, name, model, size = null) {
    catalog.set(key, { family, key, name, model, size });
  }

  function modulePath(role, w, h) {
    const size = w + 'x' + h;
    if (w <= 160 && h <= 160) {
      const suffix = { topbot: ' TOP BOTTOM', side: ' LEFT RIGHT' }[role] ||
        (w === 40 && h >= 120 ? ' MID' : '');
      return 'models/Mini/' + size + suffix + '.stl';
    }
    const suffix = { topbot: ' UP-DOWN', side: ' LEFT-RIGTH' }[role] ||
      (w === 40 || h === 40 ? ' MID' : '');
    return 'models/Standard/' + size + suffix + '.stl';
  }

  function addModule(role, w, h, label) {
    const name = label + ' · ' + w + ' × ' + h + ' mm';
    addPart(role, ['module', role, w + 'x' + h].join(':'), name, modulePath(role, w, h), [w, h]);
  }

  for (let w = 40; w <= 320; w += 40) {
    for (let h = 40; h <= 320; h += 40) addModule('std', w, h, text('Módulo central', 'Center module'));
    addModule('topbot', w, 40, text('Módulo superior/inferior', 'Top/bottom module'));
    addModule('side', 40, w, text('Módulo lateral', 'Side module'));
  }
  addPart('corner', 'module:corner:left', text('Canto esquerdo · 40 × 40 mm', 'Left corner · 40 × 40 mm'), 'models/Mini/40x40 EDGE.stl', [40, 40]);
  addPart('corner', 'module:corner:right', text('Canto direito · 40 × 40 mm', 'Right corner · 40 × 40 mm'), null, [40, 40]);

  const mountData = [
    ['corner', text('canto', 'corner'), 'Suporte de Canto', 'Espaçador de Canto'],
    ['side', text('lateral', 'side'), 'Suportes Laterais', 'Espaçador Lateral-Superior-Inferior'],
    ['topbot', text('superior/inferior', 'top/bottom'), 'Suportes Superiores e Inferiores', 'Espaçador Lateral-Superior-Inferior'],
    ['mid', text('central', 'center'), 'Suporte Central', 'Espaçador Central'],
  ];
  const connectorPath = name => 'models/Conectors/' + name + '.stl';
  for (const [key, label, bracket, spacer] of mountData) {
    addPart('mount', 'mount:bracket:' + key, text('Suporte', 'Bracket') + ' · ' + label, connectorPath(bracket));
    addPart('mount', 'mount:spacer:' + key, text('Espaçador', 'Spacer') + ' · ' + label, connectorPath(spacer));
  }
  addPart('conn', 'connector:20x20', text('Conector · 20 × 20 mm', 'Connector · 20 × 20 mm'), connectorPath('Conector 20x20'), [20, 20]);

  const config = window.SKADIS_SUPABASE_CONFIG;
  const gate = el('workspace-gate');
  const content = el('workspace-content');
  const loginForm = el('workspace-login');
  let client;
  let userId;
  let stock = [];
  let projects = [];
  let currentFilter = 'all';
  let pendingProject;
  let loadVersion = 0;
  let observedUser;

  function showGate(title, detail, mode) {
    gate.hidden = false;
    content.hidden = true;
    el('gate-title').textContent = title;
    el('gate-description').textContent = detail;
    loginForm.hidden = mode !== 'login';
    el('gate-account').hidden = mode !== 'premium' && mode !== 'login';
    el('gate-retry').hidden = mode !== 'error' || !client;
  }

  function loadError() {
    showGate(
      text('Dados indisponíveis', 'Data unavailable'),
      text('Não foi possível carregar sua conta. Tente novamente.', 'Your account could not be loaded. Please try again.'),
      'error',
    );
  }

  async function loadAccount({ retainContent = false } = {}) {
    const version = ++loadVersion;
    if (!retainContent) showGate(tr('loadingTitle'), '', 'loading');
    try {
      const { data, error: sessionError } = await client.auth.getSession();
      if (version !== loadVersion) return;
      if (sessionError) throw sessionError;
      if (!data.session) {
        userId = null;
        stock = [];
        projects = [];
        showGate(text('Entre com sua conta Premium', 'Sign in to your Premium account'),
          text('O link de acesso abre o planejador. Use o menu para voltar aqui.', 'The sign-in link opens the planner. Use the menu to return here.'), 'login');
        return;
      }

      const { data: premium, error } = await client.rpc('has_active_premium');
      if (version !== loadVersion) return;
      if (error) throw error;
      if (premium !== true) {
        userId = null;
        stock = [];
        projects = [];
        showGate(text('Recurso Premium', 'Premium feature'),
          text('Confira o plano da sua conta no menu do planejador.', 'Check your account plan in the planner menu.'), 'premium');
        return;
      }

      const stockQuery = client.from('inventory_items').select('part_key,name,quantity,updated_at').order('part_key');
      const projectsQuery = isStock ? Promise.resolve({ data: [] }) : client.from('projects')
        .select('id,title,plan_data,required_parts,status,inventory_consumed').order('updated_at', { ascending: false });
      const [inventory, plans] = await Promise.all([stockQuery, projectsQuery]);
      if (version !== loadVersion) return;
      if (inventory.error || plans.error) throw inventory.error || plans.error;

      userId = data.session.user.id;
      stock = inventory.data;
      projects = plans.data;
      gate.hidden = true;
      content.hidden = false;
      if (isStock) {
        renderOptions();
        renderStock();
      } else {
        renderProjects();
      }
    } catch {
      if (version === loadVersion) loadError();
    }
  }

  async function sendLogin(event) {
    event.preventDefault();
    const button = loginForm.querySelector('button');
    button.disabled = true;
    try {
      const email = loginForm.elements.email.value.trim();
      const emailRedirectTo = new URL('planner.html', location.href).href;
      const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo, data: { language: lang } } });
      if (error) throw error;
      el('gate-description').textContent = text('Enviamos o link de acesso. Confira seu e-mail.', 'We sent a sign-in link. Check your email.');
    } catch {
      el('gate-description').textContent = text('Não foi possível enviar o link. Tente novamente.', 'The link could not be sent. Please try again.');
    } finally {
      button.disabled = false;
    }
  }

  function renderOptions() {
    const family = el('part-family').value;
    const selected = el('inventory-catalog').value;
    const stocked = new Set(stock.map(row => row.part_key));
    const available = [...catalog.values()].filter(part => !stocked.has(part.key));
    el('part-family').innerHTML = [...families.entries()]
      .filter(([id]) => available.some(part => part.family === id))
      .map(([id, name]) => '<option value="' + id + '">' + escape(name) + '</option>').join('');
    if ([...el('part-family').options].some(option => option.value === family)) el('part-family').value = family;
    const choices = available.filter(part => part.family === el('part-family').value);
    el('inventory-catalog').innerHTML = choices
      .map(part => '<option value="' + escape(part.key) + '">' + escape(part.name) + '</option>').join('');
    if (choices.some(part => part.key === selected)) el('inventory-catalog').value = selected;
    el('add-inventory').querySelector('button').disabled = !choices.length;
    renderPreview();
  }

  function schematic(part) {
    const [width, height] = part.size || [40, 40];
    const scale = 134 / Math.max(width, height);
    const x = scale * width;
    const y = scale * height;
    const delta = part.key.endsWith(':right') ? ' is-right-corner' : '';
    return '<div class="stock-preview-placeholder">' +
      '<div class="stock-outline' + delta + '" aria-hidden="true" style="width:' + x + 'px;height:' + y + 'px"></div>' +
      '<strong>' + width + ' × ' + height + ' mm</strong><span class="model-note">' +
      text('Prévia esquemática · sem STL local', 'Schematic preview · no local STL') + '</span></div>';
  }

  function renderPreview() {
    const part = catalog.get(el('inventory-catalog').value);
    const preview = el('stock-preview');
    if (!part) {
      preview.innerHTML = '<p class="stock-empty">' + text('Todos os tipos já foram cadastrados.', 'All part types have been registered.') + '</p>';
      return;
    }
    if (!Object.hasOwn(window.MODEL_PRINT_ESTIMATES || {}, part.model || '')) {
      preview.innerHTML = '<div class="pc"><div class="stock-schematic">' + schematic(part) + '</div><strong>' + escape(part.name) + '</strong></div>';
      return;
    }
    const url = escape(encodeURI(part.model));
    preview.innerHTML = '<div class="pc"><div class="pcw"><span class="model-note">' +
      text('Carregando modelo 3D…', 'Loading 3D model…') + '</span></div><strong>' + escape(part.name) +
      '</strong><div class="pcp"><a href="' + url + '" download>' + text('Baixar STL', 'Download STL') + '</a></div></div>';
  }

  function stockName(row) {
    return catalog.get(row.part_key)?.name || row.name;
  }

  function renderStock() {
    const query = el('stock-search').value.trim().toLocaleLowerCase(lang);
    const available = stock.filter(row => stockName(row).toLocaleLowerCase(lang).includes(query))
      .sort((a, b) => stockName(a).localeCompare(stockName(b), lang, { numeric: true }));
    const total = number.format(stock.reduce((count, row) => count + row.quantity, 0));
    el('stock-summary').textContent = text(
      number.format(stock.length) + ' tipos cadastrados · ' + total + ' unidades disponíveis',
      number.format(stock.length) + ' registered types · ' + total + ' units available',
    );

    el('inventory-list').innerHTML = available.map(row => {
      const name = escape(stockName(row));
      return '<form class="workspace-stock-row" data-stock-row="' + escape(row.part_key) + '">' +
        '<div><strong>' + name + '</strong><small>' + text('Em estoque', 'In stock') + '</small></div>' +
        '<input type="number" name="quantity" aria-label="' + escape(tr('quantity')) + ' · ' + name +
        '" min="0" max="' + maxQuantity + '" step="1" inputmode="numeric" value="' + row.quantity + '" required>' +
        '<button class="workspace-action" type="submit" disabled>' + text('Salvar', 'Save') + '</button></form>';
    }).join('') || '<p class="stock-empty">' + (stock.length
      ? text('Nenhuma peça encontrada.', 'No matching parts.')
      : text('Cadastre sua primeira peça acima.', 'Register your first part above.')) + '</p>';
  }

  async function registerPart(event) {
    event.preventDefault();
    const part = catalog.get(el('inventory-catalog').value);
    const quantity = el('inventory-quantity').valueAsNumber;
    if (!part || !userId || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return;
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      const { data, error } = await client.from('inventory_items')
        .insert({ user_id: userId, part_key: part.key, name: part.name, quantity })
        .select('part_key,name,quantity,updated_at').single();
      if (error?.code === '23505') {
        el('add-feedback').textContent = text('Esta peça já está no estoque. Atualizamos a lista.', 'This part is already in inventory. The list has been refreshed.');
        await loadAccount({ retainContent: true });
      } else if (error) {
        throw error;
      } else {
        stock.push(data);
        el('add-feedback').textContent = text('Peça cadastrada.', 'Part registered.');
        el('inventory-quantity').value = 1;
        renderOptions();
        renderStock();
      }
    } catch {
      el('add-feedback').textContent = text('Não foi possível cadastrar a peça. Tente novamente.', 'The part could not be registered. Please try again.');
    } finally {
      button.disabled = !el('inventory-catalog').value;
    }
  }

  async function updateStock(event) {
    if (!event.target.matches('[data-stock-row]')) return;
    event.preventDefault();
    const form = event.target;
    const row = stock.find(item => item.part_key === form.dataset.stockRow);
    const quantity = form.elements.quantity.valueAsNumber;
    const button = form.querySelector('button');
    if (!row || !userId || !Number.isInteger(quantity) || quantity < 0 || quantity > maxQuantity) return;
    button.disabled = true;
    form.elements.quantity.disabled = true;
    const status = el('workspace-feedback');
    try {
      const { data, error } = await client.from('inventory_items')
        .update({ quantity, updated_at: new Date().toISOString() })
        .eq('user_id', userId).eq('part_key', row.part_key).eq('updated_at', row.updated_at)
        .select('quantity,updated_at').maybeSingle();
      if (error) throw error;
      if (!data) {
        status.textContent = text('A quantidade mudou em outra aba ou projeto. Confira o valor atualizado antes de editar novamente.', 'The quantity changed in another tab or project. Check the updated value before editing.');
        await loadAccount({ retainContent: true });
        return;
      }
      Object.assign(row, data);
      status.textContent = text('Quantidade salva.', 'Quantity saved.');
      const total = number.format(stock.reduce((count, item) => count + item.quantity, 0));
      el('stock-summary').textContent = text(
        number.format(stock.length) + ' tipos cadastrados · ' + total + ' unidades disponíveis',
        number.format(stock.length) + ' registered types · ' + total + ' units available',
      );
    } catch {
      status.textContent = text('Não foi possível salvar a quantidade. Tente novamente.', 'The quantity could not be saved. Please try again.');
    } finally {
      form.elements.quantity.disabled = false;
      button.disabled = form.elements.quantity.valueAsNumber === row.quantity;
    }
  }

  function partsFor(project) {
    const completed = project.status === 'completed';
    const entries = completed
      ? (Array.isArray(project.inventory_consumed) ? project.inventory_consumed : []).map(item => [item.key, item.quantity])
      : stock.map(item => [item.part_key, item.quantity]);
    const quantities = new Map(entries.filter(([key]) => typeof key === 'string'));
    const required = Array.isArray(project.required_parts) ? project.required_parts : [];
    return required.filter(item => item && typeof item.key === 'string' && Number.isInteger(item.quantity) && item.quantity > 0)
      .map(item => {
        const fromStock = Math.min(item.quantity, quantities.get(item.key) || 0);
        return { ...item, fromStock, toPrint: item.quantity - fromStock, name: catalog.get(item.key)?.name || item.name };
      });
  }

  function renderProjects() {
    const filtered = projects.filter(project => currentFilter === 'all' || project.status === currentFilter);
    const empty = projects.length
      ? text('Nenhum projeto com este status.', 'No projects with this status.')
      : text('Abra o planejador e use “Salvar como projeto” para guardar seu primeiro painel.', 'Open the planner and choose “Save as project” to save your first board.');
    el('project-list').innerHTML = filtered.length
      ? filtered.map(renderProject).join('')
      : '<p class="workspace-card project-empty">' + empty + '</p>';
  }

  function renderProject(project) {
    const completed = project.status === 'completed';
    const parts = partsFor(project);
    const required = number.format(parts.reduce((n, part) => n + part.quantity, 0));
    const fromStock = number.format(parts.reduce((n, part) => n + part.fromStock, 0));
    const toPrint = number.format(parts.reduce((n, part) => n + part.toPrint, 0));
    const id = escape(project.id);
    const plan = project.plan_data || {};
    const variant = (plan.variant === 'mixed' ? text('Misto', 'Mixed') : String(plan.variant || '')).toUpperCase();
    const status = completed ? text('Concluído', 'Completed') : text('Planejado', 'Planned');
    const stockLabel = completed ? text('Baixadas do estoque', 'Deducted from inventory') : text('Do estoque', 'From inventory');
    const remainingLabel = completed ? text('Fora do estoque', 'Outside inventory') : text('A imprimir', 'To print');
    const stats = [[text('Total de peças', 'Total parts'), required], [stockLabel, fromStock], [remainingLabel, toPrint]];
    const summary = stats.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('');
    const headings = [tr('part'), text('Total', 'Total'), stockLabel, remainingLabel]
      .map(label => '<th scope="col">' + label + '</th>').join('');
    const rows = parts.map(part => '<tr><td>' + escape(part.name) + '</td><td>' + number.format(part.quantity) +
      '</td><td>' + number.format(part.fromStock) + '</td><td>' + number.format(part.toPrint) + '</td></tr>').join('');
    const completeAction = completed ? '' : '<button type="button" class="workspace-action is-primary" data-complete="' + id + '">' + tr('finishProject') + '</button>';
    return '<article class="workspace-card"><div class="workspace-project-heading"><div><h2>' + escape(project.title) +
      '</h2><small>' + escape(variant) + ' · ' + escape(plan.widthCm) + ' × ' + escape(plan.heightCm) +
      ' cm</small></div><span class="workspace-status" data-status="' + escape(project.status) + '">' + status +
      '</span></div><dl class="workspace-metrics">' + summary + '</dl><details><summary>' +
      text('Ver lista de peças', 'View parts list') + '</summary><div class="workspace-table-wrap"><table class="workspace-table"><thead><tr>' +
      headings + '</tr></thead><tbody>' + rows + '</tbody></table></div></details><div class="workspace-project-actions">' +
      '<button type="button" class="workspace-action" data-open-project="' + id + '">' +
      text('Abrir no planejador', 'Open in planner') + '</button>' + completeAction + '</div></article>';
  }

  function onProjectAction(event) {
    const button = event.target.closest('[data-open-project], [data-complete]');
    if (!button) return;
    const project = projects.find(item => item.id === (button.dataset.openProject || button.dataset.complete));
    if (!project) return;

    if (button.dataset.openProject) {
      try {
        sessionStorage.setItem('skadis-open-project', JSON.stringify(project.plan_data));
        location.href = 'planner.html';
      } catch {
        el('workspace-feedback').textContent = text('Não foi possível abrir o projeto neste navegador.', 'The project could not be opened in this browser.');
      }
      return;
    }

    pendingProject = project;
    const available = number.format(partsFor(project).reduce((n, part) => n + part.fromStock, 0));
    el('confirm-description').textContent = text(
      'Ao concluir “' + project.title + '”, o sistema usa as peças que estiverem disponíveis no estoque nesse momento. Pelo estoque atual, são ' + available + ' unidades. A baixa é definitiva.',
      'Completing “' + project.title + '” uses the parts in inventory at that moment. Your current inventory covers ' + available + ' units. The deduction is final.',
    );
    el('confirm-feedback').textContent = '';
    el('confirm-project').showModal();
  }

  async function completeProject(event) {
    event.preventDefault();
    if (!pendingProject) return;
    const form = event.currentTarget;
    const dialog = el('confirm-project');
    const cancel = el('cancel-complete');
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    cancel.disabled = true;
    try {
      const { data, error } = await client.rpc('complete_project', { p_project_id: pendingProject.id });
      if (error) throw error;
      for (const part of data.inventory_consumed || []) {
        const row = stock.find(item => item.part_key === part.key);
        if (row && !data.already_completed) row.quantity = Math.max(0, row.quantity - part.quantity);
      }
      Object.assign(pendingProject, { status: 'completed', inventory_consumed: data.inventory_consumed });
      pendingProject = null;
      dialog.close();
      renderProjects();
      el('workspace-feedback').textContent = text('Projeto concluído.', 'Project completed.');
      await loadAccount({ retainContent: true });
    } catch {
      el('confirm-feedback').textContent = text('Não foi possível concluir o projeto. Tente novamente.', 'The project could not be completed. Please try again.');
    } finally {
      submit.disabled = false;
      cancel.disabled = false;
    }
  }

  function bindStock() {
    el('part-family').addEventListener('change', renderOptions);
    el('inventory-catalog').addEventListener('change', renderPreview);
    el('add-inventory').addEventListener('submit', registerPart);
    el('stock-search').addEventListener('input', renderStock);
    el('inventory-list').addEventListener('submit', updateStock);
    el('inventory-list').addEventListener('input', event => {
      const form = event.target.closest('[data-stock-row]');
      if (!form) return;
      const row = stock.find(item => item.part_key === form.dataset.stockRow);
      form.querySelector('button').disabled = !event.target.validity.valid || row.quantity === event.target.valueAsNumber;
    });
  }

  function bindProjects() {
    const filters = [...document.querySelectorAll('[data-project-filter]')];
    filters.forEach(button => button.addEventListener('click', () => {
      currentFilter = button.dataset.projectFilter;
      filters.forEach(candidate => candidate.setAttribute('aria-pressed', String(button === candidate)));
      renderProjects();
    }));
    const dialog = el('confirm-project');
    el('project-list').addEventListener('click', onProjectAction);
    el('cancel-complete').addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
      if (el('cancel-complete').disabled) event.preventDefault();
    });
    el('complete-project').addEventListener('submit', completeProject);
  }

  if (!config || !window.supabase?.createClient) {
    loadError();
    return;
  }
  client = window.supabase.createClient(config.url, config.key);
  if (isStock) bindStock();
  else bindProjects();
  loginForm.addEventListener('submit', sendLogin);
  el('gate-retry').addEventListener('click', () => loadAccount());
  window.addEventListener('pageshow', event => {
    if (event.persisted) loadAccount({ retainContent: true });
  });
  client.auth.onAuthStateChange((event, session) => {
    const account = session?.user?.id || null;
    if (event === 'INITIAL_SESSION' || account !== observedUser) {
      observedUser = account;
      setTimeout(() => loadAccount(), 0);
    }
  });
})();

(() => {
  'use strict';
  const copy = {
    pt: {
      account:'Conta', signIn:'Entrar / criar conta', close:'Fechar', title:'Acesse sua conta SKÅDIS', lead:'Informe seu e-mail. Enviaremos um link seguro para entrar ou criar sua conta.',
      email:'E-mail', send:'Enviar link de acesso', sent:'Confira seu e-mail. Enviamos um link de acesso.', premium:'Acesso premium', premiumOn:'Premium ativo', premiumOff:'Conta gratuita',
      workspace:'Área de trabalho', projects:'Projetos', stock:'Estoque',
      premiumInfo:'O Premium inclui o manual detalhado e o modo Misto, com recomendações pelo volume da impressora.', upgrade:'O acesso Premium é liberado após a confirmação do pagamento. Consulte o responsável pelo projeto.',
      save:'Salvar painel atual', plans:'Meus painéis salvos', empty:'Nenhum painel salvo ainda.', saved:'Painel salvo na sua conta.', saveTitle:'Nome para este painel', logout:'Sair da conta',
      authRequired:'Entre na sua conta para salvar painéis.', error:'Não foi possível concluir. Tente novamente.', pdfError:'Não foi possível gerar o manual. Confira sua conexão e tente novamente.', remove:'Excluir', restore:'Abrir', sentTitle:'Link enviado',
    },
    en: {
      account:'Account', signIn:'Sign in / create account', close:'Close', title:'Access your SKÅDIS account', lead:'Enter your email. We will send a secure link to sign in or create your account.',
      email:'Email', send:'Send sign-in link', sent:'Check your email. We sent a sign-in link.', premium:'Premium access', premiumOn:'Premium active', premiumOff:'Free account',
      workspace:'Workspace', projects:'Projects', stock:'Inventory',
      premiumInfo:'Premium includes the detailed guide and Mixed mode with printer build volume recommendations.', upgrade:'Premium access is enabled after payment is confirmed. Contact the project owner.',
      save:'Save current board', plans:'My saved boards', empty:'No saved boards yet.', saved:'Board saved to your account.', saveTitle:'Name this board', logout:'Sign out',
      authRequired:'Sign in to save boards.', error:'Could not complete the request. Please try again.', pdfError:'Could not generate the manual. Check your connection and try again.', remove:'Delete', restore:'Open', sentTitle:'Link sent',
    },
  };
  const lang = () => document.documentElement.lang.toLowerCase().startsWith('en') ? 'en' : 'pt';
  const t = key => copy[lang()][key];
  const state = { client:null, user:null, premium:false, plans:[] };
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function makeDialog() {
    if (document.getElementById('account-dialog')) return;
    document.body.insertAdjacentHTML('beforeend', `<dialog id="account-dialog" class="account-dialog" aria-labelledby="account-title">
      <form method="dialog" class="account-top"><strong id="account-title">${t('title')}</strong><button value="close" aria-label="${t('close')}">×</button></form>
      <p class="account-lead">${t('lead')}</p>
      <form id="account-login" class="account-login"><label>${t('email')}<input type="email" name="email" required autocomplete="email" maxlength="254"></label><button class="account-primary" type="submit">${t('send')}</button><p id="account-message" aria-live="polite"></p></form>
      <section id="account-member" hidden><div class="account-user" id="account-user"></div><div class="account-premium"><strong id="account-premium-status"></strong><p>${t('premiumInfo')}</p><p id="account-premium-hint"></p></div>
        <nav class="account-workspace" aria-label="${t('workspace')}"><a href="projects.html" data-account-projects>${t('projects')}</a><a href="stock.html" data-account-stock>${t('stock')}</a></nav>
        <button id="account-save-plan" class="account-primary" type="button">${t('save')}</button><h3>${t('plans')}</h3><div id="account-plans"></div><button id="account-logout" class="account-secondary" type="button">${t('logout')}</button></section>
    </dialog>`);
    const dialog = document.getElementById('account-dialog');
    document.querySelectorAll('[data-account-open]').forEach(button => button.addEventListener('click', () => dialog.showModal()));
    document.getElementById('account-login').addEventListener('submit', sendLink);
    document.getElementById('account-save-plan').addEventListener('click', savePlan);
    document.getElementById('account-logout').addEventListener('click', async () => { await state.client.auth.signOut(); });
  }

  async function refresh() {
    const { data } = await state.client.auth.getUser();
    state.user = data.user || null;
    state.premium = false;
    state.plans = [];
    if (state.user) {
      const [premium, plans] = await Promise.all([
        state.client.rpc('has_active_premium'),
        state.client.from('saved_plans').select('id,title,plan_data,updated_at').order('updated_at',{ascending:false}),
      ]);
      state.premium = premium.data === true;
      state.plans = plans.data || [];
    }
    render();
    window.dispatchEvent(new Event('skadis:account-updated'));
  }

  function render() {
    const buttonText = state.user ? (state.premium ? t('premiumOn') : state.user.email) : t('signIn');
    document.querySelectorAll('[data-account-open]').forEach(button => {
      const label = button.querySelector('[data-account-label]') || button;
      label.textContent = buttonText;
      button.title = state.user?.email || t('account');
    });
    const login = document.getElementById('account-login');
    const member = document.getElementById('account-member');
    if (!login || !member) return;
    login.hidden = !!state.user;
    document.querySelector('#account-dialog .account-lead').hidden = !!state.user;
    member.hidden = !state.user;
    if (state.user) {
      document.getElementById('account-user').textContent = state.user.email;
      document.getElementById('account-premium-status').textContent = state.premium ? t('premiumOn') : t('premiumOff');
      document.getElementById('account-premium-hint').textContent = state.premium ? '' : t('upgrade');
      renderPlans();
    }
  }

  function renderPlans() {
    const holder = document.getElementById('account-plans');
    if (!holder) return;
    if (!state.plans.length) { holder.innerHTML = `<p class="account-empty">${t('empty')}</p>`; return; }
    holder.innerHTML = state.plans.map(plan => `<div class="account-plan"><span>${escape(plan.title)}</span><button type="button" data-open-plan="${plan.id}">${t('restore')}</button><button type="button" data-delete-plan="${plan.id}" aria-label="${t('remove')}">×</button></div>`).join('');
    holder.querySelectorAll('[data-open-plan]').forEach(button => button.addEventListener('click', () => {
      const plan = state.plans.find(item => item.id === button.dataset.openPlan);
      if (plan && typeof window.applySavedPlan === 'function') { window.applySavedPlan(plan.plan_data); document.getElementById('account-dialog').close(); }
    }));
    holder.querySelectorAll('[data-delete-plan]').forEach(button => button.addEventListener('click', async () => {
      await state.client.from('saved_plans').delete().eq('id',button.dataset.deletePlan);
      await refresh();
    }));
  }

  function refreshLanguage() {
    const dialog=document.getElementById('account-dialog');
    if(!dialog)return;
    dialog.querySelector('#account-title').textContent=t('title');
    dialog.querySelector('.account-top button').setAttribute('aria-label',t('close'));
    dialog.querySelector('.account-lead').textContent=t('lead');
    const emailLabel=dialog.querySelector('#account-login label');
    if(emailLabel?.firstChild)emailLabel.firstChild.nodeValue=t('email');
    dialog.querySelector('#account-login button[type="submit"]').textContent=t('send');
    dialog.querySelector('#account-premium-status').textContent=state.premium?t('premiumOn'):t('premiumOff');
    dialog.querySelector('.account-premium p').textContent=t('premiumInfo');
    dialog.querySelector('#account-premium-hint').textContent=state.premium?'':t('upgrade');
    dialog.querySelector('#account-save-plan').textContent=t('save');
    dialog.querySelector('#account-member h3').textContent=t('plans');
    dialog.querySelector('#account-logout').textContent=t('logout');
    dialog.querySelector('.account-workspace').setAttribute('aria-label',t('workspace'));
    dialog.querySelector('[data-account-projects]').textContent=t('projects');
    dialog.querySelector('[data-account-stock]').textContent=t('stock');
    render();
  }

  async function sendLink(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.email;
    const message = document.getElementById('account-message');
    const button = event.currentTarget.querySelector('button[type=submit]');
    if (!state.client) { message.textContent = t('error'); return; }
    button.disabled = true; message.textContent = '';
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await state.client.auth.signInWithOtp({ email: input.value.trim(), options: { emailRedirectTo: redirectTo, data: { language: lang() } } });
    message.textContent = error ? `${t('error')} ${error.message}` : t('sent');
    button.disabled = false;
  }

  async function savePlan() {
    const plan = typeof window.getPlannerSnapshot === 'function' ? window.getPlannerSnapshot() : null;
    if (!plan) return;
    const title = window.prompt(t('saveTitle'), `${plan.variant.toUpperCase()} · ${plan.widthCm} × ${plan.heightCm} cm`);
    if (!title?.trim()) return;
    const { error } = await state.client.from('saved_plans').insert({ user_id:state.user.id, title:title.trim().slice(0,100), plan_data:plan });
    if (error) { window.alert(t('error')); return; }
    await refresh();
    document.getElementById('account-dialog').close();
  }

  async function requirePremium() {
    if (!state.client) return false;
    await refresh();
    if (!state.user || !state.premium) {
      document.getElementById('account-dialog').showModal();
      return false;
    }
    return true;
  }

  async function downloadPremiumGuide(payload) {
    if (!await requirePremium()) return false;
    const { data: { session } } = await state.client.auth.getSession();
    if (!session?.access_token) {
      document.getElementById('account-dialog').showModal();
      return false;
    }

    const message = (pt, en) => lang() === 'pt' ? pt : en;
    const cfg = window.SKADIS_SUPABASE_CONFIG;
    let response;
    try {
      response = await fetch(`${cfg.url}/functions/v1/premium-guide`, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      if (error?.name === 'TimeoutError') {
        throw new Error(message('O PDF demorou para responder. Tente gerar novamente.', 'The PDF request timed out. Try generating it again.'));
      }
      throw new Error(message('Não foi possível conectar ao serviço de PDF. Tente novamente em instantes.', 'Could not connect to the PDF service. Try again in a moment.'));
    }

    if (response.status === 401) {
      throw new Error(message('Sua sessão expirou. Entre novamente na sua conta e gere o PDF.', 'Your session expired. Sign in again and generate the PDF.'));
    }
    if (response.status === 403) {
      throw new Error(message('Confira se o acesso Premium está ativo na sua conta.', 'Check that Premium access is active on your account.'));
    }
    if (response.status === 413) {
      throw new Error(message('O painel excedeu o limite de tamanho para gerar o PDF.', 'The board exceeded the PDF size limit.'));
    }
    if (response.status === 400 && lang() === 'pt' && response.headers.get('Content-Type')?.startsWith('text/plain')) {
      throw new Error((await response.text()).trim() || t('pdfError'));
    }
    if (!response.ok) throw new Error(t('pdfError'));

    const blob = await response.blob();
    if (blob.type !== 'application/pdf' || !blob.size) throw new Error(t('pdfError'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skadis-manual-${payload.variant}-${payload.widthMm}x${payload.heightMm}mm.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return true;
  }

  async function saveProject(title, plan, requiredParts) {
    if (!state.client) return 'failed';
    await refresh();
    if (!state.user || !state.premium) return 'premium_required';
    const { error } = await state.client.from('projects').insert({
      user_id:state.user.id,title:title.trim().slice(0,100),plan_data:plan,required_parts:requiredParts,
    });
    return error ? 'failed' : 'saved';
  }

  window.SKADISAccount = { requirePremium, downloadPremiumGuide, saveProject, refresh, refreshLanguage, isAvailable: () => !!state.client, isPremium: () => state.premium };

  document.addEventListener('DOMContentLoaded', () => {
    makeDialog();
    const cfg = window.SKADIS_SUPABASE_CONFIG;
    if (!cfg || !window.supabase?.createClient) { render(); return; }
    state.client = window.supabase.createClient(cfg.url,cfg.key);
    state.client.auth.onAuthStateChange(() => { queueMicrotask(refresh); });
    refresh().catch(() => render());
  });
})();

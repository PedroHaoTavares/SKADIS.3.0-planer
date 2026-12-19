(()=>{
  const cfg=window.SKADIS_SUPABASE_CONFIG;
  const gate=document.getElementById('projects-gate'),content=document.getElementById('projects-content');
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let client,user,inventory=[],projects=[];
  const msg=(id,text)=>{const el=document.getElementById(id);if(el)el.textContent=text;};
  async function init(){
    if(!cfg||!window.supabase?.createClient){gate.hidden=false;msg('project-message','Não foi possível conectar ao serviço.');return;}
    client=window.supabase.createClient(cfg.url,cfg.key);
    document.getElementById('project-login').addEventListener('submit',login);
    client.auth.onAuthStateChange(()=>setTimeout(load,0));
    await load();
  }
  async function login(e){e.preventDefault();const email=new FormData(e.currentTarget).get('email');const button=e.currentTarget.querySelector('button');button.disabled=true;
    const {error}=await client.auth.signInWithOtp({email:String(email).trim(),options:{emailRedirectTo:location.href}});
    msg('project-message',error?`Não foi possível enviar o link. ${error.message}`:'Confira seu e-mail: enviamos um link seguro.');button.disabled=false;
  }
  async function load(){
    const {data}=await client.auth.getUser();user=data.user||null;
    if(!user){gate.hidden=false;content.hidden=true;return;}
    const {data:premium,error}=await client.rpc('has_active_premium');
    if(error||premium!==true){gate.hidden=false;content.hidden=true;msg('project-message','Estoque e projetos são recursos Premium.');return;}
    const [stock,plans]=await Promise.all([
      client.from('inventory_items').select('part_key,name,quantity').order('name'),
      client.from('projects').select('id,title,plan_data,required_parts,status,inventory_consumed,created_at').order('updated_at',{ascending:false}),
    ]);
    if(stock.error||plans.error){gate.hidden=false;content.hidden=true;msg('project-message','Não foi possível carregar seus dados. Confira o acesso Premium.');return;}
    inventory=stock.data||[];projects=plans.data||[];gate.hidden=true;content.hidden=false;render();
  }
  function render(){
    renderCatalog();
    const known=new Map(inventory.map(x=>[x.part_key,x]));
    projects.forEach(p=>(p.required_parts||[]).forEach(x=>{if(!known.has(x.key))known.set(x.key,{part_key:x.key,name:x.name,quantity:0});}));
    const inv=[...known.values()].sort((a,b)=>a.name.localeCompare(b.name));
    document.getElementById('inventory-list').innerHTML=inv.length?inv.map(x=>`<label class="inventory-row"><span><strong>${esc(x.name)}</strong><small>${esc(x.part_key)}</small></span><input type="number" min="0" step="1" value="${Math.max(0,Number(x.quantity)||0)}" data-stock-key="${esc(x.part_key)}" data-stock-name="${esc(x.name)}" aria-label="Quantidade de ${esc(x.name)}"></label>`).join(''):'<p class="muted">Salve um projeto no planejador para iniciar seu catálogo de peças.</p>';
    document.getElementById('save-stock').onclick=saveStock;
    document.getElementById('project-list').innerHTML=projects.length?projects.map(p=>{
      const req=p.required_parts||[];const deficits=req.map(x=>{const have=Number(known.get(x.key)?.quantity)||0;return {...x,have,print:Math.max(0,x.quantity-have)};});
      const done=p.status==='completed';
      return `<article class="project-row"><div><strong>${esc(p.title)}</strong><small>${esc(String(p.plan_data?.variant||'').toUpperCase())} · ${esc(p.plan_data?.widthCm)} × ${esc(p.plan_data?.heightCm)} cm · ${req.length} tipos de peças</small></div><div class="project-actions"><span class="project-status${done?' done':''}">${done?'Concluído':'Planejado'}</span><button type="button" class="account-secondary" data-open-project="${esc(p.id)}">Abrir no planejador</button>${done?'':`<button type="button" class="account-primary" data-complete="${esc(p.id)}">Concluir e baixar estoque</button>`}</div><ul class="project-parts">${deficits.map(x=>`<li>${esc(x.name)}: imprimir ${x.print} de ${x.quantity} · estoque ${x.have}</li>`).join('')}</ul></article>`;
    }).join(''):'<p class="muted">Nenhum projeto ainda. Salve o painel atual pelo botão “Salvar como projeto” no planejador.</p>';
    document.querySelectorAll('[data-complete]').forEach(b=>b.onclick=()=>complete(b.dataset.complete,b));
    document.querySelectorAll('[data-open-project]').forEach(b=>b.onclick=()=>{const p=projects.find(x=>x.id===b.dataset.openProject);if(p){sessionStorage.setItem('skadis-open-project',JSON.stringify(p.plan_data));location.href='planner.html';}});
  }
  function renderCatalog(){
    const items=[];const add=(key,name)=>items.push({key,name});
    for(let w=40;w<=320;w+=40)for(let h=40;h<=320;h+=40)add(`module:std:${w}x${h}`,`Módulo padrão · ${w} × ${h} mm`);
    for(let h=80;h<=320;h+=40)add(`module:side:40x${h}`,`Módulo lateral · 40 × ${h} mm`);
    for(let w=80;w<=320;w+=40)add(`module:topbot:${w}x40`,`Módulo superior/inferior · ${w} × 40 mm`);
    add('module:corner:left','Módulo de canto · lado esquerdo');add('module:corner:right','Módulo de canto · lado direito');
    add('connector:20x20','Conector · 20 × 20 mm');
    for(const [key,name] of [['corner','canto'],['side','lateral'],['topbot','superior/inferior'],['mid','central']]){add(`mount:bracket:${key}`,`Suporte de parede · ${name}`);add(`mount:spacer:${key}`,`Espaçador · ${name}`);}
    const select=document.getElementById('inventory-catalog');
    select.innerHTML=items.filter(x=>!inventory.some(y=>y.part_key===x.key)).map(x=>`<option value="${esc(x.key)}" data-name="${esc(x.name)}">${esc(x.name)}</option>`).join('');
    document.getElementById('add-inventory').onsubmit=addInventory;
  }
  async function addInventory(e){
    e.preventDefault();const select=document.getElementById('inventory-catalog'),option=select.selectedOptions[0];if(!option)return;
    const {error}=await client.from('inventory_items').upsert({user_id:user.id,part_key:option.value,name:option.dataset.name,quantity:0},{onConflict:'user_id,part_key'});
    msg('inventory-message',error?'Não foi possível adicionar a peça.':'Peça adicionada. Informe a quantidade e salve.');if(!error)await load();
  }
  async function saveStock(){
    const button=document.getElementById('save-stock');button.disabled=true;
    const rows=[...document.querySelectorAll('[data-stock-key]')].map(i=>({user_id:user.id,part_key:i.dataset.stockKey,name:i.dataset.stockName,quantity:Math.max(0,Math.floor(Number(i.value)||0)),updated_at:new Date().toISOString()}));
    const {error}=rows.length?await client.from('inventory_items').upsert(rows,{onConflict:'user_id,part_key'}):{error:null};
    msg('inventory-message',error?'Falha ao salvar estoque. Tente novamente.':'Estoque atualizado.');button.disabled=false;if(!error)await load();
  }
  async function complete(id,button){
    if(!confirm('Concluir este projeto e descontar do estoque as peças que você já possui? Esta ação não pode ser desfeita.'))return;
    button.disabled=true;const {error}=await client.rpc('complete_project',{p_project_id:id});
    if(error){msg('inventory-message','Não foi possível concluir o projeto. Atualize a página e tente novamente.');button.disabled=false;return;}await load();
  }
  document.addEventListener('DOMContentLoaded',init);
})();

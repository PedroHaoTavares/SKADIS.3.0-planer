// Envia o plano e prévias 3D ao servidor; o PDF premium não é montado no navegador.
(() => {
  const form=document.getElementById('guide-options');
  if(!form)return;
  const status=document.getElementById('premium-guide-status');
  const language=()=>LANG==='pt';
  const message=(pt,en)=>language()?pt:en;
  const tr=()=>Object.fromEntries(new FormData(form));

  form.addEventListener('input',()=>{
    try{localStorage.setItem('skadis-guide-hardware',JSON.stringify(tr()));}catch{}
  });
  try{
    const saved=JSON.parse(localStorage.getItem('skadis-guide-hardware')||'{}');
    for(const field of form.querySelectorAll('[name]'))if(typeof saved[field.name]==='string')field.value=saved[field.name];
  }catch{}

  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!await window.SKADISAccount?.requirePremium())return;
    const button=form.querySelector('button[type="submit"]');
    button.disabled=true;
    status.textContent=message('Preparando as prévias 3D das peças…','Preparing 3D part previews…');
    try{
      const payload=window.getPremiumGuidePayload?.(tr());
      if(!payload)throw new Error(message('O plano ainda não está pronto.','The plan is not ready yet.'));
      const paths=[...new Map(payload.parts.filter(part=>part.modelPath).map(part=>[part.modelPath,part.name])).entries()];
      for(const [path,name] of paths.slice(0,30)){
        try{
          const canvas=document.createElement('canvas');canvas.width=220;canvas.height=220;
          await window.SKADIS3D.render(path,canvas,name);
          payload.images.push({path,data:canvas.toDataURL('image/jpeg',0.78)});
        }catch{}
      }
      status.textContent=message('Gerando o PDF seguro…','Generating the protected PDF…');
      const downloaded=await window.SKADISAccount.downloadPremiumGuide(payload);
      if(downloaded)status.textContent=message('Manual baixado.','Manual downloaded.');
    }catch(error){
      status.textContent=error?.message||message('Não foi possível gerar o manual.','Could not generate the manual.');
    }finally{button.disabled=false;}
  });
})();

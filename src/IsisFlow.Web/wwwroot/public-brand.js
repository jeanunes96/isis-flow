(() => {
  const defaults = Object.freeze({ schemaVersion:1, clinicId:'8e668fc1-0679-4a3a-b516-73faf61e9d16', appName:'ISIS Flow', clinicName:'ISIS VITALITÉ', preset:'rose', accent:'#9a4960', mode:'system', logoDataUrl:null, logoDarkDataUrl:null });
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !Object.hasOwn(defaults,key))) throw new Error('Campos públicos de marca inválidos.');
    const brand = {...defaults,...value};
    if (value.schemaVersion !== 1 || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.clinicId || '') || /^0+-0+-0+-0+-0+$/.test(value.clinicId)) throw new Error('Identidade pública inválida.');
    for (const [key,limit] of [['appName',60],['clinicName',120]]) if (typeof brand[key] !== 'string' || !brand[key].trim() || brand[key].length>limit || /[\x00-\x1f\x7f<>]/.test(brand[key])) throw new Error('Nome público inválido.');
    if (!['rose','blue','green','neutral'].includes(brand.preset) || !['system','light','dark'].includes(brand.mode) || !/^#[a-f0-9]{6}$/i.test(brand.accent)) throw new Error('Tema público inválido.');
    const rgb=brand.accent.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    if(1.05/(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]+.05)<4.5) throw new Error('Contraste público insuficiente.');
    for(const key of ['logoDataUrl','logoDarkDataUrl']) {
      const logo=brand[key]; if(logo==null) continue;
      if(typeof logo!=='string'||logo.length>2800000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(logo)) throw new Error('A marca pública aceita apenas PNG local.');
      const bytes=Uint8Array.from(atob(logo.slice(22)),c=>c.charCodeAt(0));
      if(bytes.length<24||bytes.length>2097152) throw new Error('Logo público inválido.');
      const view=new DataView(bytes.buffer), width=view.getUint32(16),height=view.getUint32(20);
      if(view.getUint32(0)!==0x89504e47||view.getUint32(4)!==0x0d0a1a0a||view.getUint32(12)!==0x49484452||width<1||height<1||width>2048||height>2048) throw new Error('Dimensões do logo público inválidas.');
    }
    return Object.freeze(brand);
  }
  let brand=defaults;
  try { if(window.isisPublicBrandConfig) brand=validate(window.isisPublicBrandConfig); } catch { /* Fail closed to a non-private default. */ }
  function apply() {
    window.isisBrand?.apply({...brand,scope:`public-${brand.clinicId}`});
    if(typeof document==='undefined') return;
    document.title=`${brand.appName} · ${brand.clinicName}`;
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content',brand.appName);
  }
  async function exportConfiguration(value) {
    const next=validate(value);
    if(!window.confirm('Este arquivo contém nome e logotipo para publicação na entrada do aplicativo. Não inclui pacientes. Exportar a identidade pública?')) return false;
    const url=URL.createObjectURL(new Blob([JSON.stringify(next,null,2)],{type:'application/json'}));
    try {const link=document.createElement('a');link.href=url;link.download='public-brand.json';document.body.append(link);link.click();link.remove();} finally {setTimeout(()=>URL.revokeObjectURL(url),1000);}
    return true;
  }
  window.isisPublicBrand=Object.freeze({get:()=>({...brand}),apply,validate,exportConfiguration});
  apply();
})();

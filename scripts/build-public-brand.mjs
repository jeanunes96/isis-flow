import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const input=path.resolve(process.argv[2] || 'branding/public-brand.json');
const output=path.resolve(process.argv[3] || 'src/IsisFlow.Web/wwwroot');
const source=await readFile(input,'utf8');
// This contract is flat: reject duplicate properties instead of silently keeping the last value.
const keys=[...source.matchAll(/"([^"\\]+)"\s*:/g)].map(m=>m[1]);
if(new Set(keys).size!==keys.length) throw new Error('Campos de marca repetidos.');
const sandbox={window:{},atob,Uint8Array,DataView};
vm.runInNewContext(await readFile('src/IsisFlow.Web/wwwroot/public-brand.js','utf8'),sandbox);
let brand=sandbox.window.isisPublicBrand.validate(JSON.parse(source));
await mkdir(output,{recursive:true});
const backgrounds={rose:'#faf7f5',blue:'#f5f8fc',green:'#f5f9f6',neutral:'#f7f7f8'};
if(!brand.logoDataUrl && !brand.logoDarkDataUrl && brand.appName==='ISIS Flow' && brand.preset==='rose') {
  for(const size of [192,512]) await copyFile(`src/IsisFlow.Web/wwwroot/icon-${size}.png`,path.join(output,`brand-icon-${size}.png`));
} else {
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    brand=sandbox.window.isisPublicBrand.validate(await page.evaluate(async input=>{
      const result={...input};
      for(const key of ['logoDataUrl','logoDarkDataUrl']) if(result[key]) {
        const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Não foi possível decodificar o logo público.'));image.src=result[key];});
        const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').drawImage(image,0,0);
        result[key]=canvas.toDataURL('image/png');
      }
      return result;
    },brand));
    for(const size of [192,512]) {
      const data=await page.evaluate(async({brand,size,bg})=>{
        const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
        const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);
        if(brand.logoDataUrl){const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=brand.logoDataUrl;});const scale=Math.min(size*.6/img.width,size*.6/img.height);ctx.drawImage(img,(size-img.width*scale)/2,(size-img.height*scale)/2,img.width*scale,img.height*scale);}
        else{ctx.fillStyle=brand.accent;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${size*.3}px sans-serif`;ctx.fillText(brand.appName.split(/\s+/).map(p=>p[0]).slice(0,2).join('').toUpperCase(),size/2,size/2);}
        return canvas.toDataURL('image/png').split(',')[1];
      },{brand,size,bg:backgrounds[brand.preset]});
      await writeFile(path.join(output,`brand-icon-${size}.png`),Buffer.from(data,'base64'));
    }
  } finally {await browser.close();}
}
const manifest={id:'./',name:`${brand.appName} — ${brand.clinicName}`,short_name:brand.appName,start_url:'./',scope:'./',display:'standalone',background_color:backgrounds[brand.preset],theme_color:brand.accent,lang:'pt-BR',icons:[192,512].map(size=>({src:`brand-icon-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:size===512?'any maskable':'any'}))};
await writeFile(path.join(output,'brand-manifest.webmanifest'),JSON.stringify(manifest));
await writeFile(path.join(output,'public-brand-config.js'),`window.isisPublicBrandConfig=Object.freeze(${JSON.stringify(brand).replaceAll('<','\\u003c')});\n`);
console.log('Marca pública e identidade PWA preparadas. Execute antes do dotnet publish.');

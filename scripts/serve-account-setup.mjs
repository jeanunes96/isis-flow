// Local-only password setup aid. This file is never shipped in wwwroot.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const escape=value=>value.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export async function startAccountSetup({email,project='hvfvetprmcteajibwgxq',lifetimeMs=30*60*1000}={}) {
  if(typeof email!=='string'||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)
      ||!/^[a-z]{20}$/.test(project))throw new Error('Informe um e-mail válido e um projeto autorizado.');
  const cryptoSource=await readFile(new URL('../src/IsisFlow.Infrastructure/wwwroot/account-crypto.js',import.meta.url));
  let origin;
  const server=http.createServer((request,response)=>{
    const nonce=randomBytes(24).toString('base64');
    response.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${nonce}' 'self'; style-src 'nonce-${nonce}'; connect-src 'none'; img-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'none'`);
    response.setHeader('Cache-Control','no-store, max-age=0');
    response.setHeader('Pragma','no-cache');
    response.setHeader('X-Content-Type-Options','nosniff');
    response.setHeader('X-Frame-Options','DENY');
    response.setHeader('Referrer-Policy','no-referrer');
    response.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), clipboard-read=(), clipboard-write=(self)');
    if(request.headers.host!==new URL(origin).host||request.method!=='GET'||request.headers['sec-fetch-site']==='cross-site'){
      response.writeHead(403).end();return;
    }
    if(request.url==='/account-crypto.js'){response.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'}).end(cryptoSource);return;}
    if(request.url!=='/'){response.writeHead(404).end();return;}
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preparar senha da conta</title>
<style nonce="${nonce}">body{font:17px system-ui;background:#faf7f5;color:#30282b;margin:0;padding:24px}main{max-width:580px;margin:5vh auto;background:white;padding:28px;border-radius:16px}label{display:block;margin:18px 0}input,button{box-sizing:border-box;font:inherit;padding:12px;width:100%;margin-top:7px}button{background:#9a4960;color:white;border:0;border-radius:8px;cursor:pointer}button:disabled{opacity:.5;cursor:default}p{line-height:1.5}#status{min-height:3em;overflow-wrap:anywhere}</style>
<main><h1>Prepare sua senha</h1><p>Conta: <strong>${escape(email)}</strong></p><p>Escolha a senha que usará no aplicativo. Ela será processada somente neste navegador. Não envie sua senha pelo chat.</p>
<form id="setup" novalidate><label>Senha da conta<input id="password" type="password" autocomplete="new-password" minlength="12" maxlength="1024" required></label><label>Confirme a senha<input id="confirmation" type="password" autocomplete="new-password" minlength="12" maxlength="1024" required></label><button id="prepare" type="submit">Preparar credencial</button></form>
<button id="copy" type="button" disabled>Copiar credencial para o Supabase</button><p id="status" role="status" aria-live="polite"></p>
<p>Depois de copiar, cole a credencial no campo Password de Create User no painel Supabase. No aplicativo, use sua senha original, não o conteúdo copiado. A credencial copiada também é secreta: não a envie no chat.</p>
<button id="clear" type="button">Limpar área de transferência</button><p>Após concluir no painel, limpe a área de transferência, feche esta página e encerre o servidor local. O servidor expira em 30 minutos. Nenhuma conta é criada por esta página.</p></main>
<script type="module" nonce="${nonce}">
import {authenticationCredential} from '/account-crypto.js';
const form=document.querySelector('#setup'),password=document.querySelector('#password'),confirmation=document.querySelector('#confirmation'),prepare=document.querySelector('#prepare'),copy=document.querySelector('#copy'),status=document.querySelector('#status');
let credential='',busy=false,generation=0;
function clearMemory(){generation++;credential='';password.value='';confirmation.value='';copy.disabled=true;}
form.addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;
 credential='';copy.disabled=true;
 if(password.value.length<12||password.value.length>1024){status.textContent='Use uma senha entre 12 e 1024 caracteres.';return;}
 if(password.value!==confirmation.value){status.textContent='As senhas precisam ser iguais.';return;}
 busy=true;prepare.disabled=true;status.textContent='Preparando neste navegador…';const current=++generation;
 try{const result=await authenticationCredential('${project}',password.value);if(current!==generation)return;credential=result;copy.disabled=false;status.textContent='Pronto. Copie a credencial e cole somente no campo Password do painel Supabase.';}
 catch{status.textContent='Não foi possível preparar. Tente novamente neste navegador.';}
 finally{password.value='';confirmation.value='';busy=false;prepare.disabled=false;}
});
copy.addEventListener('click',async()=>{
 if(!credential||busy)return;copy.disabled=true;
 try{await navigator.clipboard.writeText(credential);credential='';status.textContent='Credencial copiada. Cole no painel Supabase e depois limpe a área de transferência.';}
 catch{copy.disabled=false;status.textContent='O navegador não permitiu copiar. Autorize a área de transferência para esta página local e tente novamente.';}
});
document.querySelector('#clear').addEventListener('click',async()=>{clearMemory();try{await navigator.clipboard.writeText('');status.textContent='Memória desta página e área de transferência limpas.';}catch{status.textContent='Memória da página limpa. Limpe a área de transferência no sistema antes de fechar.';}});
addEventListener('pagehide',clearMemory);
</script></html>`);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  origin=`http://127.0.0.1:${server.address().port}`;
  const timer=setTimeout(()=>server.close(),lifetimeMs);timer.unref();
  return {origin,close:()=>new Promise(resolve=>{clearTimeout(timer);server.close(resolve);server.closeAllConnections();})};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const index=process.argv.indexOf('--email');
  const server=await startAccountSetup({email:index>=0?process.argv[index+1]:undefined});
  console.log(`Abra no navegador local: ${server.origin}/`);
  console.log('Servidor restrito a 127.0.0.1, porta temporária; expira em 30 minutos. Ctrl+C encerra.');
  process.on('SIGINT',async()=>{await server.close();process.exit(0);});
}

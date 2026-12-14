// Local administrative tool. Never include this script or a service key in wwwroot.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { authenticationCredential } from '../src/IsisFlow.Infrastructure/wwwroot/account-crypto.js';
import { accountConfig } from '../src/IsisFlow.Infrastructure/wwwroot/account-config.js';
const argv = process.argv.slice(2), mode=argv[0];
const argument=name=>argv[argv.indexOf(name)+1];
const email=argument('--email'), clinic=argument('--clinic'), user=argument('--user');
const uuid=value=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value||'');
if (!['create','reset'].includes(mode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email||'')
    || (mode==='create'&&!uuid(clinic)) || (mode==='reset'&&!uuid(user)))
    throw new Error('Uso: account-admin.mjs create --email EMAIL --clinic UUID [--execute] ou reset --email EMAIL --user UUID [--execute].');
if (!argv.includes('--execute')) {
    console.log(`Plano validado: ${mode==='create'?'criar conta e vínculo exclusivo':'redefinir acesso mantendo o UID'}. Nenhuma requisição enviada. Acrescente --execute para executar interativamente.`);
    process.exit(0);
}
if (!process.stdin.isTTY || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error('Use terminal interativo e forneça SUPABASE_SERVICE_ROLE_KEY pelo ambiente seguro. Não passe senhas na linha de comando.');
const origin=`https://${accountConfig.project}.supabase.co`, secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
async function request(path,method,body) {
    const response=await fetch(origin+path,{method,redirect:'error',headers:{apikey:secret,Authorization:`Bearer ${secret}`,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`Operação administrativa não confirmada (HTTP ${response.status}). Confira o painel antes de repetir; nenhuma conta existente foi apagada.`);
    return response.status===204?null:response.json();
}
// Do not print provider errors or responses; they can contain addresses and tokens.
let mute=false;
const output=new Writable({write(chunk,encoding,done){if(!mute)process.stdout.write(chunk,encoding);done();}});
const rl=createInterface({input:process.stdin,output,terminal:true});
async function hidden(label){process.stdout.write(label);mute=true;try{return await rl.question('');}finally{mute=false;process.stdout.write('\n');}}
try {
    const password=await hidden('Senha inicial da conta (mínimo 12 caracteres, oculta): ');
    const confirmation=await hidden('Repita a senha: ');
    if(password!==confirmation)throw new Error('As senhas não coincidem.');
    const credential=await authenticationCredential(accountConfig.project,password);
    if(mode==='reset'){
        const existing=await request(`/auth/v1/admin/users/${user}`,'GET');
        if(existing.id!==user || existing.email?.toLowerCase()!==email.toLowerCase())throw new Error('Identidade divergente. Nenhuma alteração aplicada.');
        await request(`/auth/v1/admin/users/${user}`,'PUT',{password:credential});
        console.log('Acesso redefinido no mesmo UID. A profissional ainda precisa do código de recuperação para abrir os dados.');
    } else {
        // Fail before account creation when this clinic is already provisioned.
        const existing=await request(`/rest/v1/clinic_memberships?clinic_id=eq.${clinic}&select=user_id`,'GET');
        if(existing.length)throw new Error('Clínica já provisionada. Não recrie a conta.');
        const clinics=await request(`/rest/v1/clinics?id=eq.${clinic}&select=id`,'GET');
        const created=await request('/auth/v1/admin/users','POST',{email:email.trim().toLowerCase(),password:credential,email_confirm:true});
        if(!uuid(created.id))throw new Error('Criação não confirmada. Confira o painel.');
        if(!clinics.length)await request('/rest/v1/clinics','POST',{id:clinic});
        await request('/rest/v1/clinic_memberships','POST',{user_id:created.id,clinic_id:clinic,role:'owner',active:true});
        const verified=await request(`/rest/v1/clinic_memberships?clinic_id=eq.${clinic}&select=user_id,active`,'GET');
        if(verified.length!==1||verified[0].user_id!==created.id||!verified[0].active)throw new Error('Vínculo não confirmado. Confira o painel antes de tentar novamente.');
        console.log('Conta e vínculo confirmados. No primeiro acesso, guarde e confirme o código de recuperação.');
    }
} finally {rl.close();}

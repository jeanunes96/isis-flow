import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile('src/IsisFlow.Web/wwwroot/public-brand.js','utf8');
const config=JSON.parse(await readFile('branding/public-brand.json','utf8'));
const applied=[];
const context={window:{isisPublicBrandConfig:config,isisBrand:{apply:value=>applied.push(value)}},atob,Uint8Array,DataView};
vm.runInNewContext(source,context);
const api=context.window.isisPublicBrand;
assert.equal(api.get().clinicId,config.clinicId);
assert.equal(applied[0].scope,`public-${config.clinicId}`);
for(const invalid of [
    {...config,password:'private'}, {...config,patients:[]}, {...config,clinicId:'invalid'}, {...config,schemaVersion:2},
    {...config,appName:'<script>'}, {...config,clinicName:'a'.repeat(121)}, {...config,accent:'#ffffff'},
    {...config,logoDataUrl:'https://example.invalid/logo.png'}, {...config,logoDataUrl:'data:image/svg+xml,<svg/>'},
    {...config,logoDataUrl:'data:image/png;base64,AAAA'}
]) assert.throws(()=>api.validate(invalid));
const branded=api.validate({...config,appName:'Aurora fictícia',clinicName:'Clínica fictícia',preset:'blue',accent:'#245b96'});
assert.equal(branded.appName,'Aurora fictícia');
const copy=api.get();copy.appName='Alteração externa';assert.equal(api.get().appName,config.appName);
const invalidContext={window:{isisPublicBrandConfig:{...config,private:'blocked'}},atob,Uint8Array,DataView};
vm.runInNewContext(source,invalidContext);assert.equal(invalidContext.window.isisPublicBrand.get().appName,'ISIS Flow');
const manifest=JSON.parse(await readFile('src/IsisFlow.Web/wwwroot/brand-manifest.webmanifest','utf8'));
assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.id,'./');
assert.equal(manifest.short_name,config.appName);
for(const size of [192,512]){const png=await readFile(`src/IsisFlow.Web/wwwroot/brand-icon-${size}.png`);assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);}
console.log('PASS: allowlist pública, contraste, rejeição de URLs/SVG/campos privados, fallback, identidade PWA e dimensões dos ícones.');

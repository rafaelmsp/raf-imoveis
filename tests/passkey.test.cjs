const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const online=fs.readFileSync('public/raf-online.js','utf8');
const docs=fs.readFileSync('docs/PASSKEYS.md','utf8');

test('passkey permanece opt-in e não remove o login por senha',()=>{
  assert.match(online,/globalThis\.__RAF_PASSKEY_ENABLED===true/);
  assert.match(online,/experimental:\{passkey:true\}/);
  assert.match(online,/auth\.registerPasskey/);
  assert.match(online,/auth\.setSession/);
  assert.match(online,/auth\.signInWithPasskey/);
  assert.match(online,/type='password'/);
  assert.match(online,/Chave cancelada; use e-mail e senha/);
  assert.match(docs,/Validação ainda pendente/);
});

test('passkey documenta a exigência de HTTPS e relying party',()=>{
  assert.match(docs,/https:\/\/supabase\.com\/docs\/guides\/auth\/passkeys/);
  assert.match(docs,/RP ID/);
  assert.match(docs,/Supabase de produção/);
});

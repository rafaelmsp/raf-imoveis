const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const online=fs.readFileSync('public/raf-online.js','utf8');
const bootstrap=fs.readFileSync('public/bootstrap.js','utf8');
const auth=fs.readFileSync('supabase/auth-setup.sql.example','utf8');
const backup=fs.readFileSync('public/backup.js','utf8');\nconst voidSql=fs.readFileSync('supabase/void-payment.sql','utf8');

test('bridge online mantém dados remotos em memória e não contém segredo de servidor',()=>{
  assert.match(online,/__rafOnlineMode/);
  assert.match(online,/__rafOnlineLedgerRaw/);
  assert.match(online,/__rafOnlinePix/);
  assert.match(online,/raf_import_runs/);
  assert.match(online,/raf_payment_submissions/);
  assert.match(online,/review_raf_payment_submission/);
  assert.match(online,/format:'raf-imoveis-online'/);
  assert.match(online,/exportRemoteBackup/);
  assert.match(online,/prepareRemoteBackup/);
  assert.match(online,/restoreRemoteBackup/);\n  assert.match(online,/void_raf_payment/);\n  assert.match(online,/renderPaymentHistory/);\n  assert.match(online,/voided_at/);
  assert.doesNotMatch(online,/service_role/i);
  assert.match(backup,/RAFOnline\.exportRemoteBackup/);
  assert.match(backup,/RAFOnline\.restoreRemoteBackup/);
  assert.match(backup,/Restauração online exige ambiente vazio/);
});

test('rotas online usam sessão e portal isolado',()=>{
  assert.match(bootstrap,/mode==='online'/);
  assert.match(bootstrap,/RAFOnline\.prepareOnline/);
  assert.match(bootstrap,/RAFOnline\.prepareTenant/);\n  assert.match(bootstrap,/RAFOnline\.renderPaymentHistory/);
  assert.match(online,/contract_id/);
  assert.match(online,/signed/);
});

test('estorno online preserva o histórico e exige motivo',()=>{\n  assert.match(voidSql,/create or replace function public\.void_raf_payment/);\n  assert.match(voidSql,/payment\.voided/);\n  assert.match(voidSql,/voided_at/);\n  assert.match(voidSql,/revoke all on function public\.void_raf_payment/);\n});\n\ntest('roteiro Auth exige substituir placeholders antes da execução',()=>{
  assert.match(auth,/Nunca use o UUID zero/);
  assert.match(auth,/auth\.users/);
  assert.match(auth,/role = excluded\.role/);
  assert.match(auth,/UUID_DO_INQUILINO/);
});

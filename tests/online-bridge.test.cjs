const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const online=fs.readFileSync('public/raf-online.js','utf8');
const bootstrap=fs.readFileSync('public/bootstrap.js','utf8');
const auth=fs.readFileSync('supabase/auth-setup.sql.example','utf8');
const backup=fs.readFileSync('public/backup.js','utf8');
const voidSql=fs.readFileSync('supabase/void-payment.sql','utf8');
const reviewSql=fs.readFileSync('supabase/review-payment-submission.sql','utf8');
const fixture=fs.readFileSync('supabase/acceptance-fixture.sql.example','utf8');
const acceptanceCheck=fs.readFileSync('supabase/acceptance-check.sql.example','utf8');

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
  assert.match(online,/restoreRemoteBackup/);
  assert.match(online,/void_raf_payment/);
  assert.match(online,/renderPaymentHistory/);
  assert.match(online,/renderAttachmentLibrary/);
  assert.match(online,/Atualizar online/);
  assert.match(online,/Ver recibo parcial/);
  assert.match(online,/Saldo restante/);
  assert.match(online,/recibo invalidado/);
  assert.match(online,/voided_at/);
  assert.doesNotMatch(online,/service_role/i);
  assert.match(backup,/RAFOnline\.exportRemoteBackup/);
  assert.match(backup,/RAFOnline\.restoreRemoteBackup/);
  assert.match(backup,/Restauração online exige ambiente vazio/);
});

test('rotas online usam sessão e portal isolado',()=>{
  assert.match(bootstrap,/mode==='online'/);
  assert.match(bootstrap,/RAFOnline\.prepareOnline/);
  assert.match(bootstrap,/RAFOnline\.prepareTenant/);
  assert.match(bootstrap,/RAFOnline\.renderPaymentHistory/);
  assert.match(bootstrap,/RAFOnline\.renderAttachmentLibrary/);
  assert.match(online,/contract_id/);
  assert.match(online,/signed/);
});

test('estorno online preserva o histórico e exige motivo',()=>{
  assert.match(voidSql,/create or replace function public\.void_raf_payment/);
  assert.match(voidSql,/payment\.voided/);
  assert.match(voidSql,/voided_at/);
  assert.match(voidSql,/revoke all on function public\.void_raf_payment/);
  assert.match(reviewSql,/submission-' \|\| v_submission\.id/);
});

test('fixture de aceite é repetível e não usa Pix real',()=>{
  assert.match(fixture,/on conflict \(id\)/);
  assert.match(fixture,/Fixture bloqueada/);
  assert.match(fixture,/mode, key_type, pix_key/);
  assert.match(fixture,/fixture-pix@example\.invalid/);
  assert.match(acceptanceCheck,/masked_key/);
  assert.match(acceptanceCheck,/voided_at is null/);
});

test('roteiro Auth exige substituir placeholders antes da execução',()=>{
  assert.match(auth,/Nunca use o UUID zero/);
  assert.match(auth,/auth\.users/);
  assert.match(auth,/role = excluded\.role/);
  assert.match(auth,/UUID_DO_INQUILINO/);
});

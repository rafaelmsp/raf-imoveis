const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const online=fs.readFileSync('public/raf-online.js','utf8');
const bootstrap=fs.readFileSync('public/bootstrap.js','utf8');

function api(){
  const start=online.indexOf("const ADMIN_VIEW_PREFIX");
  const end=online.indexOf("function tenantLogin",start);
  assert.ok(start>=0&&end>start,'admin view helpers not found');
  const values=new Map();
  const sandbox={module:{exports:{}},localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value))},globalThis:{}};
  vm.runInNewContext(online.slice(start,end)+"\nmodule.exports={readAdminView,saveAdminView};",sandbox);
  return sandbox.module.exports;
}

test('preferência de modo é isolada por conta',()=>{
  const view=api();
  assert.equal(view.readAdminView('admin-mae'),'full');
  assert.equal(view.readAdminView('admin-rafael'),'full');
  view.saveAdminView('admin-mae','easy');
  assert.equal(view.readAdminView('admin-mae'),'easy');
  assert.equal(view.readAdminView('admin-rafael'),'full');
  view.saveAdminView('admin-rafael','full');
  assert.equal(view.readAdminView('admin-mae'),'easy');
  assert.equal(view.readAdminView('admin-rafael'),'full');
  view.saveAdminView('admin-mae','invalid');
  assert.equal(view.readAdminView('admin-mae'),'full');
});

test('modo fácil é somente consulta e usa o remoto',()=>{
  assert.match(online,/renderEasyAdminHome/);
  assert.match(online,/Dados carregados do RAF online/);
  assert.match(online,/readonly\?['"]Recibos e baixas/);
  assert.match(bootstrap,/if\(adminView!==['"]easy['"]\)await RAFOnline\.renderSubmissionReview/);
  assert.match(online,/adminViewSelector\(s\.user_id\)/);
});

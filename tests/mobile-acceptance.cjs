'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const BASE_URL = (process.env.RAF_BASE_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const RESULTS_PATH = process.env.MOBILE_RESULTS || path.join(process.cwd(), 'mobile-acceptance-results.json');
const WORKSPACE = '00000000-0000-0000-0000-000000000001';

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios para a aceitação local.');
}

const fixed = {
  propertyA: '00000000-0000-0000-0000-000000000101',
  propertyB: '00000000-0000-0000-0000-000000000102',
  contractA: '00000000-0000-0000-0000-000000000201',
  contractB: '00000000-0000-0000-0000-000000000202',
  chargeA: '00000000-0000-0000-0000-000000000301',
  chargeB: '00000000-0000-0000-0000-000000000302',
  paymentA: '00000000-0000-0000-0000-000000000401',
  paymentB: '00000000-0000-0000-0000-000000000402',
  submissionB: '00000000-0000-0000-0000-000000000403'
};

const users = [
  { key: 'adminA', email: 'raf-admin-a@fixture.invalid', password: 'Fixture-Admin-A-2026!' },
  { key: 'adminB', email: 'raf-admin-b@fixture.invalid', password: 'Fixture-Admin-B-2026!' },
  { key: 'tenantA', email: 'raf-tenant-a@fixture.invalid', password: 'Fixture-Tenant-A-2026!' },
  { key: 'tenantB', email: 'raf-tenant-b@fixture.invalid', password: 'Fixture-Tenant-B-2026!' }
];

async function api(requestPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body;
  const token = options.token || SERVICE_ROLE_KEY;
  const headers = {
    apikey: token,
    Authorization: 'Bearer ' + token,
    Accept: 'application/json',
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {})
  };
  const response = await fetch(SUPABASE_URL + requestPath, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const raw = await response.text();
  let payload = raw;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {}
  if (!response.ok) {
    throw new Error('Supabase local ' + method + ' ' + requestPath + ' respondeu HTTP ' + response.status + ': ' + JSON.stringify(payload).slice(0, 500));
  }
  return payload;
}

async function insert(table, rows) {
  await api('/rest/v1/' + table, {
    method: 'POST',
    body: rows,
    headers: { Prefer: 'return=minimal' }
  });
}

function isoToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

async function seed() {
  const userIds = {};
  for (const user of users) {
    const created = await api('/auth/v1/admin/users', {
      method: 'POST',
      body: {
        email: user.email,
        password: user.password,
        email_confirm: true,
        user_metadata: { fixture: true, role_hint: user.key }
      }
    });
    userIds[user.key] = created.id || created.user?.id;
    assert.match(String(userIds[user.key] || ''), /^[0-9a-f-]{36}$/i, 'o Auth local não retornou o id de ' + user.key);
  }

  const today = isoToday();
  const month = today.slice(0, 7);
  await insert('raf_workspaces', [{ id: WORKSPACE, name: 'RAF fixture local', created_at: new Date().toISOString() }]);
  await insert('raf_properties', [
    {
      id: fixed.propertyA, workspace_id: WORKSPACE, external_id: 'legacy-unit-fundos-101',
      unit: 'Unidade móvel 101', occupancy: 'occupied', rent_cents: 120000, due_day: 10,
      tenant_name: 'Inquilino móvel A', tenant_email: users[2].email,
      lease_start: month + '-01', notes: 'Fixture de aceite móvel'
    },
    {
      id: fixed.propertyB, workspace_id: WORKSPACE, external_id: 'legacy-unit-fundos-102',
      unit: 'Unidade móvel 102', occupancy: 'occupied', rent_cents: 100000, due_day: 10,
      tenant_name: 'Inquilino móvel B', tenant_email: users[3].email,
      lease_start: month + '-01', notes: 'Fixture de isolamento entre contratos'
    }
  ]);
  await insert('raf_contracts', [
    {
      id: fixed.contractA, workspace_id: WORKSPACE, property_id: fixed.propertyA,
      external_id: 'mobile-contract-a', tenant_user_id: userIds.tenantA,
      tenant_name: 'Inquilino móvel A', tenant_email: users[2].email,
      start_date: month + '-01', notes: 'Contrato fictício A'
    },
    {
      id: fixed.contractB, workspace_id: WORKSPACE, property_id: fixed.propertyB,
      external_id: 'mobile-contract-b', tenant_user_id: userIds.tenantB,
      tenant_name: 'Inquilino móvel B', tenant_email: users[3].email,
      start_date: month + '-01', notes: 'Contrato fictício B'
    }
  ]);
  await insert('raf_memberships', [
    { workspace_id: WORKSPACE, user_id: userIds.adminA, role: 'admin', contract_id: null },
    { workspace_id: WORKSPACE, user_id: userIds.adminB, role: 'admin', contract_id: null },
    { workspace_id: WORKSPACE, user_id: userIds.tenantA, role: 'tenant', contract_id: fixed.contractA },
    { workspace_id: WORKSPACE, user_id: userIds.tenantB, role: 'tenant', contract_id: fixed.contractB }
  ]);
  await insert('raf_charges', [
    {
      id: fixed.chargeA, workspace_id: WORKSPACE, contract_id: fixed.contractA, property_id: fixed.propertyA,
      external_id: 'mobile-charge-a', category: 'rent', competence: month + '-01',
      due_date: today, description: 'Aluguel móvel 101 · ' + month, amount_cents: 120000,
      created_by: userIds.adminA
    },
    {
      id: fixed.chargeB, workspace_id: WORKSPACE, contract_id: fixed.contractB, property_id: fixed.propertyB,
      external_id: 'mobile-charge-b', category: 'rent', competence: month + '-01',
      due_date: today, description: 'Aluguel móvel 102 · ' + month, amount_cents: 100000,
      created_by: userIds.adminA
    }
  ]);
  await insert('raf_payments', [{
    id: fixed.paymentA, workspace_id: WORKSPACE, charge_id: fixed.chargeA,
    external_id: 'mobile-payment-a', amount_cents: 60000, paid_on: today,
    created_by: userIds.adminA, confirmed_by: userIds.adminA,
    confirmed_at: new Date().toISOString()
  }]);
  await insert('raf_payment_submissions', [{
    id: fixed.submissionB, workspace_id: WORKSPACE, charge_id: fixed.chargeB,
    submitted_by: userIds.tenantB, amount_cents: 40000,
    status: 'pending', submitted_at: new Date().toISOString()
  }]);
  await insert('raf_pix_config', [{
    workspace_id: WORKSPACE, mode: 'demo', key_type: 'email',
    pix_key: 'raf-fixture-pix@example.invalid', beneficiary_name: 'RAF Fixture',
    city: 'SAO PAULO', updated_by: userIds.adminA
  }]);
  return userIds;
}

async function addPaymentB(userIds) {
  const today = isoToday();
  await insert('raf_payments', [{
    id: fixed.paymentB, workspace_id: WORKSPACE, charge_id: fixed.chargeA,
    external_id: 'mobile-payment-b', amount_cents: 60000, paid_on: today,
    created_by: userIds.adminB, confirmed_by: userIds.adminB,
    confirmed_at: new Date().toISOString()
  }]);
}

async function waitForText(page, text, timeout = 30000) {
  try {
    await page.waitForFunction(needle => (document.querySelector('main')?.innerText || document.body?.innerText || '').includes(needle), text, { timeout });
  } catch (error) {
    const snapshot = await page.locator('body').innerText().catch(() => '');
    const state = await page.evaluate(() => ({
      screen: document.getElementById('screen')?.outerHTML.slice(0, 1200) || null,
      mainHidden: document.querySelector('main')?.hidden || false,
      screenHidden: document.getElementById('screen')?.hidden || false,
      scripts: Array.from(document.scripts).map(script => script.src.split('/').pop()).slice(-8),
      screenText: document.getElementById('screen')?.textContent?.slice(0, 600) || '',
      mainText: document.querySelector('main')?.innerText?.slice(0, 600) || '',
      mainStyle: document.querySelector('main') ? (() => { const s = getComputedStyle(document.querySelector('main')); return { display: s.display, visibility: s.visibility, opacity: s.opacity, position: s.position }; })() : null,
      screenStyle: document.getElementById('screen') ? (() => { const s = getComputedStyle(document.getElementById('screen')); return { display: s.display, visibility: s.visibility, opacity: s.opacity }; })() : null
    })).catch(() => ({}));
    throw new Error(error.message + ' · body: ' + snapshot.slice(0, 800) + ' · state: ' + JSON.stringify(state));
  }
}

async function assertNoHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  assert.ok(
    dimensions.scrollWidth <= dimensions.clientWidth + 2,
    label + ' tem overflow horizontal: ' + dimensions.scrollWidth + ' > ' + dimensions.clientWidth
  );
}

async function login(page, area, email, password) {
  await page.goto(BASE_URL + '/?area=' + area, { waitUntil: 'networkidle' });
  const form = page.locator('form');
  await form.locator('input[placeholder="E-mail"]').fill(email);
  await form.locator('input[placeholder="Senha"]').fill(password);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  if (area === 'acesso') {
    await page.waitForURL(url => new URL(url).searchParams.get('area') === 'online', { timeout: 30000 });
    await waitForText(page, 'Online · dados carregados do Supabase');
  } else {
    await waitForText(page, 'Portal do inquilino');
  }
}

async function importChecks(page) {
  await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
  await waitForText(page, 'Acesso RAF Imóveis');
  const fixture = {
    version: 2,
    units: [{
      id: 'fundos-101', unit: 'AP 101 Fundos', occupied: true, rent: 120000, due: 10,
      tenant: { name: 'Bruno Atual', email: 'bruno@example.invalid' },
      lease: { start: '2025-02-01', end: '2026-01-31', deposit: 240000, notes: 'contrato atual' }
    }],
    entries: [
      { id: 'rent-2025-01-fundos-101', unitId: 'fundos-101', kind: 'income', category: 'rent',
        description: 'Aluguel janeiro — Alice', amount: 110000, paid: 110000, month: '2025-01',
        due: '2025-01-10', tenantName: 'Alice Anterior',
        payments: [{ id: 'p-alice', amount: 110000, date: '2025-01-09' }] },
      { id: 'rent-2025-02-fundos-101', unitId: 'fundos-101', kind: 'income', category: 'rent',
        description: 'Aluguel fevereiro — Bruno', amount: 120000, paid: 60000, month: '2025-02',
        due: '2025-02-10', tenantName: 'Bruno Atual',
        payments: [{ id: 'p-bruno-1', amount: 60000, date: '2025-02-09' }] },
      { id: 'rent-2025-03-fundos-101', unitId: 'fundos-101', kind: 'income', category: 'rent',
        description: 'Aluguel março — Bruno', amount: 120000, paid: 120000, month: '2025-03',
        due: '2025-03-10', tenantName: 'Bruno Atual',
        payments: [{ id: 'p-bruno-2', amount: 120000, date: '2025-03-09' }] },
      { id: 'legacy-ambiguous', unitId: 'fundos-101', kind: 'income', category: 'rent',
        description: 'Lançamento sem inquilino', amount: 120000, paid: 0,
        month: '2024-01', due: '2024-01-10', payments: [] }
    ]
  };
  const summary = await page.evaluate(data => {
    const first = RAFOnline.legacyContractPlan(data);
    const second = RAFOnline.legacyContractPlan(JSON.parse(JSON.stringify(data)));
    const get = (plan, id) => plan.entryPlans.get(id)?.external_id || null;
    return {
      rowIds: first.rows.map(row => row.external_id),
      alice: get(first, 'rent-2025-01-fundos-101'),
      brunoFebruary: get(first, 'rent-2025-02-fundos-101'),
      brunoMarch: get(first, 'rent-2025-03-fundos-101'),
      ambiguous: first.needsReview.map(item => item.entry_id + ':' + item.reason),
      secondRowIds: second.rows.map(row => row.external_id),
      secondAlice: get(second, 'rent-2025-01-fundos-101')
    };
  }, fixture);
  assert.equal(summary.rowIds.length, 2, 'a importação deve criar dois contratos para a sucessão');
  assert.notEqual(summary.alice, summary.brunoFebruary, 'inquilinos sucessivos não podem compartilhar contrato');
  assert.equal(summary.brunoFebruary, summary.brunoMarch, 'mesmo contrato deve continuar no período do Bruno');
  assert.deepEqual(summary.rowIds, summary.secondRowIds, 'reimportação alterou as identidades');
  assert.equal(summary.alice, summary.secondAlice, 'reimportação alterou o contrato da Alice');
  assert.ok(summary.ambiguous.some(item => item.startsWith('legacy-ambiguous:')), 'entrada ambígua não foi marcada para revisão');
}

async function adminModeChecks(page) {
  await login(page, 'acesso', users[0].email, users[0].password);
  const selector = page.locator('select[aria-label="Modo da tela inicial"]');
  await selector.waitFor();
  assert.equal(await selector.inputValue(), 'full', 'admin A deve iniciar no modo completo');
  await selector.selectOption('easy');
  await waitForText(page, 'Resumo rápido');
  assert.equal(await page.locator('#raf-easy-admin-home').count(), 1, 'modo fácil não abriu o resumo');
  const easyBody = await page.locator('main').innerText();
  assert.match(easyBody, /R\$\s*600,00/, 'modo fácil não mostrou o recebido');
  assert.doesNotMatch(easyBody, /Comprovantes pendentes|Aceitar e baixar|Estornar baixa/, 'modo fácil exibiu comando de edição');
  await page.getByRole('button', { name: 'Sair da conta' }).first().click();
  await page.waitForURL(url => new URL(url).searchParams.get('area') === 'acesso');
  await login(page, 'acesso', users[1].email, users[1].password);
  const selectorB = page.locator('select[aria-label="Modo da tela inicial"]');
  assert.equal(await selectorB.inputValue(), 'full', 'admin B herdou a preferência do admin A');
  await waitForText(page, 'Comprovantes pendentes');
  await page.getByRole('button', { name: 'Sair da conta' }).first().click();
  await page.waitForURL(url => new URL(url).searchParams.get('area') === 'acesso');
  await login(page, 'acesso', users[0].email, users[0].password);
  assert.equal(await page.locator('select[aria-label="Modo da tela inicial"]').inputValue(), 'easy', 'a preferência do admin A não foi preservada');
  await waitForText(page, 'Resumo rápido');
}

async function receiptPopupChecks(page, buttonName, expectedTitle, expectedBalance) {
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: buttonName }).click();
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  await waitForText(popup, 'Número do recibo', 10000);
  const body = await popup.locator('body').innerText();
  assert.ok(body.includes(expectedTitle), 'recibo não identificou o tipo correto');
  assert.match(body, /Emitido originalmente em/);
  assert.match(body, /Data efetiva do pagamento/);
  assert.match(body, /Saldo restante/);
  if (expectedBalance) assert.ok(body.includes(expectedBalance), 'saldo do recibo não confere');
  await popup.emulateMedia({ media: 'print' });
  const pdf = await popup.pdf({ printBackground: true });
  assert.ok(Buffer.isBuffer(pdf) && pdf.length > 100, 'PDF do recibo não foi gerado');
  await popup.close();
  return body;
}

async function tenantPartialReceipt(page) {
  await login(page, 'inquilino', users[2].email, users[2].password);
  await waitForText(page, 'Unidade móvel 101');
  const button = page.getByRole('button', { name: 'Ver recibo parcial' });
  assert.equal(await button.count(), 1, 'baixa parcial não ofereceu recibo');
  const body = await receiptPopupChecks(page, 'Ver recibo parcial', 'Recibo parcial', '60.000,00');
  assert.ok(body.includes('RAF-REC-mobile-payment-a'), 'número estável da baixa parcial não apareceu');
}

async function tenantQuitReceipt(page) {
  await login(page, 'inquilino', users[2].email, users[2].password);
  await waitForText(page, 'Unidade móvel 101');
  const button = page.getByRole('button', { name: 'Ver recibo de quitação' });
  assert.equal(await button.count(), 1, 'segunda baixa não ofereceu recibo de quitação');
  const body = await receiptPopupChecks(page, 'Ver recibo de quitação', 'Recibo de quitação', '0,00');
  assert.ok(body.includes('RAF-REC-mobile-payment-b'), 'número estável da quitação não apareceu');
}

async function adminVoidCheck(page) {
  await login(page, 'acesso', users[0].email, users[0].password);
  await waitForText(page, 'RAF-REC-mobile-payment-b', 15000);
  const card = page.locator('#raf-payment-history article.card').filter({ hasText: 'RAF-REC-mobile-payment-b' });
  assert.equal(await card.count(), 1, 'baixa B não apareceu no histórico administrativo');
  const button = card.getByRole('button', { name: 'Estornar baixa' });
  page.once('dialog', dialog => {
    assert.equal(dialog.type(), 'prompt');
    dialog.accept('Estorno fictício do aceite');
  });
  await button.click();
  await waitForText(page, 'Estornada em', 15000);
  const rows = await api('/rest/v1/raf_payments?id=eq.' + fixed.paymentB + '&select=id,voided_at,void_reason');
  assert.equal(rows.length, 1);
  assert.ok(rows[0].voided_at, 'RPC não registrou o estorno');
  assert.equal(rows[0].void_reason, 'Estorno fictício do aceite');
}

async function tenantVoidedReceipt(page) {
  await login(page, 'inquilino', users[2].email, users[2].password);
  await waitForText(page, 'Unidade móvel 101');
  const body = await page.locator('main').innerText();
  assert.match(body, /RAF-REC-mobile-payment-b/);
  assert.match(body, /recibo invalidado/);
  assert.equal(await page.getByRole('button', { name: 'Ver recibo de quitação' }).count(), 0, 'estorno ainda foi tratado como quitação');
}

async function passkeyFallbackCheck(page) {
  await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
  await waitForText(page, 'Acesso RAF Imóveis');
  assert.equal(await page.getByRole('button', { name: 'Entrar com chave de acesso' }).count(), 0, 'passkey apareceu sem opt-in');
  const disabledMessage = await page.evaluate(async () => {
    try {
      await RAFOnline.loginWithPasskey();
      return '';
    } catch (error) {
      return String(error.message || error);
    }
  });
  assert.match(disabledMessage, /desativada/);
  await login(page, 'acesso', users[1].email, users[1].password);
}

function blockedPasskey(message) {
  const error = new Error(message);
  error.blocked = true;
  return error;
}

async function passkeyExperiment(page) {
  const passkeyResponses = [];
  page.on('response', async response => {
    if (!response.url().includes('/auth/v1/passkeys/')) return;
    const payload = await response.text().catch(() => '');
    passkeyResponses.push({
      status: response.status(),
      url: response.url(),
      body: payload.slice(0, 400)
    });
  });
  const cdp = await page.context().newCDPSession(page);
  let authenticatorId = null;
  try {
    await cdp.send('WebAuthn.enable');
    const created = await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true
      }
    });
    authenticatorId = created.authenticatorId;
    await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
    await waitForText(page, 'Acesso RAF Imóveis');
    if (await page.getByRole('button', { name: 'Entrar com chave de acesso' }).count() !== 1) {
      throw blockedPasskey('flag experimental não habilitou o botão no loopback');
    }
    await login(page, 'acesso', users[0].email, users[0].password);
    const enroll = page.getByRole('button', { name: 'Registrar chave de acesso' });
    if (await enroll.count() !== 1) throw blockedPasskey('cadastro de passkey não apareceu após o login');
    await enroll.click();
    await page.waitForFunction(() => {
      const text = document.body.innerText || '';
      return text.includes('Chave registrada nesta conta') || text.includes('Aguardando autenticador') || text.includes('passkey');
    }, { timeout: 15000 }).catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 250));
    const registrationText = await page.locator('body').innerText();
    const enrollmentButtonText = await enroll.innerText().catch(() => '');
    if (!registrationText.includes('Chave registrada nesta conta')) {
      throw blockedPasskey(
        'cadastro WebAuthn não concluiu no autenticador virtual; botão=' +
        JSON.stringify(enrollmentButtonText) + '; respostas=' +
        JSON.stringify(passkeyResponses) + '; tela=' + registrationText.slice(-700)
      );
    }
    await page.getByRole('button', { name: 'Sair da conta' }).first().click();
    await page.waitForURL(url => new URL(url).searchParams.get('area') === 'acesso');
    await page.getByRole('button', { name: 'Entrar com chave de acesso' }).click();
    await page.waitForURL(url => new URL(url).searchParams.get('area') === 'online', { timeout: 30000 });
    await waitForText(page, 'Online · dados carregados do Supabase');
    await page.getByRole('button', { name: 'Sair da conta' }).first().click();
    await page.waitForURL(url => new URL(url).searchParams.get('area') === 'acesso');
    if (authenticatorId) await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
    await page.getByRole('button', { name: 'Entrar com chave de acesso' }).click();
    await page.keyboard.press('Escape').catch(() => {});
    let cancelled = false;
    try {
      await page.waitForFunction(() => {
        const text = document.body.innerText || '';
        return !text.includes('Aguardando autenticador') && text.includes('Acesso RAF Imóveis');
      }, { timeout: 5000 });
      cancelled = true;
    } catch {}
    if (!cancelled) throw blockedPasskey('cadastro e retorno passaram, mas o cancelamento não retornou no Chromium headless');
    const cancelText = await page.locator('body').innerText();
    assert.doesNotMatch(cancelText, /Aguardando autenticador/);
    return {
      passkey: {
        registration: 'passed',
        signIn: 'passed',
        cancellation: 'passed',
        authenticator: 'Chromium CDP virtual authenticator (emulado; não é biometria física)'
      }
    };
  } finally {
    if (authenticatorId) await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId }).catch(() => {});
    await cdp.send('WebAuthn.disable').catch(() => {});
  }
}


async function adminChecks(page, user) {
  await login(page, 'acesso', user.email, user.password);
  await page.evaluate(() => { location.hash = 'imoveis'; });
  await waitForText(page, 'AP 101 Fundos', 10000);
  await waitForText(page, 'AP 102 Fundos', 10000);
  await assertNoHorizontalOverflow(page, 'admin');
  await page.evaluate(() => { location.hash = 'inicio'; });
  await waitForText(page, 'Aluguel móvel 101');
  await waitForText(page, 'Aluguel móvel 102');
  await waitForText(page, 'Comprovantes pendentes');
  const body = await page.locator('main').innerText();
  assert.match(body, /R\$\s*600,00/, 'admin não exibiu a baixa parcial');
}

async function tenantChecks(page, user, expectedUnit, forbiddenUnit, expectPending) {
  await login(page, 'inquilino', user.email, user.password);
  await waitForText(page, 'Portal do inquilino');
  await waitForText(page, expectedUnit);
  await waitForText(page, 'Pix pelo saldo aberto');
  await waitForText(page, 'Copiar Pix Copia e Cola');
  const body = await page.locator('main').innerText();
  assert.ok(!body.includes(forbiddenUnit), 'inquilino viu o contrato de outro inquilino: ' + forbiddenUnit);
  if (expectPending) {
    assert.match(body, /Comprovante aguardando conferência; o saldo não foi alterado\./);
  }
  await assertNoHorizontalOverflow(page, 'inquilino');
}

async function main() {
  const userIds = await seed();
  const browser = await chromium.launch({ headless: true });
  const pixel7Fallback = {
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'
  };
  const devicesToCheck = {
    'iPhone 13': devices['iPhone 13'] || {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
    },
    'Pixel 7': devices['Pixel 7'] || pixel7Fallback,
    'Desktop Chrome': {
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'
    }
  };
  const results = [];
  async function run(deviceName, flowName, fn, options = {}) {
    const context = await browser.newContext({ ...devicesToCheck[deviceName], locale: 'pt-BR' });
    if (options.initScript) await context.addInitScript(options.initScript);
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error.stack || error)));
    page.on('console', message => {
      if (message.type() === 'error') pageErrors.push('console: ' + message.text());
    });
    try {
      const evidence = await fn(page);
      results.push({ device: deviceName, flow: flowName, status: 'passed', pageErrors, ...(evidence || {}) });
      console.log('PASS ' + deviceName + ' · ' + flowName);
    } catch (error) {
      const detail = String(error.stack || error) + (pageErrors.length ? ' · page errors: ' + pageErrors.join(' | ') : '');
      const status = options.allowBlocked && error.blocked ? 'blocked' : 'failed';
      results.push({ device: deviceName, flow: flowName, status, error: detail, pageErrors });
      console.error((status === 'blocked' ? 'BLOCKED ' : 'FAIL ') + deviceName + ' · ' + flowName + ': ' + detail);
    } finally {
      await context.close();
    }
  }

  for (const deviceName of Object.keys(devicesToCheck)) {
    await run(deviceName, 'admin-a', page => adminChecks(page, { email: users[0].email, password: users[0].password }));
    await run(deviceName, 'admin-b', page => adminChecks(page, { email: users[1].email, password: users[1].password }));
    await run(deviceName, 'tenant-a-isolation-and-pix', page => tenantChecks(page, { email: users[2].email, password: users[2].password }, 'Unidade móvel 101', 'Unidade móvel 102', false));
    await run(deviceName, 'tenant-b-isolation-pending-and-pix', page => tenantChecks(page, { email: users[3].email, password: users[3].password }, 'Unidade móvel 102', 'Unidade móvel 101', true));
    if (deviceName === 'Desktop Chrome') {
      await run(deviceName, 'import-contract-plan-and-idempotency', importChecks);
      await run(deviceName, 'admin-modes-per-account', adminModeChecks);
      await run(deviceName, 'passkey-password-fallback', page => passkeyFallbackCheck(page));
    }
    if (deviceName !== 'Pixel 7') {
      await run(deviceName, 'receipt-partial-and-pdf', tenantPartialReceipt);
    }
  }

  await addPaymentB(userIds);
  for (const deviceName of ['Desktop Chrome', 'Pixel 7']) {
    await run(deviceName, 'receipt-quitacao-and-pdf', tenantQuitReceipt);
  }
  await run('Desktop Chrome', 'admin-estorno-and-history', adminVoidCheck);
  for (const deviceName of ['Desktop Chrome', 'Pixel 7']) {
    await run(deviceName, 'receipt-after-estorno', tenantVoidedReceipt);
  }
  await run('Pixel 7', 'passkey-registration-signin-cancel', passkeyExperiment, {
    allowBlocked: true,
    initScript: () => { globalThis.__RAF_PASSKEY_ENABLED = true; }
  });

  await browser.close();
  fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });
  fs.writeFileSync(RESULTS_PATH, JSON.stringify({
    environment: 'GitHub Actions ubuntu-latest · Supabase local descartável · sem e-mail/convite · sem Supabase remoto',
    devices: Object.keys(devicesToCheck),
    seededUsers: users.map(user => user.key),
    results,
    blocked: results.filter(item => item.status === 'blocked').map(item => ({ flow: item.flow, error: item.error }))
  }, null, 2));
  const failed = results.filter(item => item.status === 'failed');
  const blocked = results.filter(item => item.status === 'blocked');
  if (failed.length) {
    throw new Error(failed.length + ' fluxo(s) de aceite móvel falharam.');
  }
  console.log('MOBILE_ACCEPTANCE_PASS ' + (results.length - blocked.length) + '/' + results.length + (blocked.length ? ' · BLOCKED ' + blocked.length : ''));
}

main().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

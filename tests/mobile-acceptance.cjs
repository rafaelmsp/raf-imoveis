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
  submissionB: '00000000-0000-0000-0000-000000000402'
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
  await form.getByRole('button', { name: 'Entrar' }).click();
  if (area === 'acesso') {
    await page.waitForURL(url => new URL(url).searchParams.get('area') === 'online', { timeout: 30000 });
    await waitForText(page, 'Online · dados carregados do Supabase');
  } else {
    await waitForText(page, 'Portal do inquilino');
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
    'Pixel 7': devices['Pixel 7'] || pixel7Fallback
  };
  const results = [];
  async function run(deviceName, flowName, fn) {
    const context = await browser.newContext({ ...devicesToCheck[deviceName], locale: 'pt-BR' });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error.stack || error)));
    page.on('console', message => {
      if (message.type() === 'error') pageErrors.push('console: ' + message.text());
    });
    try {
      await fn(page);
      results.push({ device: deviceName, flow: flowName, status: 'passed', pageErrors });
      console.log('PASS ' + deviceName + ' · ' + flowName);
    } catch (error) {
      const detail = String(error.stack || error) + (pageErrors.length ? ' · page errors: ' + pageErrors.join(' | ') : '');
      results.push({ device: deviceName, flow: flowName, status: 'failed', error: detail, pageErrors });
      console.error('FAIL ' + deviceName + ' · ' + flowName + ': ' + detail);
    } finally {
      await context.close();
    }
  }

  for (const deviceName of Object.keys(devicesToCheck)) {
    await run(deviceName, 'admin-a', page => adminChecks(page, { email: users[0].email, password: users[0].password }));
    await run(deviceName, 'admin-b', page => adminChecks(page, { email: users[1].email, password: users[1].password }));
    await run(deviceName, 'tenant-a-isolation-and-pix', page => tenantChecks(page, { email: users[2].email, password: users[2].password }, 'Unidade móvel 101', 'Unidade móvel 102', false));
    await run(deviceName, 'tenant-b-isolation-pending-and-pix', page => tenantChecks(page, { email: users[3].email, password: users[3].password }, 'Unidade móvel 102', 'Unidade móvel 101', true));
  }

  await browser.close();
  fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });
  fs.writeFileSync(RESULTS_PATH, JSON.stringify({
    environment: 'GitHub Actions ubuntu-latest · Supabase local descartável · sem e-mail/convite · sem Supabase remoto',
    devices: Object.keys(devicesToCheck),
    seededUsers: users.map(user => user.key),
    results
  }, null, 2));
  const failed = results.filter(item => item.status !== 'passed');
  if (failed.length) {
    throw new Error(failed.length + ' fluxo(s) de aceite móvel falharam.');
  }
  console.log('MOBILE_ACCEPTANCE_PASS ' + results.length + '/' + results.length);
}

main().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

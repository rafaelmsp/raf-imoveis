'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE_URL = (process.env.RAF_BASE_URL || 'https://127.0.0.1:4173').replace(/\/+$/, '');
const API_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SEED_URL = (process.env.SUPABASE_SEED_URL || API_URL).replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const RESULTS_PATH = process.env.PASSKEY_RESULTS || path.join(process.cwd(), 'passkey-https-results.json');
const WORKSPACE = '00000000-0000-0000-0000-000000000001';
const fixed = {
  property: '00000000-0000-0000-0000-000000000501',
  contract: '00000000-0000-0000-0000-000000000601',
  charge: '00000000-0000-0000-0000-000000000701'
};
const fixtureUser = {
  email: 'raf-passkey-https@fixture.invalid',
  password: 'Fixture-Passkey-HTTPS-2026!'
};

if (!API_URL || !SEED_URL || !SERVICE_ROLE_KEY) {
  throw new Error('SUPABASE_URL, SUPABASE_SEED_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.');
}

async function api(requestPath, options = {}) {
  const method = options.method || 'GET';
  const body = options.body;
  const response = await fetch(SEED_URL + requestPath, {
    method,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: 'Bearer ' + SERVICE_ROLE_KEY,
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  console.log('PASSKEY_HTTPS_API ' + method + ' ' + requestPath + ' HTTP ' + response.status);
  const raw = await response.text();
  let payload = raw;
  try { payload = raw ? JSON.parse(raw) : null; } catch {}
  if (!response.ok) {
    throw new Error('Supabase fixture ' + method + ' ' + requestPath + ' HTTP ' + response.status + ': ' + JSON.stringify(payload).slice(0, 500));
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

function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

async function seed() {
  const created = await api('/auth/v1/admin/users', {
    method: 'POST',
    body: {
      email: fixtureUser.email,
      password: fixtureUser.password,
      email_confirm: true,
      user_metadata: { fixture: true, role_hint: 'passkey-admin' }
    }
  });
  const userId = created.id || created.user?.id;
  assert.match(String(userId || ''), /^[0-9a-f-]{36}$/i, 'Auth local não retornou o id fictício');
  const month = today().slice(0, 7);
  await insert('raf_workspaces', [{ id: WORKSPACE, name: 'RAF passkey HTTPS fixture', created_at: new Date().toISOString() }]);
  await insert('raf_properties', [{
    id: fixed.property, workspace_id: WORKSPACE, external_id: 'passkey-https-unit',
    unit: 'Unidade passkey HTTPS', occupancy: 'occupied', rent_cents: 120000, due_day: 10,
    tenant_name: 'Inquilino passkey', tenant_email: 'tenant-passkey-https@fixture.invalid',
    lease_start: month + '-01', notes: 'Fixture isolado sem dados reais'
  }]);
  await insert('raf_contracts', [{
    id: fixed.contract, workspace_id: WORKSPACE, property_id: fixed.property,
    external_id: 'passkey-https-contract', tenant_user_id: userId,
    tenant_name: 'Inquilino passkey', tenant_email: 'tenant-passkey-https@fixture.invalid',
    start_date: month + '-01', notes: 'Contrato fictício'
  }]);
  await insert('raf_memberships', [
    { workspace_id: WORKSPACE, user_id: userId, role: 'admin', contract_id: null }
  ]);
  await insert('raf_charges', [{
    id: fixed.charge, workspace_id: WORKSPACE, contract_id: fixed.contract,
    property_id: fixed.property, external_id: 'passkey-https-charge',
    category: 'rent', competence: month + '-01', due_date: today(),
    description: 'Aluguel passkey HTTPS · ' + month, amount_cents: 120000,
    created_by: userId
  }]);
  await insert('raf_pix_config', [{
    workspace_id: WORKSPACE, mode: 'demo', key_type: 'email',
    pix_key: 'raf-passkey-https@example.invalid', beneficiary_name: 'RAF HTTPS Fixture',
    city: 'SAO PAULO', updated_by: userId
  }]);
  return userId;
}

async function waitForText(page, text, timeout = 30000) {
  await page.waitForFunction(needle => (document.body?.innerText || '').includes(needle), text, { timeout });
}

async function loginWithPassword(page) {
  await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
  const form = page.locator('form');
  await form.locator('input[placeholder="E-mail"]').fill(fixtureUser.email);
  await form.locator('input[placeholder="Senha"]').fill(fixtureUser.password);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForURL(url => new URL(url).searchParams.get('area') === 'online', { timeout: 30000 });
  await waitForText(page, 'Online · dados carregados do Supabase');
}

async function logout(page) {
  await page.getByRole('button', { name: 'Sair da conta' }).first().click();
  await page.waitForURL(url => new URL(url).searchParams.get('area') === 'acesso', { timeout: 30000 });
}

function blocked(message) {
  const error = new Error(message);
  error.blocked = true;
  return error;
}

async function main() {
  console.log('PASSKEY_HTTPS_SEED_START');
  await seed();
  console.log('PASSKEY_HTTPS_SEED_DONE');
  const result = {
    environment: 'GitHub Actions · HTTPS local com certificado descartável · Supabase local Docker · uma conta fictícia',
    secureContext: null,
    fallback: 'not-run',
    registration: 'not-run',
    signIn: 'not-run',
    cancellation: 'not-run',
    responses: []
  };

  const browser = await chromium.launch({ headless: true });
  try {
    const fallbackContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const fallbackPage = await fallbackContext.newPage();
    fallbackPage.on('requestfailed', request => console.error('PASSKEY_HTTPS_REQUEST_FAILED ' + request.url() + ' ' + (request.failure()?.errorText || 'unknown')));
    fallbackPage.on('pageerror', error => console.error('PASSKEY_HTTPS_PAGE_ERROR ' + error.message));
    console.log('PASSKEY_HTTPS_FALLBACK_START');
    await fallbackPage.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
    result.secureContext = await fallbackPage.evaluate(() => ({
      secure: globalThis.isSecureContext === true,
      credentials: !!globalThis.navigator?.credentials,
      origin: location.origin
    }));
    assert.equal(result.secureContext.secure, true, 'o endereço HTTPS não foi tratado como contexto seguro');
    assert.equal(await fallbackPage.getByRole('button', { name: 'Entrar com chave de acesso' }).count(), 0, 'fallback sem opt-in exibiu passkey');
    await loginWithPassword(fallbackPage);
    result.fallback = 'passed';
    console.log('PASSKEY_HTTPS_FALLBACK_PASS');
    await fallbackContext.close();

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    await context.addInitScript(() => { globalThis.__RAF_PASSKEY_ENABLED = true; });
    const page = await context.newPage();
    page.on('requestfailed', request => console.error('PASSKEY_HTTPS_REQUEST_FAILED ' + request.url() + ' ' + (request.failure()?.errorText || 'unknown')));
    page.on('pageerror', error => console.error('PASSKEY_HTTPS_PAGE_ERROR ' + error.message));
    const responses = [];
    page.on('response', async response => {
      if (!response.url().includes('/auth/v1/passkeys/')) return;
      const body = await response.text().catch(() => '');
      responses.push({
        status: response.status(),
        url: response.url(),
        body: body.replace(/"challenge":"[^"]+"/g, '"challenge":"<redacted>"').slice(0, 300)
      });
    });
    const cdp = await context.newCDPSession(page);
    let authenticatorId = null;
    try {
      await cdp.send('WebAuthn.enable');
      const virtual = await cdp.send('WebAuthn.addVirtualAuthenticator', {
        options: {
          protocol: 'ctap2',
          transport: 'internal',
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true
        }
      });
      authenticatorId = virtual.authenticatorId;
      await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
      assert.equal(await page.getByRole('button', { name: 'Entrar com chave de acesso' }).count(), 1, 'opt-in não exibiu botão HTTPS');
      console.log('PASSKEY_HTTPS_PASSKEY_LOGIN_START');
      await loginWithPassword(page);
      console.log('PASSKEY_HTTPS_PASSKEY_LOGIN_PASS');
      const enroll = page.getByRole('button', { name: 'Registrar chave de acesso' });
      assert.equal(await enroll.count(), 1, 'cadastro não apareceu após login');
      await enroll.click();
      await page.waitForFunction(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const passkeyButton = buttons.find(button =>
          button.textContent.includes('Registrar chave de acesso') ||
          button.textContent.includes('Aguardando autenticador') ||
          button.textContent.includes('Chave registrada')
        );
        const label = passkeyButton?.textContent || '';
        return label.includes('Chave registrada nesta conta') ||
          (label && !label.includes('Aguardando autenticador') && !label.includes('Registrar chave de acesso'));
      }, { timeout: 20000 }).catch(() => {});
      await new Promise(resolve => setTimeout(resolve, 300));
      const registrationText = await page.locator('body').innerText();
      const enrollLabel = await enroll.innerText().catch(() => '');
      result.responses = responses;
      if (!registrationText.includes('Chave registrada nesta conta')) {
        throw blocked('navigator.credentials.create não concluiu no HTTPS; botão=' + JSON.stringify(enrollLabel) + '; respostas=' + JSON.stringify(responses) + '; tela=' + registrationText.slice(-900));
      }
      result.registration = 'passed';
      console.log('PASSKEY_HTTPS_REGISTRATION_PASS responses=' + responses.length);
      await logout(page);
      console.log('PASSKEY_HTTPS_SIGNIN_START');
      await page.getByRole('button', { name: 'Entrar com chave de acesso' }).click();
      await page.waitForURL(url => new URL(url).searchParams.get('area') === 'online', { timeout: 30000 });
      await waitForText(page, 'Online · dados carregados do Supabase');
      result.signIn = 'passed';
      console.log('PASSKEY_HTTPS_SIGNIN_PASS responses=' + responses.length);
      await logout(page);
      if (authenticatorId) {
        await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
        authenticatorId = null;
      }
      await page.getByRole('button', { name: 'Entrar com chave de acesso' }).click();
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForFunction(() => {
        const text = document.body.innerText || '';
        return !text.includes('Aguardando autenticador') && text.includes('Acesso RAF Imóveis');
      }, { timeout: 5000 });
      result.cancellation = 'passed';
      console.log('PASSKEY_HTTPS_CANCELLATION_PASS');
    } finally {
      if (authenticatorId) await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId }).catch(() => {});
      await cdp.send('WebAuthn.disable').catch(() => {});
      await context.close();
    }
  } catch (error) {
    console.error('PASSKEY_HTTPS_ERROR ' + String(error.stack || error));
    result.blocked = !!error.blocked;
    result.error = String(error.stack || error);
    if (!error.blocked) process.exitCode = 1;
  } finally {
    await browser.close();
    fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });
    fs.writeFileSync(RESULTS_PATH, JSON.stringify(result, null, 2));
  }

  if (result.blocked) {
    console.error('PASSKEY_HTTPS_BLOCKED ' + result.error);
    process.exitCode = 2;
  } else if (!result.error) {
    console.log('PASSKEY_HTTPS_PASS ' + JSON.stringify(result));
  }
}

main().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

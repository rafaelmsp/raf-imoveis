'use strict';

const assert = require('node:assert/strict');

const SEED_URL = (process.env.SUPABASE_SEED_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const fixtureUser = {
  email: 'raf-phone-passkey@fixture.invalid',
  password: process.env.FIXTURE_PASSWORD || 'RAF-Phone-Lab-2026!'
};
const workspace = '00000000-0000-0000-0000-000000000001';
const ids = {
  property: '00000000-0000-0000-0000-000000000501',
  contract: '00000000-0000-0000-0000-000000000601',
  charge: '00000000-0000-0000-0000-000000000701'
};

if (!SEED_URL || !SERVICE_ROLE_KEY) throw new Error('Supabase local ausente.');

async function api(path, options = {}) {
  const response = await fetch(SEED_URL + path, {
    method: options.method || 'GET',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: 'Bearer ' + SERVICE_ROLE_KEY,
      Accept: 'application/json',
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const raw = await response.text();
  let value = raw;
  try { value = raw ? JSON.parse(raw) : null; } catch {}
  if (!response.ok) throw new Error(path + ' HTTP ' + response.status + ': ' + JSON.stringify(value).slice(0, 500));
  return value;
}

async function insert(table, rows) {
  await api('/rest/v1/' + table, {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: rows
  });
}

function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

(async () => {
  const created = await api('/auth/v1/admin/users', {
    method: 'POST',
    body: {
      email: fixtureUser.email,
      password: fixtureUser.password,
      email_confirm: true,
      user_metadata: { fixture: true, role_hint: 'phone-passkey-admin' }
    }
  });
  const userId = created.id || created.user?.id;
  assert.match(String(userId || ''), /^[0-9a-f-]{36}$/i);

  const month = today().slice(0, 7);
  await insert('raf_workspaces', [{ id: workspace, name: 'RAF passkey celular fixture', created_at: new Date().toISOString() }]);
  await insert('raf_properties', [{
    id: ids.property,
    workspace_id: workspace,
    external_id: 'phone-passkey-unit',
    unit: 'Unidade passkey celular',
    occupancy: 'occupied',
    rent_cents: 120000,
    due_day: 10,
    tenant_name: 'Inquilino passkey celular',
    tenant_email: 'tenant-phone-passkey@fixture.invalid',
    lease_start: month + '-01',
    notes: 'Fixture descartável; nenhum dado real'
  }]);
  await insert('raf_contracts', [{
    id: ids.contract,
    workspace_id: workspace,
    property_id: ids.property,
    external_id: 'phone-passkey-contract',
    tenant_user_id: userId,
    tenant_name: 'Inquilino passkey celular',
    tenant_email: 'tenant-phone-passkey@fixture.invalid',
    start_date: month + '-01',
    notes: 'Contrato fictício'
  }]);
  await insert('raf_memberships', [{ workspace_id: workspace, user_id: userId, role: 'admin', contract_id: null }]);
  await insert('raf_charges', [{
    id: ids.charge,
    workspace_id: workspace,
    contract_id: ids.contract,
    property_id: ids.property,
    external_id: 'phone-passkey-charge',
    category: 'rent',
    competence: month + '-01',
    due_date: today(),
    description: 'Aluguel passkey celular · ' + month,
    amount_cents: 120000,
    created_by: userId
  }]);
  await insert('raf_pix_config', [{
    workspace_id: workspace,
    mode: 'demo',
    key_type: 'email',
    pix_key: 'raf-phone-passkey@example.invalid',
    beneficiary_name: 'RAF passkey celular',
    city: 'SAO PAULO',
    updated_by: userId
  }]);

  console.log('PHONE_FIXTURE_READY');
  console.log('PHONE_FIXTURE_EMAIL=' + fixtureUser.email);
  console.log('PHONE_FIXTURE_PASSWORD=' + fixtureUser.password);
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

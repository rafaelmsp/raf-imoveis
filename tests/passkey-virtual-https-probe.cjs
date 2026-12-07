'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE_URL = (process.env.RAF_BASE_URL || 'https://127.0.0.1:4173').replace(/\/+$/, '');
const RESULTS_PATH = process.env.PASSKEY_DIRECT_RESULTS || path.join(process.cwd(), 'direct-webauthn-results.json');

(async () => {
  const result = {
    environment: 'GitHub Actions · HTTPS local · Chromium headless · CDP virtual authenticator',
    secureContext: null,
    directCreate: 'not-run',
    error: null
  };
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  let authenticatorId = null;
  try {
    await page.goto(BASE_URL + '/?area=acesso', { waitUntil: 'networkidle' });
    result.secureContext = await page.evaluate(() => ({
      secure: globalThis.isSecureContext === true,
      credentials: !!globalThis.navigator?.credentials,
      origin: location.origin
    }));
    const cdp = await context.newCDPSession(page);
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
    const outcome = await page.evaluate(async () => {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      try {
        const credential = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: 'RAF direct HTTPS probe', id: '127.0.0.1' },
            user: {
              id: userId,
              name: 'direct-webauthn@fixture.invalid',
              displayName: 'Direct WebAuthn fixture'
            },
            pubKeyCredParams: [
              { type: 'public-key', alg: -7 },
              { type: 'public-key', alg: -257 }
            ],
            timeout: 10000,
            attestation: 'none',
            authenticatorSelection: {
              residentKey: 'required',
              userVerification: 'required'
            }
          }
        });
        return {
          status: 'passed',
          credentialType: credential?.type || null,
          credentialIdLength: credential?.rawId?.byteLength || 0
        };
      } catch (error) {
        return {
          status: 'blocked',
          name: error?.name || 'Error',
          message: error?.message || String(error)
        };
      }
    });
    result.directCreate = outcome.status;
    if (outcome.status !== 'passed') result.error = JSON.stringify(outcome);
  } catch (error) {
    result.directCreate = 'error';
    result.error = String(error.stack || error);
  } finally {
    if (authenticatorId) {
      await context.newCDPSession(page).catch(() => null);
    }
    await context.close();
    await browser.close();
    fs.writeFileSync(RESULTS_PATH, JSON.stringify(result, null, 2));
  }
  console.log('DIRECT_WEBAUTHN_' + (result.directCreate === 'passed' ? 'PASS ' : 'BLOCKED ') + JSON.stringify(result));
  if (result.directCreate !== 'passed') process.exitCode = 2;
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

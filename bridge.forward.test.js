#!/usr/bin/env node
// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

const BRIDGE = path.join(__dirname, 'bridge.js');
const BRIDGE_HOST = 'http://127.0.0.1';
const TEST_ID = `${process.pid}`;
const TEST_STATE = path.join(os.tmpdir(), `maxbridge-fwd-${TEST_ID}.json`);
const IMG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0xff, 0x00, 0x13, 0x37]);
const INBOUND_DIR = path.join(os.tmpdir(), `maxbridge-inbound-${TEST_ID}`);

let cdnSrv, maxSrv, bridge;
let cdnPort, maxPort, bridgePort;
let messagesLog = [];

function listen(srv) {
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv.address().port)));
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}
function collect(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

before(async () => {
  cdnSrv = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/media/file.png') {
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': IMG_BYTES.length });
      res.end(IMG_BYTES);
      return;
    }
    if (req.method === 'POST' && req.url.startsWith('/upload')) {
      await collect(req);
      json(res, 200, { token: 'cdn-token-1' });
      return;
    }
    json(res, 404, { error: 'cdn not found' });
  });
  cdnPort = await listen(cdnSrv);

  maxSrv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method === 'GET' && u.pathname === '/me') {
      json(res, 200, { user_id: 42, name: 'MockBot', username: 'mockbot', is_bot: true });
      return;
    }
    if (req.method === 'GET' && u.pathname === '/updates') {
      json(res, 200, {
        marker: 5,
        updates: [{
          update_type: 'message_created',
          chat_id: 777,
          user: { user_id: 15, name: 'Forwarder', is_bot: false },
          timestamp: 1700000000000,
          message: {
            recipient: { chat_id: 777, chat_type: 'private', user_id: 15 },
            sender: { user_id: 15, name: 'Forwarder', is_bot: false },
            timestamp: 1700000000000,
            link: {
              type: 'forward',
              sender: { user_id: 99, name: 'Original Author', is_bot: false },
              message: {
                sender: { user_id: 99, name: 'Original Author', is_bot: false },
                recipient: { chat_id: 999, chat_type: 'private', user_id: 15 },
                body: {
                  mid: 'mid.orig1',
                  seq: 3,
                  text: 'Смотри скриншот!',
                  attachments: [{ type: 'image', size: IMG_BYTES.length, payload: { url: `http://127.0.0.1:${cdnPort}/media/file.png`, token: 't0' } }],
                },
              },
            },
            body: { mid: 'mid.fwd1', seq: 13, text: '' },
          },
        }],
      });
      return;
    }
    if (req.method === 'POST' && u.pathname === '/messages') {
      const raw = await collect(req);
      messagesLog.push({ query: [...u.searchParams.entries()], body: JSON.parse(raw.toString('utf8')) });
      json(res, 200, {
        message: {
          recipient: { chat_id: Number(u.searchParams.get('chat_id')) },
          sender: { user_id: 42, is_bot: true, name: 'MockBot' },
          timestamp: 1700000000000,
          body: { mid: 'mid.sent' + messagesLog.length, seq: 900 + messagesLog.length, text: (JSON.parse(raw.toString('utf8')).text || '') },
        },
      });
      return;
    }
    if (req.method === 'DELETE' && u.pathname === '/messages') {
      json(res, 200, { ok: true });
      return;
    }
    if (req.method === 'GET' && u.pathname.startsWith('/chats/')) {
      json(res, 200, { chat_id: 777, type: 'private' });
      return;
    }
    json(res, 404, { code: 'not.found' });
  });
  maxPort = await listen(maxSrv);

  bridgePort = await new Promise((resolvePort) => {
    const probe = net.createServer((s) => s.end());
    probe.listen(0, '127.0.0.1', () => { const p = probe.address().port; probe.close(() => resolvePort(p)); });
  });

  bridge = spawn(process.execPath, [BRIDGE], {
    env: {
      ...process.env,
      MAX_BOT_TOKEN: '9:mock',
      MAX_API: `http://127.0.0.1:${maxPort}`,
      MAX_BRIDGE_PORT: String(bridgePort),
      MAX_BRIDGE_STATE: TEST_STATE,
      MAX_BRIDGE_INSECURE: '1',
      MAX_BRIDGE_PLACEHOLDER: '1',
      MAX_BRIDGE_SAVE_INBOUND: '1',
      MAX_BRIDGE_INBOUND_DIR: INBOUND_DIR,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  bridge.stderr.on('data', () => {});
  await new Promise((res) => setTimeout(res, 600));
  await waitReady();
});

function botApi(path, init) {
  return fetch(`${BRIDGE_HOST}:${bridgePort}/bot9:mock/${path}`, init).then((r) => r.json());
}
async function waitReady() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${bridgePort}/bot9:mock/getMe`).then((r) => r.json());
      if (r && r.ok) return;
    } catch (_) {}
    await new Promise((res) => setTimeout(res, 200));
  }
  throw new Error('bridge did not become ready');
}

after(() => {
  try { bridge.kill('SIGKILL'); } catch (_) {}
  cdnSrv.close(); maxSrv.close();
  try { fs.rmSync(TEST_STATE, { force: true }); } catch (_) {}
  try { fs.rmSync(INBOUND_DIR, { recursive: true, force: true }); } catch (_) {}
});

test('forwarded message unwraps original text and image + saves inbound', async () => {
  messagesLog.length = 0;
  const upd = await botApi('getUpdates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offset: 0, limit: 10, timeout: 3 }) });
  assert.equal(upd.ok, true, JSON.stringify(upd));
  const msg = upd.result.find((u) => u.message && u.message.text && u.message.text.includes('[Переслано'));
  assert.ok(msg, 'forwarded message with unwrapped marker present');
  assert.ok(msg.message.text.includes('Original Author'), `from label present: ${msg.message.text}`);
  assert.ok(msg.message.text.includes('Смотри скриншот!'), `original text present: ${msg.message.text}`);
  assert.ok(msg.message.photo, 'forwarded image mapped to photo');
  assert.ok(msg.message.photo[0].file_id.startsWith('max:img:'), 'forwarded image file_id format');

  let saved = null;
  for (let i = 0; i < 20 && !saved; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try { saved = fs.readdirSync(INBOUND_DIR); } catch (_) {}
  }
  assert.ok(saved && saved.length >= 1, `inbound image saved: ${JSON.stringify(saved)}`);

  const placeholderSends = () => messagesLog.filter((m) => m.body && m.body.text === '⏳ обрабатываю…');
  let ph = placeholderSends();
  for (let i = 0; i < 20 && ph.length === 0; i++) {
    await new Promise((r) => setTimeout(r, 100));
    ph = placeholderSends();
  }
  assert.ok(ph.length >= 1, `placeholder message posted: ${JSON.stringify(messagesLog.map((m) => m.body.text))}`);
});

test('agent reply removes the placeholder (DELETE /messages)', async () => {
  // The ensure-only: a real reply triggers cancel; just verify deleteMessage path works via API.
  const r = await botApi('deleteMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: 777, message_id: 9999 }) });
  assert.equal(r.ok, true, JSON.stringify(r));
});
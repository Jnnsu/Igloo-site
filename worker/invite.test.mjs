import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

import worker from './index.mjs';

const code = 'faca7157-aa53-4a11-a416-66c1412ddb3f';
const path = 'https://igloo.page/invite/' + code;
const env = { SUPABASE_URL: 'https://supabase.example', SUPABASE_PUBLISHABLE_KEY: 'local-key' };

test('the active invite shows the inviter in the web and OG titles and keeps descriptions and mobile destinations', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ nickname: '준수', has_avatar: false }));
  const response = await worker.fetch(new Request(path, { headers: { 'User-Agent': 'iPhone' } }), env);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
  assert.match(html, /data-copy-failure-message="[^"]*이 초대 링크를 다시 열어 주세요/);
  assert.match(html, /<title>준수님이 이글루로 초대했어요<\/title>/);
  assert.match(html, /<h1>준수님이<br>이글루로 초대했어요<\/h1>/);
  assert.match(html, /property="og:title" content="준수님이 이글루에 초대했어요"/);
  assert.match(html, /property="og:description" content="초대를 수락하면 바로 친구가 돼요\. 함께 목표를 쌓아가요"/);
  assert.match(html, /친구가 되어 서로의 목표를 함께 쌓아 보세요/);
  assert.match(html, /property="og:image" content="https:\/\/igloo\.page\/invite-assets\/og-image\.png"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.ok(html.includes('data-invite-link="' + path + '"'));
  assert.ok(html.includes('igloo://invite/' + code));
  assert.ok(html.includes('https://apps.apple.com/kr/app/id6819173666'));
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[0].pathname, '/rest/v1/rpc/get_web_friend_invite_preview');
  assert.deepEqual(JSON.parse(request.mock.calls[0].arguments[1].body), { p_code: code });
});

test('Android and the local development app have the appropriate links', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ nickname: '준수', has_avatar: false }));
  const response = await worker.fetch(new Request(path, { headers: { 'User-Agent': 'Android' } }), {
    ...env, INVITE_APP_SCHEME: 'igloo-dev', INVITE_SITE_ORIGIN: 'http://localhost:8090',
  });
  const html = await response.text();
  assert.ok(html.includes('https://play.google.com/store/apps/details?id=page.igloo.app'));
  assert.ok(html.includes('igloo-dev://invite/' + code));
  assert.ok(html.includes('data-invite-link="' + path + '"'));
  assert.ok(html.includes('http://localhost:8090/invite-assets/og-image.png'));
});

test('expired and malformed invite URLs display only the installation action', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json(null));
  for (const url of [path, 'https://igloo.page/invite/invalid']) {
    const response = await worker.fetch(new Request(url), env);
    const html = await response.text();
    assert.equal(response.status, 404);
    assert.ok(html.includes('초대가 만료됐어요'));
    assert.ok(html.includes('앱 설치하기'));
    assert.ok(!html.includes('://invite/') && !html.includes('data-invite-link'));
  }
  assert.equal(request.mock.callCount(), 1);
});

test('a backend outage offers retry and is kept separate from expiration', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  const response = await worker.fetch(new Request(path), env);
  assert.equal(response.status, 503);
  const html = await response.text();
  assert.match(html, /다시 시도/);
  assert.doesNotMatch(html, /초대가 만료됐어요/);
});

test('an unexpected legacy nickname response is never rendered', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json('QA nickname'));
  const response = await worker.fetch(new Request(path), env);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /QA nickname/);
});

test('non-invitation routes still use static assets and HEAD returns no body', async (t) => {
  const assets = { fetch: async () => new Response('existing homepage') };
  assert.equal(await (await worker.fetch(new Request('https://igloo.page/'), { ASSETS: assets })).text(), 'existing homepage');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ nickname: '준수', has_avatar: false }));
  const head = await worker.fetch(new Request(path, { method: 'HEAD' }), env);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('install copies the invitation before opening the store', async () => {
  const events = [];
  let click;
  const href = 'https://apps.apple.com/kr/app/id6819173666';
  runInNewContext(readFileSync(new URL('../public/invite-assets/invite.js', import.meta.url), 'utf8'), {
    document: {
      querySelector: () => ({
        dataset: { inviteLink: path },
        href,
        addEventListener: (_, listener) => { click = listener; },
      }),
    },
    navigator: { clipboard: { writeText: async (value) => { events.push(['copied', value]); } } },
    window: { location: { assign: (url) => events.push(['store', url]) } },
  });
  await click({ preventDefault() {} });
  assert.deepEqual(events, [['copied', path], ['store', href]]);
});

for (const [fallback, confirm, tail] of [
  [true, false, ['store']],
  [false, true, ['confirm', 'store']],
  [false, false, ['confirm']],
]) {
  test('copy fallback and confirmation: ' + tail.join(', '), async () => {
    const events = [];
    let click;
    const field = { style: {}, focus() {}, select() {}, setSelectionRange() {}, remove() {} };
    const message = '앱 설치 후 이 초대 링크를 다시 열어 주세요.';
    const install = {
      href: 'https://apps.apple.com/kr/app/id6819173666',
      dataset: { inviteLink: path, copyFailureMessage: message },
      addEventListener: (_, listener) => { click = listener; },
    };
    runInNewContext(readFileSync(new URL('../public/invite-assets/invite.js', import.meta.url), 'utf8'), {
      document: {
        querySelector: () => install,
        createElement: () => field,
        body: { append() {} },
        execCommand: () => { events.push('fallback copy'); return fallback; },
      },
      navigator: { clipboard: { writeText: async () => {
        events.push('clipboard denied');
        throw new Error('Permission denied');
      } } },
      window: {
        confirm: (text) => { assert.equal(text, message); events.push('confirm'); return confirm; },
        location: { assign: () => events.push('store') },
      },
    });
    await click({ preventDefault() {} });
    assert.deepEqual(events, ['clipboard denied', 'fallback copy', ...tail]);
  });
}

test('the published profile photo uses the same-origin invite route and falls back when missing', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.pathname.endsWith('/get_web_friend_invite_preview')) {
      return Response.json({ nickname: '<q>&', has_avatar: true });
    }
    assert.equal(url.pathname, '/functions/v1/web-friend-invite-avatar');
    assert.deepEqual([...url.searchParams], [['code', code]]);
    return new Response('photo', { headers: { 'Content-Type': 'image/jpeg' } });
  });
  const page = await worker.fetch(new Request(path), env);
  const html = await page.text();
  assert.ok(html.includes('src="/invite/' + code + '/avatar"'));
  assert.match(html, /&lt;q&gt;&amp;님이/);
  assert.doesNotMatch(html, /<q>/);
  const image = await worker.fetch(new Request(path + '/avatar'), env);
  assert.equal(image.headers.get('Cache-Control'), 'no-store');
  assert.equal(await image.text(), 'photo');

  fetch.mock.mockImplementation(async () => new Response(null, { status: 404 }));
  const assets = { fetch: async (request) => {
    assert.equal(new URL(request.url).pathname, '/invite-assets/profile-default.png');
    return new Response('default avatar', { headers: { 'Content-Type': 'image/png' } });
  } };
  const fallback = await worker.fetch(new Request(path + '/avatar'), { ...env, ASSETS: assets });
  assert.equal(fallback.headers.get('Cache-Control'), 'no-store');
  assert.equal(await fallback.text(), 'default avatar');
});

import { renderFriendInvite } from './invite-page.mjs';

const SITE_ORIGIN = 'https://igloo.page';
const INVITE_PREFIX = '/invite/';
const INVITE_CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEFAULT_AVATAR = '/invite-assets/profile-default.png';
const SUPABASE_TIMEOUT_MS = 4000;
const IOS_STORE_URL = 'https://apps.apple.com/kr/app/id6819173666';
const ANDROID_STORE_URL = 'https://play.google.com/store/apps/details?id=page.igloo.app';

async function lookupInvitePreview(code, env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error('Invite lookup is not configured');
  }
  const response = await fetch(new URL('/rest/v1/rpc/get_web_friend_invite_preview', env.SUPABASE_URL), {
    method: 'POST',
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_code: code }),
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('Invite lookup failed');
  const preview = await response.json();
  if (preview === null) return null;
  if (typeof preview?.nickname === 'string' && preview.nickname.trim()
      && typeof preview.has_avatar === 'boolean') return preview;
  throw new Error('Unexpected invite lookup response');
}

async function serveInviteAvatar(request, env, code) {
  try {
    const url = new URL('/functions/v1/web-friend-invite-avatar', env.SUPABASE_URL);
    url.searchParams.set('code', code);
    const response = await fetch(url, {
      method: request.method,
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
    });
    const contentType = response.headers.get('Content-Type');
    if (response.ok && ['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      return new Response(response.body, {
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
  } catch {
    // A missing or temporarily unavailable photo uses the normal avatar.
  }
  const fallback = await env.ASSETS.fetch(
    new Request(new URL(DEFAULT_AVATAR, request.url), { method: request.method }),
  );
  const headers = new Headers(fallback.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(fallback.body, { status: fallback.status, headers });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/invite' && !pathname.startsWith(INVITE_PREFIX)) {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const segment = pathname.slice(INVITE_PREFIX.length).replace(/\/$/, '');
    const isAvatar = segment.endsWith('/avatar');
    const codeSegment = isAvatar ? segment.slice(0, -'/avatar'.length) : segment;
    const code = INVITE_CODE.test(codeSegment) ? codeSegment.toLowerCase() : undefined;
    if (isAvatar) {
      return code ? serveInviteAvatar(request, env, code) : new Response(null, { status: 404 });
    }
    let preview = null;
    let unavailable = false;
    if (code) {
      try {
        preview = await lookupInvitePreview(code, env);
      } catch {
        unavailable = true;
      }
    }

    const origin = env.INVITE_SITE_ORIGIN || SITE_ORIGIN;
    const inviteUrl = new URL(code ? INVITE_PREFIX + code : INVITE_PREFIX, origin).href;
    const scheme = env.INVITE_APP_SCHEME === 'igloo-dev' ? 'igloo-dev' : 'igloo';
    const storeUrl = /Android/i.test(request.headers.get('User-Agent') || '') ? ANDROID_STORE_URL : IOS_STORE_URL;
    const clipboardInviteUrl = code ? new URL(INVITE_PREFIX + code, SITE_ORIGIN).href : undefined;
    const body = renderFriendInvite({
      preview, unavailable, code, inviteUrl, clipboardInviteUrl, origin, scheme, storeUrl,
    });
    return new Response(request.method === 'HEAD' ? null : body, {
      status: unavailable ? 503 : preview ? 200 : 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    });
  },
};

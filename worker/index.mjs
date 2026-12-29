import { renderFriendInvite } from './invite-page.mjs';
import { getReviewInviteProfile, reviewAvatarResponse } from './review-invite.mjs';

const SITE_ORIGIN = 'https://igloo.page';
const INVITE_PREFIX = '/invite/';
const INVITE_CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUPABASE_TIMEOUT_MS = 4000;
const IOS_STORE_URL = 'https://apps.apple.com/kr/app/id6819173666';
const ANDROID_STORE_URL = 'https://play.google.com/store/apps/details?id=page.igloo.app';

async function lookupInviteActive(code, env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error('Invite lookup is not configured');
  }
  const response = await fetch(new URL('/rest/v1/rpc/is_web_friend_invite_active', env.SUPABASE_URL), {
    method: 'POST',
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_code: code }),
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('Invite lookup failed');
  const active = await response.json();
  if (typeof active === 'boolean') return active;
  throw new Error('Unexpected invite lookup response');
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

    const avatarSuffix = '/review-avatar';
    const wantsReviewAvatar = pathname.endsWith(avatarSuffix);
    const invitePath = wantsReviewAvatar ? pathname.slice(0, -avatarSuffix.length) : pathname;
    const segment = invitePath.slice(INVITE_PREFIX.length).replace(/\/$/, '');
    const code = INVITE_CODE.test(segment) ? segment.toLowerCase() : undefined;
    const reviewProfile = code ? await getReviewInviteProfile(code) : undefined;
    if (wantsReviewAvatar && !reviewProfile) {
      return new Response(null, { status: 404 });
    }
    let active = false;
    let unavailable = false;
    if (code) {
      try {
        active = await lookupInviteActive(code, env);
      } catch {
        unavailable = true;
      }
    }

    if (wantsReviewAvatar) {
      return active
        ? reviewAvatarResponse(request)
        : new Response(null, { status: unavailable ? 503 : 404, headers: { 'Cache-Control': 'no-store' } });
    }

    const origin = env.INVITE_SITE_ORIGIN || SITE_ORIGIN;
    const inviteUrl = new URL(code ? INVITE_PREFIX + code : INVITE_PREFIX, origin).href;
    const scheme = env.INVITE_APP_SCHEME === 'igloo-dev' ? 'igloo-dev' : 'igloo';
    const storeUrl = /Android/i.test(request.headers.get('User-Agent') || '') ? ANDROID_STORE_URL : IOS_STORE_URL;
    const clipboardInviteUrl = code ? new URL(INVITE_PREFIX + code, SITE_ORIGIN).href : undefined;
    const body = renderFriendInvite({
      active, unavailable, code, inviteUrl, clipboardInviteUrl, origin, scheme, storeUrl, reviewProfile,
    });
    return new Response(request.method === 'HEAD' ? null : body, {
      status: unavailable ? 503 : active ? 200 : 404,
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

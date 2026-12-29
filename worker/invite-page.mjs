const TEXT = {
  title: (nickname) => nickname + '님이 이글루로 초대했어요',
  ogTitle: (nickname) => nickname + '님이 이글루에 초대했어요',
  description: '친구가 되어 서로의 목표를 함께 쌓아 보세요',
  ogDescription: '초대를 수락하면 바로 친구가 돼요. 함께 목표를 쌓아가요',
  install: '앱 설치하기',
  installAndAccept: '앱 설치하고 초대 수락하기',
  copyFailure: '앱 설치 후 이 초대 링크를 다시 열어 주세요. 스토어로 이동할까요?',
  open: '이미 앱이 있다면 앱에서 열기',
  expired: '초대가 만료됐어요',
  unavailable: '일시적인 오류가 생겼어요. 잠시 후 다시 시도해 주세요',
  retry: '다시 시도',
};

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function renderFriendInvite({ preview, unavailable, code, inviteUrl, clipboardInviteUrl, origin, scheme, storeUrl }) {
  const active = Boolean(preview);
  const title = active ? TEXT.title(preview.nickname) : unavailable ? TEXT.unavailable : TEXT.expired;
  const ogTitle = active ? TEXT.ogTitle(preview.nickname) : title;
  const ogDescription = active ? TEXT.ogDescription : '';
  const imageUrl = new URL('/invite-assets/og-image.png', origin).href;
  const avatar = preview?.has_avatar ? '/invite/' + code + '/avatar' : '/invite-assets/profile-default.png';
  const body = active
    ? `<div class="invite-details">
         <img class="avatar" src="${avatar}" width="80" height="80" alt="">
         <h1>${escapeHtml(preview.nickname)}님이<br>이글루로 초대했어요</h1>
         <p>${TEXT.description}</p>
       </div>`
    : `<h1>${escapeHtml(title)}</h1>`;
  const contentClass = active ? 'invited' : unavailable ? 'status' : 'expired';
  const actions = active
    ? `<a class="button primary" href="${escapeHtml(storeUrl)}" data-invite-link="${escapeHtml(clipboardInviteUrl)}" data-copy-failure-message="${escapeHtml(TEXT.copyFailure)}">${TEXT.installAndAccept}</a>
       <a class="button secondary" href="${scheme}://invite/${code}">${TEXT.open}</a>`
    : unavailable
      ? `<a class="button primary" href="${escapeHtml(inviteUrl)}">${TEXT.retry}</a>`
      : `<a class="button primary" href="${escapeHtml(storeUrl)}">${TEXT.install}</a>`;

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#0a0a0c">
  <title>${escapeHtml(title)}</title>
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Igloo">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:title" content="${escapeHtml(ogTitle)}">
  <meta property="og:description" content="${escapeHtml(ogDescription)}">
  <meta property="og:url" content="${escapeHtml(inviteUrl)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <link rel="preload" href="/fonts/pretendard-500.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/pretendard-700.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/invite-assets/unbounded-bold.ttf" as="font" type="font/ttf" crossorigin>
  <script src="/fonts/ready.js" data-pretendard="500 700" data-wordmark></script>
  <link rel="stylesheet" href="/invite-assets/invite.css">
  ${active ? '<script src="/invite-assets/invite.js" defer></script>' : ''}
</head>
<body>
  <div class="page">
    <header class="header"><span class="wordmark">igloo</span></header>
    <main class="content ${contentClass}">${body}</main>
    <footer class="actions">${actions}</footer>
  </div>
</body>
</html>`;
}

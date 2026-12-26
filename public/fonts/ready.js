(() => {
  if (!window.FontFace || !document.fonts) return;

  const script = document.currentScript;
  const fonts = script.dataset.pretendard.split(' ').map(
    (weight) => new FontFace('Pretendard', `url(/fonts/pretendard-${weight}.woff2)`, { weight }),
  );
  if (script.hasAttribute('data-wordmark')) {
    fonts.push(
      new FontFace('Unbounded', 'url(/invite-assets/unbounded-bold.ttf)', { weight: '700' }),
    );
  }

  document.documentElement.setAttribute('data-fonts-pending', '');
  let waiting = true;
  const timeout = setTimeout(() => finish(), 2500);

  function finish(loadedFonts = []) {
    if (!waiting) return;
    waiting = false;
    clearTimeout(timeout);
    loadedFonts.forEach((font) => document.fonts.add(font));
    document.documentElement.removeAttribute('data-fonts-pending');
  }

  Promise.all(fonts.map((font) => font.load())).then(finish, () => finish());
})();

const install = document.querySelector('[data-invite-link]');

function copyWithoutClipboardApi(value) {
  const field = document.createElement('textarea');
  field.value = value;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.focus();
  field.select();
  field.setSelectionRange(0, field.value.length);
  try {
    document.execCommand('copy');
  } finally {
    field.remove();
  }
}

install?.addEventListener('click', async (event) => {
  event.preventDefault();
  const { inviteLink } = install.dataset;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(inviteLink);
    else copyWithoutClipboardApi(inviteLink);
  } catch {
    // Installing the app remains available even when the browser denies clipboard access.
  } finally {
    window.location.assign(install.href);
  }
});

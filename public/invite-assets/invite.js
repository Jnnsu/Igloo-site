const install = document.querySelector('[data-invite-link]');
let copying = false;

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
    return document.execCommand('copy');
  } finally {
    field.remove();
  }
}

async function copyInvite(value) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Some in-app browsers expose the Clipboard API but reject writes.
    }
  }
  return copyWithoutClipboardApi(value);
}

install?.addEventListener('click', async (event) => {
  event.preventDefault();
  if (copying) return;
  copying = true;

  try {
    const copied = await copyInvite(install.dataset.inviteLink).catch(() => false);
    if (copied || window.confirm(install.dataset.copyFailureMessage)) {
      window.location.assign(install.href);
    }
  } finally {
    copying = false;
  }
});

const publicArena = 'https://cherler.github.io/xiamimate-game-agent-lab/';

export function challengeURL(game, params, location = window.location) {
  const url = new URL(location.href);
  const host = url.hostname;
  const privateAddress = /^(?:127|10)\.|^192\.168\.|^172\.(?:1[6-9]|2\d|3[01])\.|^169\.254\./.test(host);
  const local = url.protocol === 'file:' || privateAddress || host === '[::1]' ||
    host === 'localhost' || host.endsWith('.local') || host.endsWith('.localhost');
  const destination = local ? new URL(publicArena) : url;
  destination.search = '';
  destination.hash = game + '?' + new URLSearchParams(params).toString();
  return destination.href;
}

// Some embedded browsers support neither the system share sheet nor clipboard access.
function showSelectableLink(title, url, caption) {
  const dialog = document.createElement('dialog');
  dialog.className = 'challenge-link';
  dialog.setAttribute('aria-label', title);
  const label = document.createElement('label');
  label.textContent = caption;
  const field = document.createElement('input');
  field.type = 'url';
  field.readOnly = true;
  field.value = url;
  label.append(field);
  const done = document.createElement('button');
  done.type = 'button';
  done.textContent = '完成';
  done.onclick = () => dialog.close();
  dialog.append(label, done);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog);
  dialog.showModal();
  field.focus();
  field.select();
}

export async function shareChallenge(title, url, caption = '复制挑战链接') {
  if (navigator.share) {
    try {
      await navigator.share({title, url});
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    showSelectableLink(title, url, caption);
    return 'manual';
  }
}

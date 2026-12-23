// An open page reconnects by itself when the server restarts. If the code has changed since, the page has to reload.
let version = '';
export function reloadIfChanged(stream) {
  stream.addEventListener('version', (e) => {
    if (version && version !== e.data) location.reload();
    version = e.data;
  });
}

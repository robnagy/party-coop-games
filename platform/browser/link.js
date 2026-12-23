// The phone's link to the server.
export let id = null;
try { id = localStorage.getItem('party-id'); } catch {}
export function setId(next) {
  id = next;
  try { if (id) localStorage.setItem('party-id', id); else localStorage.removeItem('party-id'); } catch {}
}
export async function post(action, data) {
  try {
    const r = await fetch('/api/' + action, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ id, ...data }) });
    return await r.json();
  } catch { return { error:'No connection. Check you are on the same wifi.' }; }
}

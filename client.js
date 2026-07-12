/* AssetFlow API bridge. The UI remains usable as a demo, while this bridge
   hydrates it from the production API once the user enters the workspace. */
const API = '/api';
let authToken = localStorage.getItem('assetflow_token');
async function api(path, options = {}) {
  const response = await fetch(API + path, { ...options, headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}), ...(options.headers || {}) } });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Request failed');
  return payload;
}
async function connectWorkspace() {
  try {
    const session = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'alex@northstar.test', password: 'Demo@123' }) });
    authToken = session.token; localStorage.setItem('assetflow_token', authToken);
    const remoteAssets = await api('/assets');
    assets.splice(0, assets.length, ...remoteAssets.map(a => ({ tag: a.tag, name: a.name, cat: a.category, holder: a.holder || '—', status: a.status, loc: a.location || '—', due: a.expected_return || '', bookable: Boolean(a.bookable), id: a.id })));
    const stats = await api('/dashboard');
    document.querySelector('.workspace strong').textContent = 'Northstar Labs · Live';
    document.getElementById('api-status').textContent = `Live API · ${stats.available} assets ready`;
    view('dashboard'); toast('Connected to AssetFlow API');
  } catch (error) { toast('API unavailable — demo data mode'); }
}
document.querySelector('header').insertAdjacentHTML('beforeend', '<button id="connect-api" class="secondary" style="margin-left:12px">Connect live workspace</button><small id="api-status" style="margin-left:10px;color:#728078">Demo mode</small>');
document.getElementById('connect-api').addEventListener('click', connectWorkspace);

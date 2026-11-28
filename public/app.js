// Distrolabs — TikTok Live x Roblox Bridge (Claymorphism 3D Audio Converter Theme)
const DEFAULT_REMOTE_BACKEND = 'https://environments-quad-increased-dude.trycloudflare.com';
const isVercelHost = window.location.hostname.endsWith('.vercel.app');
let API_BASE = (
  localStorage.getItem('distrolabs_backend_url') ||
  (isVercelHost ? DEFAULT_REMOTE_BACKEND : '')
).replace(/\/+$/, '');
let currentRoomId = null;
let currentConfig = null;
let socket = null;

// ==========================================
// THEME ENGINE (Distrolabs Audio Palette)
// ==========================================
const COLOR_PALETTE = [
  { id: 'white',  accent: '#ffffff', dark: '#c4c9d4', glow: 'rgba(255,255,255,0.22)', text: '#0f172a' },
  { id: 'cyan',   accent: '#22d3ee', dark: '#0891b2', glow: 'rgba(34,211,238,0.28)',  text: '#082f49' },
  { id: 'teal',   accent: '#2dd4bf', dark: '#0d9488', glow: 'rgba(45,212,191,0.28)',  text: '#042f2e' },
  { id: 'green',  accent: '#4ade80', dark: '#16a34a', glow: 'rgba(74,222,128,0.28)',  text: '#052e16' },
  { id: 'lime',   accent: '#a3e635', dark: '#65a30d', glow: 'rgba(163,230,53,0.28)',  text: '#1a2e05' },
  { id: 'amber',  accent: '#fbbf24', dark: '#d97706', glow: 'rgba(251,191,36,0.28)',  text: '#451a03' },
  { id: 'orange', accent: '#fb923c', dark: '#ea580c', glow: 'rgba(251,146,60,0.28)',  text: '#431407' },
  { id: 'rose',   accent: '#fb7185', dark: '#e11d48', glow: 'rgba(251,113,133,0.28)', text: '#4c0519' },
  { id: 'pink',   accent: '#f472b6', dark: '#db2777', glow: 'rgba(244,114,182,0.28)', text: '#500724' },
  { id: 'purple', accent: '#c084fc', dark: '#9333ea', glow: 'rgba(192,132,252,0.28)', text: '#3b0764' },
  { id: 'indigo', accent: '#818cf8', dark: '#4f46e5', glow: 'rgba(129,140,248,0.28)', text: '#1e1b4b' },
  { id: 'blue',   accent: '#60a5fa', dark: '#2563eb', glow: 'rgba(96,165,250,0.28)',  text: '#172554' },
];

function applyThemeMode(mode) {
  const html = document.documentElement;
  if (mode === 'light') {
    html.classList.remove('dark');
    html.classList.add('light');
    document.getElementById('themeLightBtn')?.classList.add('clay-btn-accent');
    document.getElementById('themeDarkBtn')?.classList.remove('clay-btn-accent');
  } else {
    html.classList.remove('light');
    html.classList.add('dark');
    document.getElementById('themeDarkBtn')?.classList.add('clay-btn-accent');
    document.getElementById('themeLightBtn')?.classList.remove('clay-btn-accent');
  }
  localStorage.setItem('distrolabs_theme_mode', mode);
}

function applyAccentColor(id) {
  const item = COLOR_PALETTE.find((c) => c.id === id) || COLOR_PALETTE[0];
  const root = document.documentElement.style;
  root.setProperty('--accent', item.accent);
  root.setProperty('--accent-dark', item.dark);
  root.setProperty('--accent-glow', item.glow);
  root.setProperty('--accent-text', item.text);
  localStorage.setItem('distrolabs_accent', item.id);

  document.querySelectorAll('.clay-swatch').forEach((el) => {
    el.classList.toggle('active', el.dataset.color === item.id);
  });
}

function initThemeUI() {
  const grid = document.getElementById('colorPaletteGrid');
  grid.innerHTML = '';
  COLOR_PALETTE.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'clay-swatch';
    btn.dataset.color = c.id;
    btn.title = c.id;
    btn.style.background = `linear-gradient(180deg, ${c.accent} 0%, ${c.dark} 100%)`;
    btn.addEventListener('click', () => applyAccentColor(c.id));
    grid.appendChild(btn);
  });

  document.getElementById('themeDarkBtn').addEventListener('click', () => applyThemeMode('dark'));
  document.getElementById('themeLightBtn').addEventListener('click', () => applyThemeMode('light'));

  applyThemeMode(localStorage.getItem('distrolabs_theme_mode') || 'dark');
  applyAccentColor(localStorage.getItem('distrolabs_accent') || 'white');
}

// ==========================================
// DOM ELEMENTS
// ==========================================
const els = {
  splashScreen: document.getElementById('splashScreen'),
  splashStatus: document.getElementById('splashStatus'),
  tiktokDot: document.getElementById('tiktokDot'),
  tiktokStatusText: document.getElementById('tiktokStatusText'),
  robloxDot: document.getElementById('robloxDot'),
  robloxStatusText: document.getElementById('robloxStatusText'),
  roomIdDisplay: document.getElementById('roomIdDisplay'),
  copyRoomLinkBtn: document.getElementById('copyRoomLinkBtn'),
  switchRoomInput: document.getElementById('switchRoomInput'),
  switchRoomBtn: document.getElementById('switchRoomBtn'),
  newRoomBtn: document.getElementById('newRoomBtn'),
  backendBanner: document.getElementById('backendBanner'),
  backendUrlInput: document.getElementById('backendUrlInput'),
  saveBackendUrlBtn: document.getElementById('saveBackendUrlBtn'),
  usernameInput: document.getElementById('usernameInput'),
  connectBtn: document.getElementById('connectBtn'),
  disconnectBtn: document.getElementById('disconnectBtn'),
  viewerCount: document.getElementById('viewerCount'),
  queueCount: document.getElementById('queueCount'),
  statGifts: document.getElementById('statGifts'),
  statChats: document.getElementById('statChats'),
  statLikes: document.getElementById('statLikes'),
  statSent: document.getElementById('statSent'),
  feedList: document.getElementById('feedList'),
  clearFeedBtn: document.getElementById('clearFeedBtn'),
  rulesTableBody: document.getElementById('rulesTableBody'),
  addRuleBtn: document.getElementById('addRuleBtn'),
  cancelRuleBtn: document.getElementById('cancelRuleBtn'),
  ruleForm: document.getElementById('ruleForm'),
  settingsForm: document.getElementById('settingsForm'),
  serverScriptCode: document.getElementById('serverScriptCode'),
  clientScriptCode: document.getElementById('clientScriptCode'),
  toast: document.getElementById('toast'),
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2800);
}

function apiUrl(path) {
  const sep = path.includes('?') ? '&' : '?';
  const roomQuery = currentRoomId ? `${sep}room=${encodeURIComponent(currentRoomId)}` : '';
  return `${API_BASE}${path}${roomQuery}`;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==========================================
// BOTTOM NAVIGATION TABS
// ==========================================
const TAB_IDS = ['dashboard', 'mappings', 'roblox', 'theme'];

document.querySelectorAll('.nav-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.nav-tab-btn').forEach((b) => {
      b.classList.toggle('clay-btn-accent', b.dataset.tab === target);
    });
    TAB_IDS.forEach((id) => {
      document.getElementById(`tab-${id}`).classList.toggle('hidden', id !== target);
    });
    if (target === 'roblox') loadScripts();
  });
});

// ==========================================
// ROOM INITIALIZATION
// ==========================================
async function initRoom() {
  try {
    const health = await fetch(`${API_BASE}/health`);
    if (!health.ok) throw new Error('Health check failed');
    els.backendBanner.classList.add('hidden');
  } catch {
    els.backendBanner.classList.remove('hidden');
    els.backendUrlInput.value = API_BASE;
    els.roomIdDisplay.textContent = 'Backend offline';
    hideSplash();
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  let roomId = urlParams.get('room') || localStorage.getItem('distrolabs_room_id');

  if (!roomId) {
    const res = await fetch(`${API_BASE}/api/rooms/new`, { method: 'POST' });
    const data = await res.json();
    roomId = data.roomId;
  }

  await setRoom(roomId);
  hideSplash();
}

function hideSplash() {
  setTimeout(() => {
    els.splashScreen?.classList.add('hidden-splash');
  }, 450);
}

async function setRoom(roomId) {
  currentRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  localStorage.setItem('distrolabs_room_id', currentRoomId);

  const url = new URL(window.location.href);
  url.searchParams.set('room', currentRoomId);
  window.history.replaceState({}, '', url.toString());

  els.roomIdDisplay.textContent = currentRoomId;
  connectSocket();
  await loadConfig();
  await loadScripts();
}

function connectSocket() {
  if (socket) socket.disconnect();
  socket = io(API_BASE || undefined, { transports: ['websocket', 'polling'] });
  socket.on('connect', () => {
    if (currentRoomId) socket.emit('join_room', currentRoomId);
  });
  socket.on('state', renderStatus);
  socket.on('feed', appendFeed);
  socket.on('feed_history', (history) => {
    els.feedList.innerHTML = '';
    if (!history.length) {
      els.feedList.innerHTML = '<div class="py-16 text-center text-xs text-muted">Belum ada event masuk. Hubungkan ke TikTok Live atau coba Simulator.</div>';
      return;
    }
    history.forEach(appendFeed);
  });
}

// Room Controls
els.copyRoomLinkBtn.addEventListener('click', async () => {
  await navigator.clipboard.writeText(window.location.href);
  showToast('Link Room berhasil di-copy!');
});

els.switchRoomBtn.addEventListener('click', () => {
  const target = els.switchRoomInput.value.trim();
  if (!target) return showToast('Masukkan Kode Room terlebih dahulu!');
  els.switchRoomInput.value = '';
  setRoom(target);
  showToast(`Berpindah ke Room: ${target}`);
});

els.newRoomBtn.addEventListener('click', async () => {
  const res = await fetch(`${API_BASE}/api/rooms/new`, { method: 'POST' });
  const data = await res.json();
  setRoom(data.roomId);
  showToast(`Room baru dibuat: ${data.roomId}`);
});

els.saveBackendUrlBtn.addEventListener('click', () => {
  API_BASE = els.backendUrlInput.value.trim().replace(/\/+$/, '');
  localStorage.setItem('distrolabs_backend_url', API_BASE);
  initRoom();
});

// ==========================================
// LIVE STATUS & FEED
// ==========================================
function renderStatus(state) {
  if (state.tiktokStatus === 'connected') {
    els.tiktokDot.className = 'status-dot on';
    els.tiktokStatusText.textContent = `@${state.tiktokUsername}`;
    els.connectBtn.classList.add('hidden');
    els.disconnectBtn.classList.remove('hidden');
  } else if (state.tiktokStatus === 'connecting') {
    els.tiktokDot.className = 'status-dot warn';
    els.tiktokStatusText.textContent = 'Menghubungkan...';
    els.connectBtn.classList.add('hidden');
    els.disconnectBtn.classList.remove('hidden');
  } else {
    els.tiktokDot.className = 'status-dot off';
    els.tiktokStatusText.textContent = 'TikTok: Offline';
    els.connectBtn.classList.remove('hidden');
    els.disconnectBtn.classList.add('hidden');
  }

  if (state.robloxConnected) {
    els.robloxDot.className = 'status-dot on';
    els.robloxStatusText.textContent = 'Roblox: Terhubung';
  } else if (state.openCloudEnabled) {
    els.robloxDot.className = 'status-dot on';
    els.robloxStatusText.textContent = 'Roblox: Open Cloud';
  } else {
    els.robloxDot.className = 'status-dot off';
    els.robloxStatusText.textContent = 'Roblox: Menunggu';
  }

  els.viewerCount.textContent = state.viewerCount ?? 0;
  els.queueCount.textContent = state.queueSize ?? 0;
  els.statGifts.textContent = state.stats?.gifts ?? 0;
  els.statChats.textContent = state.stats?.chats ?? 0;
  els.statLikes.textContent = state.stats?.likes ?? 0;
  els.statSent.textContent = state.stats?.sentToRoblox ?? 0;
}

const FEED_BORDER = {
  gift: 'border-rose-500',
  chat: 'border-cyan-400',
  like: 'border-amber-400',
  follow: 'border-emerald-400',
  share: 'border-purple-400',
  system: 'border-slate-500',
};

function appendFeed(entry) {
  if (els.feedList.querySelector('.text-center')) els.feedList.innerHTML = '';

  const div = document.createElement('div');
  const borderCls = FEED_BORDER[entry.type] || FEED_BORDER.system;
  div.className = `rounded-xl border-l-4 ${borderCls} px-3 py-2 text-xs`;
  div.style.background = 'var(--bg-input)';

  const time = new Date(entry.timestamp || Date.now()).toLocaleTimeString('id-ID');
  div.innerHTML = `
    <div class="flex items-center justify-between text-[11px] text-muted mb-0.5">
      <strong class="text-[var(--text-main)]">${escapeHtml(entry.user || 'System')}</strong>
      <span>${time}</span>
    </div>
    <div>${escapeHtml(entry.text || '')}</div>
    ${entry.action ? `<span class="mt-1 inline-block rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">→ Roblox: ${escapeHtml(entry.action)}</span>` : ''}
  `;
  els.feedList.prepend(div);

  while (els.feedList.children.length > 60) {
    els.feedList.removeChild(els.feedList.lastChild);
  }
}

// ==========================================
// CONFIG & MAPPINGS
// ==========================================
async function loadConfig() {
  const res = await fetch(apiUrl('/api/config'));
  currentConfig = await res.json();
  els.usernameInput.value = currentConfig.tiktokUsername || '';
  document.getElementById('pollModeCheck').checked = !!currentConfig.pollMode;
  document.getElementById('secretKeyInput').value = currentConfig.robloxSecret || '';
  document.getElementById('signApiKeyInput').value = currentConfig.signApiKey || '';
  document.getElementById('settingsBackendUrl').value = API_BASE;
  document.getElementById('openCloudCheck').checked = !!currentConfig.openCloud?.enabled;
  document.getElementById('universeIdInput').value = currentConfig.openCloud?.universeId || '';
  document.getElementById('openCloudKeyInput').value = currentConfig.openCloud?.apiKey || '';
  document.getElementById('topicInput').value = currentConfig.openCloud?.topic || 'TikTokLiveEvents';
  renderRules();
}

const BADGE_STYLE = {
  gift: 'bg-rose-500/20 text-rose-400',
  chat: 'bg-cyan-500/20 text-cyan-400',
  like: 'bg-amber-500/20 text-amber-400',
  follow: 'bg-emerald-500/20 text-emerald-400',
  share: 'bg-purple-500/20 text-purple-400',
};

function renderRules() {
  els.rulesTableBody.innerHTML = '';
  (currentConfig?.mappings || []).forEach((rule) => {
    const tr = document.createElement('tr');
    const badge = BADGE_STYLE[rule.eventType] || 'bg-slate-500/20 text-slate-300';
    tr.innerHTML = `
      <td class="py-2.5 pr-3"><input type="checkbox" ${rule.enabled ? 'checked' : ''} data-toggle="${rule.id}" class="h-4 w-4" /></td>
      <td class="py-2.5 pr-3"><span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badge}">${rule.eventType}</span></td>
      <td class="py-2.5 pr-3 font-mono">${escapeHtml(rule.match)}</td>
      <td class="py-2.5 pr-3 font-bold">${escapeHtml(rule.action)}</td>
      <td class="py-2.5 pr-3 text-muted">${escapeHtml(rule.params?.message || '-')}</td>
      <td class="py-2.5 text-right"><button type="button" class="clay-btn px-2.5 py-1 text-[11px]" data-delete="${rule.id}">Hapus</button></td>
    `;
    els.rulesTableBody.appendChild(tr);
  });

  els.rulesTableBody.querySelectorAll('[data-toggle]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const rule = currentConfig.mappings.find((r) => r.id === cb.dataset.toggle);
      if (rule) {
        rule.enabled = cb.checked;
        await saveConfig();
      }
    });
  });

  els.rulesTableBody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      currentConfig.mappings = currentConfig.mappings.filter((r) => r.id !== btn.dataset.delete);
      await saveConfig();
      renderRules();
      showToast('Aturan dihapus.');
    });
  });
}

async function saveConfig() {
  const res = await fetch(apiUrl('/api/config'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentConfig),
  });
  currentConfig = await res.json();
}

// ==========================================
// ACTIONS & HANDLERS
// ==========================================
els.connectBtn.addEventListener('click', async () => {
  const username = els.usernameInput.value.trim().replace(/^@/, '');
  if (!username) return showToast('Masukkan username TikTok terlebih dahulu!');

  const res = await fetch(apiUrl('/api/tiktok/connect'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
  const data = await res.json();
  if (!res.ok) showToast(data.error || 'Gagal menghubungkan');
});

els.disconnectBtn.addEventListener('click', async () => {
  await fetch(apiUrl('/api/tiktok/disconnect'), { method: 'POST' });
  showToast('Koneksi TikTok diputus.');
});

const SIM_PRESETS = {
  rose: { type: 'gift', user: 'Budi_Live', giftName: 'Rose', repeatCount: 1 },
  galaxy: { type: 'gift', user: 'Sultan_ID', giftName: 'Galaxy', repeatCount: 1 },
  lompat: { type: 'chat', user: 'RinaGaming', comment: '!lompat' },
  lari: { type: 'chat', user: 'AndiSpeed', comment: '!lari' },
  terbang: { type: 'chat', user: 'DodiTroll', comment: '!terbang' },
  like: { type: 'like', user: 'TapTapMania', likeCount: 50 },
  follow: { type: 'follow', user: 'FollowerBaru' },
  share: { type: 'share', user: 'SahabatLive' },
};

document.querySelectorAll('[data-sim]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    await fetch(apiUrl('/api/simulate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(SIM_PRESETS[btn.dataset.sim]),
    });
    showToast('Event simulasi dikirim ke Roblox!');
  });
});

document.getElementById('sendCustomSimBtn').addEventListener('click', async () => {
  const payload = {
    type: 'direct',
    action: document.getElementById('simActionSelect').value,
    user: document.getElementById('simUserInput').value.trim() || 'DistroTester',
    message: document.getElementById('simMsgInput').value.trim() || 'Halo dari Distrolabs!',
  };
  await fetch(apiUrl('/api/simulate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  showToast(`Aksi "${payload.action}" dikirim!`);
});

els.clearFeedBtn.addEventListener('click', () => {
  els.feedList.innerHTML = '<div class="py-16 text-center text-xs text-muted">Log dibersihkan.</div>';
});

els.addRuleBtn.addEventListener('click', () => els.ruleForm.classList.toggle('hidden'));
els.cancelRuleBtn.addEventListener('click', () => els.ruleForm.classList.add('hidden'));

els.ruleForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const newRule = {
    id: 'rule-' + Date.now(),
    enabled: true,
    eventType: document.getElementById('ruleEventType').value,
    match: document.getElementById('ruleMatch').value.trim(),
    action: document.getElementById('ruleAction').value,
    params: {
      amount: Number(document.getElementById('rulePower').value) || 3,
      power: Number(document.getElementById('rulePower').value) || 50,
      duration: Number(document.getElementById('ruleDuration').value) || 8,
      message: document.getElementById('ruleMessage').value.trim(),
    },
  };
  currentConfig.mappings.push(newRule);
  await saveConfig();
  renderRules();
  els.ruleForm.reset();
  els.ruleForm.classList.add('hidden');
  showToast('Aturan baru ditambahkan!');
});

els.settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const newBackend = document.getElementById('settingsBackendUrl').value.trim().replace(/\/+$/, '');
  if (newBackend !== API_BASE) {
    API_BASE = newBackend;
    localStorage.setItem('distrolabs_backend_url', API_BASE);
    await initRoom();
    showToast('URL Backend diperbarui!');
    return;
  }

  currentConfig.pollMode = document.getElementById('pollModeCheck').checked;
  currentConfig.robloxSecret = document.getElementById('secretKeyInput').value.trim() || currentConfig.robloxSecret;
  currentConfig.signApiKey = document.getElementById('signApiKeyInput').value.trim();
  currentConfig.openCloud = {
    enabled: document.getElementById('openCloudCheck').checked,
    universeId: document.getElementById('universeIdInput').value.trim(),
    apiKey: document.getElementById('openCloudKeyInput').value.trim(),
    topic: document.getElementById('topicInput').value.trim() || 'TikTokLiveEvents',
  };
  await saveConfig();
  await loadScripts();
  showToast('Konfigurasi tersimpan!');
});

async function loadScripts() {
  if (!currentRoomId) return;
  const [srvRes, cliRes] = await Promise.all([
    fetch(apiUrl('/api/scripts/server')),
    fetch(`${API_BASE}/api/scripts/client`),
  ]);
  els.serverScriptCode.textContent = await srvRes.text();
  els.clientScriptCode.textContent = await cliRes.text();
}

document.getElementById('copyServerScriptBtn').addEventListener('click', async () => {
  await navigator.clipboard.writeText(els.serverScriptCode.textContent);
  showToast('Server Script di-copy!');
});

document.getElementById('copyClientScriptBtn').addEventListener('click', async () => {
  await navigator.clipboard.writeText(els.clientScriptCode.textContent);
  showToast('Client UI Script di-copy!');
});

// Boot
lucide.createIcons();
initThemeUI();
initRoom();

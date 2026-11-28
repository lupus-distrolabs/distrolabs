const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');
const { Server } = require('socket.io');
const tiktokLib = require('tiktok-live-connector');

const TikTokConnection = tiktokLib.TikTokLiveConnection || tiktokLib.WebcastPushConnection;
const WebcastEvent = tiktokLib.WebcastEvent || {
  GIFT: 'gift',
  CHAT: 'chat',
  LIKE: 'like',
  FOLLOW: 'follow',
  SHARE: 'share',
  ROOM_USER: 'roomUser',
  STREAM_END: 'streamEnd',
};
const ControlEvent = tiktokLib.ControlEvent || {
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
};

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.resolve(__dirname, '..');
const ROOMS_DIR = path.join(ROOT_DIR, 'data', 'rooms');
const SERVER_LUA_PATH = path.join(ROOT_DIR, 'roblox', 'TikTokBridgeServer.lua');
const CLIENT_LUA_PATH = path.join(ROOT_DIR, 'roblox', 'TikTokNotifyClient.lua');

fs.mkdirSync(ROOMS_DIR, { recursive: true });

// ==========================================
// DEFAULT MAPPINGS & ROOM STORAGE
// ==========================================
function defaultMappings() {
  return [
    {
      id: 'rule-rose',
      enabled: true,
      eventType: 'gift',
      match: 'Rose',
      action: 'spawn_part',
      params: { amount: 3, message: 'mengirim Rose! Hujan bola jatuh!' },
    },
    {
      id: 'rule-any-gift',
      enabled: true,
      eventType: 'gift',
      match: '*',
      action: 'confetti',
      params: { amount: 1, message: 'mengirim Gift!' },
    },
    {
      id: 'rule-galaxy',
      enabled: true,
      eventType: 'gift',
      match: 'Galaxy',
      action: 'spawn_bomb',
      params: { amount: 5, power: 80, message: 'mengirim GALAXY! Awas hujan bom!' },
    },
    {
      id: 'rule-chat-lompat',
      enabled: true,
      eventType: 'chat',
      match: '!lompat',
      action: 'high_jump',
      params: { power: 120, duration: 8, message: 'memicu Lompat Tinggi!' },
    },
    {
      id: 'rule-chat-lari',
      enabled: true,
      eventType: 'chat',
      match: '!lari',
      action: 'speed_boost',
      params: { power: 45, duration: 8, message: 'memberi Speed Boost!' },
    },
    {
      id: 'rule-chat-terbang',
      enabled: true,
      eventType: 'chat',
      match: '!terbang',
      action: 'fling',
      params: { power: 90, message: 'melempar player ke udara!' },
    },
    {
      id: 'rule-like-50',
      enabled: true,
      eventType: 'like',
      match: '50',
      action: 'speed_boost',
      params: { power: 36, duration: 6, message: 'mencapai 50 Like! Speed Boost!' },
    },
    {
      id: 'rule-follow',
      enabled: true,
      eventType: 'follow',
      match: '*',
      action: 'notify',
      params: { message: 'baru saja Follow! Terima kasih!' },
    },
    {
      id: 'rule-share',
      enabled: true,
      eventType: 'share',
      match: '*',
      action: 'giant',
      params: { duration: 10, message: 'membagikan Live! Player jadi Raksasa!' },
    },
  ];
}

function sanitizeRoomId(id) {
  const clean = String(id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, 32);
}

function generateRoomId() {
  return 'room-' + crypto.randomBytes(4).toString('hex');
}

function generateSecret() {
  return 'key-' + crypto.randomBytes(8).toString('hex');
}

function roomConfigPath(roomId) {
  return path.join(ROOMS_DIR, `${roomId}.json`);
}

function loadRoomConfig(roomId) {
  const filePath = roomConfigPath(roomId);
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    const cfg = {
      roomId,
      tiktokUsername: '',
      signApiKey: '',
      robloxSecret: generateSecret(),
      pollMode: true,
      openCloud: {
        enabled: false,
        universeId: '',
        apiKey: '',
        topic: 'TikTokLiveEvents',
      },
      mappings: defaultMappings(),
    };
    saveRoomConfig(roomId, cfg);
    return cfg;
  }
}

function saveRoomConfig(roomId, cfg) {
  fs.writeFileSync(roomConfigPath(roomId), JSON.stringify(cfg, null, 2), 'utf8');
}

// ==========================================
// MULTI-USER ROOM MANAGER
// ==========================================
const rooms = new Map();

function getOrCreateRoom(rawRoomId) {
  const roomId = sanitizeRoomId(rawRoomId);
  if (!roomId) throw new Error('Room ID tidak valid.');

  if (!rooms.has(roomId)) {
    const config = loadRoomConfig(roomId);
    rooms.set(roomId, {
      id: roomId,
      config,
      tiktokClient: null,
      eventQueue: [],
      feedHistory: [],
      likeAccumulator: 0,
      lastActivityAt: Date.now(),
      state: {
        tiktokStatus: 'offline',
        tiktokUsername: config.tiktokUsername || '',
        viewerCount: 0,
        lastRobloxPollAt: 0,
        stats: { gifts: 0, chats: 0, likes: 0, sentToRoblox: 0 },
      },
    });
  }

  const room = rooms.get(roomId);
  room.lastActivityAt = Date.now();
  return room;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.set('trust proxy', true);
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(ROOT_DIR, 'public')));

function getPublicState(room) {
  const robloxConnected = Date.now() - room.state.lastRobloxPollAt < 5000;
  return {
    roomId: room.id,
    tiktokStatus: room.state.tiktokStatus,
    tiktokUsername: room.state.tiktokUsername,
    viewerCount: room.state.viewerCount,
    robloxConnected,
    openCloudEnabled: !!(
      room.config.openCloud?.enabled &&
      room.config.openCloud?.universeId &&
      room.config.openCloud?.apiKey
    ),
    queueSize: room.eventQueue.length,
    stats: room.state.stats,
    activeRoomsCount: rooms.size,
  };
}

function broadcastState(room) {
  io.to(room.id).emit('state', getPublicState(room));
}

function pushFeed(room, entry) {
  const item = { timestamp: Date.now(), ...entry };
  room.feedHistory.unshift(item);
  if (room.feedHistory.length > 60) room.feedHistory.pop();
  io.to(room.id).emit('feed', item);
}

// Periodically refresh Roblox connected badge & clean up idle rooms
setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms.entries()) {
    broadcastState(room);
    // Auto-disconnect TikTok & evict from RAM if completely idle for 2 hours
    if (now - room.lastActivityAt > 2 * 60 * 60 * 1000 && room.state.tiktokStatus === 'offline') {
      rooms.delete(id);
    }
  }
}, 4000);

// ==========================================
// DISPATCH TO ROBLOX
// ==========================================
async function publishOpenCloud(room, command) {
  const oc = room.config.openCloud;
  if (!oc?.enabled || !oc.universeId || !oc.apiKey) return;

  const topic = encodeURIComponent(oc.topic || 'TikTokLiveEvents');
  const url = `https://apis.roblox.com/messaging-service/v1/universes/${encodeURIComponent(oc.universeId)}/topics/${topic}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-api-key': oc.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: JSON.stringify(command) }),
    });
    if (!res.ok) {
      pushFeed(room, { type: 'system', user: 'Open Cloud', text: `Gagal kirim Open Cloud (${res.status})` });
    }
  } catch (err) {
    console.error(`[Room ${room.id} OpenCloud]`, err.message);
  }
}

function dispatchToRoblox(room, command) {
  if (room.config.pollMode) {
    room.eventQueue.push(command);
    if (room.eventQueue.length > 100) room.eventQueue.shift();
  }
  if (room.config.openCloud?.enabled) {
    publishOpenCloud(room, command);
  }
  room.state.stats.sentToRoblox += 1;
  broadcastState(room);
}

// ==========================================
// MAPPING ENGINE (PER ROOM)
// ==========================================
function matchRules(room, eventType, detailValue) {
  const active = (room.config.mappings || []).filter((r) => r.enabled && r.eventType === eventType);
  if (!active.length) return [];

  if (eventType === 'gift') {
    const target = String(detailValue || '').toLowerCase();
    const exact = active.filter((r) => r.match !== '*' && r.match.toLowerCase() === target);
    if (exact.length) return exact;
    return active.filter((r) => r.match === '*');
  }

  if (eventType === 'chat') {
    const text = String(detailValue || '').trim().toLowerCase();
    return active.filter((r) => {
      if (r.match === '*') return true;
      const m = r.match.toLowerCase();
      return text === m || text.startsWith(m + ' ');
    });
  }

  return active;
}

function handleTikTokEvent(room, type, payload) {
  room.lastActivityAt = Date.now();
  const user = payload.user || 'Penonton';

  if (type === 'gift') {
    const giftName = payload.giftName || 'Gift';
    const repeatCount = Number(payload.repeatCount) || 1;
    room.state.stats.gifts += repeatCount;

    const rules = matchRules(room, 'gift', giftName);
    let triggeredAction = null;

    rules.forEach((rule) => {
      triggeredAction = rule.action;
      dispatchToRoblox(room, {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        action: rule.action,
        params: {
          ...rule.params,
          amount: (Number(rule.params?.amount) || 1) * Math.min(repeatCount, 5),
        },
        source: { type: 'gift', user, detail: giftName, count: repeatCount },
      });
    });

    pushFeed(room, {
      type: 'gift',
      user: `@${user}`,
      text: `Mengirim ${repeatCount}x ${giftName}`,
      action: triggeredAction,
    });
    broadcastState(room);
    return;
  }

  if (type === 'chat') {
    const comment = payload.comment || '';
    room.state.stats.chats += 1;

    const rules = matchRules(room, 'chat', comment);
    let triggeredAction = null;

    rules.forEach((rule) => {
      triggeredAction = rule.action;
      dispatchToRoblox(room, {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        action: rule.action,
        params: rule.params || {},
        source: { type: 'chat', user, detail: comment },
      });
    });

    pushFeed(room, {
      type: 'chat',
      user: `@${user}`,
      text: comment,
      action: triggeredAction,
    });
    broadcastState(room);
    return;
  }

  if (type === 'like') {
    const count = Number(payload.likeCount) || 1;
    room.state.stats.likes += count;
    room.likeAccumulator += count;

    const rules = matchRules(room, 'like');
    let triggeredAction = null;

    rules.forEach((rule) => {
      const threshold = Math.max(1, Number(rule.match) || 50);
      if (room.likeAccumulator >= threshold) {
        room.likeAccumulator = room.likeAccumulator % threshold;
        triggeredAction = rule.action;
        dispatchToRoblox(room, {
          id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          action: rule.action,
          params: rule.params || {},
          source: { type: 'like', user, count },
        });
      }
    });

    if (triggeredAction) {
      pushFeed(room, {
        type: 'like',
        user: `@${user}`,
        text: `Memberi +${count} Like (Target tercapai!)`,
        action: triggeredAction,
      });
    }
    broadcastState(room);
    return;
  }

  if (type === 'follow' || type === 'share') {
    const rules = matchRules(room, type);
    let triggeredAction = null;

    rules.forEach((rule) => {
      triggeredAction = rule.action;
      dispatchToRoblox(room, {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        action: rule.action,
        params: rule.params || {},
        source: { type, user },
      });
    });

    pushFeed(room, {
      type,
      user: `@${user}`,
      text: type === 'follow' ? 'Baru saja Follow!' : 'Membagikan Live!',
      action: triggeredAction,
    });
    broadcastState(room);
  }
}

// ==========================================
// TIKTOK LIVE CONNECTION (PER ROOM)
// ==========================================
async function disconnectTikTok(room) {
  if (room.tiktokClient) {
    try {
      room.tiktokClient.disconnect();
    } catch {}
    room.tiktokClient = null;
  }
  room.state.tiktokStatus = 'offline';
  room.state.viewerCount = 0;
  broadcastState(room);
}

async function connectTikTok(room, username) {
  await disconnectTikTok(room);

  const cleanUser = String(username || '').trim().replace(/^@/, '');
  if (!cleanUser) throw new Error('Username TikTok tidak boleh kosong.');

  room.config.tiktokUsername = cleanUser;
  saveRoomConfig(room.id, room.config);

  room.state.tiktokUsername = cleanUser;
  room.state.tiktokStatus = 'connecting';
  broadcastState(room);
  pushFeed(room, { type: 'system', user: 'System', text: `Menghubungkan ke TikTok Live @${cleanUser}...` });

  const options = {
    enableExtendedGiftInfo: true,
    processInitialData: false,
  };
  if (room.config.signApiKey || process.env.TIKTOK_SIGN_API_KEY) {
    options.signApiKey = room.config.signApiKey || process.env.TIKTOK_SIGN_API_KEY;
  }

  const client = new TikTokConnection(cleanUser, options);
  room.tiktokClient = client;

  client.on(WebcastEvent.GIFT, (data) => {
    const giftType = data.giftDetails?.giftType ?? data.giftType;
    if (giftType === 1 && !data.repeatEnd) return;

    const user = data.user?.uniqueId || data.uniqueId || 'Penonton';
    const giftName = data.giftDetails?.giftName || data.giftName || 'Gift';
    const repeatCount = data.repeatCount || 1;
    handleTikTokEvent(room, 'gift', { user, giftName, repeatCount });
  });

  client.on(WebcastEvent.CHAT, (data) => {
    const user = data.user?.uniqueId || data.uniqueId || 'Penonton';
    handleTikTokEvent(room, 'chat', { user, comment: data.comment || '' });
  });

  client.on(WebcastEvent.LIKE, (data) => {
    const user = data.user?.uniqueId || data.uniqueId || 'Penonton';
    handleTikTokEvent(room, 'like', { user, likeCount: data.likeCount || 1 });
  });

  client.on(WebcastEvent.FOLLOW, (data) => {
    const user = data.user?.uniqueId || data.uniqueId || 'Penonton';
    handleTikTokEvent(room, 'follow', { user });
  });

  client.on(WebcastEvent.SHARE, (data) => {
    const user = data.user?.uniqueId || data.uniqueId || 'Penonton';
    handleTikTokEvent(room, 'share', { user });
  });

  client.on(WebcastEvent.ROOM_USER, (data) => {
    room.state.viewerCount = data.viewerCount || 0;
    broadcastState(room);
  });

  client.on(WebcastEvent.STREAM_END, () => {
    pushFeed(room, { type: 'system', user: 'TikTok', text: 'Live stream telah berakhir.' });
    disconnectTikTok(room);
  });

  client.on(ControlEvent.DISCONNECTED, () => {
    if (room.state.tiktokStatus !== 'offline') {
      pushFeed(room, { type: 'system', user: 'TikTok', text: 'Koneksi TikTok terputus.' });
      room.state.tiktokStatus = 'offline';
      broadcastState(room);
    }
  });

  client.on(ControlEvent.ERROR, (err) => {
    console.error(`[Room ${room.id} TikTok Error]`, err?.message || err);
  });

  try {
    const roomState = await client.connect();
    room.state.tiktokStatus = 'connected';
    pushFeed(room, {
      type: 'system',
      user: 'TikTok',
      text: `Terhubung ke LIVE @${cleanUser} (Room ID: ${roomState?.roomId || '-'})`,
    });
    broadcastState(room);
    return roomState;
  } catch (err) {
    room.state.tiktokStatus = 'offline';
    room.tiktokClient = null;
    const msg = err?.message || 'Gagal terhubung (pastikan akun sedang LIVE).';
    pushFeed(room, { type: 'system', user: 'Error', text: `Gagal konek @${cleanUser}: ${msg}` });
    broadcastState(room);
    throw new Error(msg);
  }
}

// ==========================================
// MIDDLEWARE: RESOLVE ROOM FROM REQUEST
// ==========================================
function requireRoom(req, res, next) {
  const rawId = req.query.room || req.headers['x-room-id'] || req.body?.roomId;
  const cleanId = sanitizeRoomId(rawId);
  if (!cleanId) {
    return res.status(400).json({ error: 'Parameter room diperlukan.' });
  }
  req.room = getOrCreateRoom(cleanId);
  next();
}

// ==========================================
// REST API ENDPOINTS
// ==========================================
app.get('/health', (req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) });
});

app.post('/api/rooms/new', (req, res) => {
  const roomId = generateRoomId();
  const room = getOrCreateRoom(roomId);
  res.json({ ok: true, roomId: room.id, config: room.config });
});

app.get('/api/status', requireRoom, (req, res) => {
  res.json(getPublicState(req.room));
});

app.get('/api/config', requireRoom, (req, res) => {
  res.json(req.room.config);
});

app.post('/api/config', requireRoom, (req, res) => {
  const { roomId: _ignore, ...updates } = req.body || {};
  req.room.config = { ...req.room.config, ...updates, roomId: req.room.id };
  saveRoomConfig(req.room.id, req.room.config);
  broadcastState(req.room);
  res.json(req.room.config);
});

app.post('/api/tiktok/connect', requireRoom, async (req, res) => {
  try {
    const { username } = req.body;
    await connectTikTok(req.room, username);
    res.json({ ok: true, state: getPublicState(req.room) });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/tiktok/disconnect', requireRoom, async (req, res) => {
  await disconnectTikTok(req.room);
  res.json({ ok: true });
});

// Simulator endpoint
app.post('/api/simulate', requireRoom, (req, res) => {
  const { type } = req.body;
  if (type === 'direct') {
    const action = req.body.action || 'notify';
    const user = req.body.user || 'Tester';
    const message = req.body.message || 'Test dari Web Dashboard!';
    dispatchToRoblox(req.room, {
      id: `sim-${Date.now()}`,
      timestamp: Date.now(),
      action,
      params: { amount: 3, power: 80, duration: 8, message },
      source: { type: 'info', user, detail: 'Simulator' },
    });
    pushFeed(req.room, { type: 'system', user: `@${user} (Sim)`, text: message, action });
    return res.json({ ok: true });
  }

  handleTikTokEvent(req.room, type, req.body);
  res.json({ ok: true });
});

// Roblox HTTP Polling endpoint (per-room isolated!)
app.get('/api/roblox/poll', requireRoom, (req, res) => {
  const key = req.query.key || req.headers['x-bridge-key'];
  if (req.room.config.robloxSecret && key !== req.room.config.robloxSecret) {
    return res.status(401).json({ error: 'Invalid secret key' });
  }

  req.room.state.lastRobloxPollAt = Date.now();
  const events = req.room.eventQueue.splice(0, 25);
  broadcastState(req.room);
  res.json({ ok: true, roomId: req.room.id, events });
});

// Dynamic Roblox Script endpoints (pre-filled with public URL, Room ID & Secret Key)
app.get('/api/scripts/server', requireRoom, (req, res) => {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  const bridgeUrl = `${proto}://${host}`;

  let lua = fs.readFileSync(SERVER_LUA_PATH, 'utf8');
  lua = lua
    .replace(/BRIDGE_URL = ".*?"/, `BRIDGE_URL = "${bridgeUrl}"`)
    .replace(/ROOM_ID = ".*?"/, `ROOM_ID = "${req.room.id}"`)
    .replace(/SECRET_KEY = ".*?"/, `SECRET_KEY = "${req.room.config.robloxSecret}"`)
    .replace(/OPEN_CLOUD_TOPIC = ".*?"/, `OPEN_CLOUD_TOPIC = "${req.room.config.openCloud?.topic || 'TikTokLiveEvents'}"`);
  res.type('text/plain').send(lua);
});

app.get('/api/scripts/client', (req, res) => {
  const lua = fs.readFileSync(CLIENT_LUA_PATH, 'utf8');
  res.type('text/plain').send(lua);
});

// Socket.IO with Room Isolation
io.on('connection', (socket) => {
  let joinedRoomId = null;

  socket.on('join_room', (rawId) => {
    const cleanId = sanitizeRoomId(rawId);
    if (!cleanId) return;

    if (joinedRoomId) socket.leave(joinedRoomId);
    joinedRoomId = cleanId;
    socket.join(cleanId);

    const room = getOrCreateRoom(cleanId);
    socket.emit('state', getPublicState(room));
    socket.emit('feed_history', [...room.feedHistory].reverse());
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n================================================`);
  console.log(`  TikTok Live x Roblox Bridge (Multi-User Public)`);
  console.log(`  Listening on: http://0.0.0.0:${PORT}`);
  console.log(`================================================\n`);
});

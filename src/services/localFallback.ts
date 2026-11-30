/**
 * Browser-side standalone persistence fallback for Evolve when hosted statically on Vercel
 * (where the legacy Express + MySQL /api server is not mounted).
 */

const DB_KEY = 'evolve_standalone_db_v1';

interface LocalDb {
  users: any[];
  currentUserId: string | null;
  goals: any[];
  habits: any[];
  masters: any[];
  gratitude: any[];
  reviews: any[];
  music: any[];
  affirmationAudio: string | null;
  visionBoard: any;
  manifestations: any;
  preferences: any;
}

function loadDb(): LocalDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    users: [],
    currentUserId: null,
    goals: [],
    habits: [],
    masters: [],
    gratitude: [],
    reviews: [],
    music: [],
    affirmationAudio: null,
    visionBoard: { boardData: null, centerQuote: '', isCompleted: false },
    manifestations: { current: null, accomplishedList: [] },
    preferences: {},
  };
}

function saveDb(db: LocalDb) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

const uid = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function handleLocalApi(endpoint: string, method: string, bodyRaw?: any): any {
  const db = loadDb();
  const body = typeof bodyRaw === 'string' ? JSON.parse(bodyRaw || '{}') : (bodyRaw || {});
  const path = endpoint.split('?')[0];

  // ---- Auth ----
  if (path === '/auth/me') {
    const user = db.users.find((u) => u.id === db.currentUserId) || null;
    if (!user) {
      const err: any = new Error('Not signed in');
      err.status = 401;
      throw err;
    }
    return { user };
  }

  if (path === '/auth/signup' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const existing = db.users.find((u) => u.email === email);
    if (existing) {
      db.currentUserId = existing.id;
      saveDb(db);
      return { user: existing, status: 'approved' };
    }
    const user = {
      id: uid('usr'),
      name: String(body.name || email.split('@')[0] || 'Evolve User'),
      email,
      phone: body.phone || '',
      vibeName: body.vibeName || 'Focused',
      role: 'USER',
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    db.currentUserId = user.id;
    saveDb(db);
    return { user, status: 'approved' };
  }

  if (path === '/auth/login' && method === 'POST') {
    const idf = String(body.identifier || body.email || '').trim().toLowerCase();
    let user = db.users.find((u) => u.email === idf || u.name.toLowerCase() === idf);
    if (!user) {
      // Auto-create local profile so first-time users on Vercel can sign in smoothly
      user = {
        id: uid('usr'),
        name: idf.includes('@') ? idf.split('@')[0] : idf || 'Evolve User',
        email: idf.includes('@') ? idf : `${idf || 'user'}@evolve.local`,
        role: 'USER',
        status: 'approved',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }
    db.currentUserId = user.id;
    saveDb(db);
    return { user };
  }

  if (path === '/auth/status') return { status: 'approved' };
  if (path === '/auth/logout') {
    db.currentUserId = null;
    saveDb(db);
    return { ok: true };
  }

  // ---- Goals ----
  if (path === '/goals' && method === 'GET') return db.goals;
  if (path === '/goals' && method === 'POST') {
    const item = { id: uid('goal'), milestones: [], journal: [], progress: 0, ...body };
    db.goals.unshift(item);
    saveDb(db);
    return item;
  }
  const goalMatch = path.match(/^\/goals\/([^/]+)$/);
  if (goalMatch && method === 'PUT') {
    db.goals = db.goals.map((g) => (g.id === goalMatch[1] ? { ...g, ...body } : g));
    saveDb(db);
    return db.goals.find((g) => g.id === goalMatch[1]);
  }
  if (goalMatch && method === 'DELETE') {
    db.goals = db.goals.filter((g) => g.id !== goalMatch[1]);
    saveDb(db);
    return null;
  }

  // ---- Habits ----
  if (path === '/habits' && method === 'GET') return db.habits;
  if (path === '/habits' && method === 'POST') {
    const item = { id: uid('hab'), history: {}, streak: 0, ...body };
    db.habits.unshift(item);
    saveDb(db);
    return item;
  }
  const habMatch = path.match(/^\/habits\/([^/]+)$/);
  if (habMatch && method === 'PUT') {
    db.habits = db.habits.map((h) => (h.id === habMatch[1] ? { ...h, ...body } : h));
    saveDb(db);
    return db.habits.find((h) => h.id === habMatch[1]);
  }
  if (habMatch && method === 'DELETE') {
    db.habits = db.habits.filter((h) => h.id !== habMatch[1]);
    saveDb(db);
    return null;
  }
  const histMatch = path.match(/^\/habits\/([^/]+)\/history\/([^/]+)$/);
  if (histMatch && method === 'PUT') {
    db.habits = db.habits.map((h) => {
      if (h.id !== histMatch[1]) return h;
      const history = { ...(h.history || {}), [histMatch[2]]: Boolean(body.completed) };
      const streak = Object.values(history).filter(Boolean).length;
      return { ...h, history, streak };
    });
    saveDb(db);
    return db.habits.find((h) => h.id === histMatch[1]);
  }

  // ---- Masters ----
  if (path === '/masters' && method === 'GET') return db.masters;
  if (path === '/masters' && method === 'POST') {
    const item = { id: uid('mst'), ...body };
    db.masters.unshift(item);
    saveDb(db);
    return item;
  }
  const mstMatch = path.match(/^\/masters\/([^/]+)$/);
  if (mstMatch && method === 'PUT') {
    db.masters = db.masters.map((m) => (m.id === mstMatch[1] ? { ...m, ...body } : m));
    saveDb(db);
    return db.masters.find((m) => m.id === mstMatch[1]);
  }
  if (mstMatch && method === 'DELETE') {
    db.masters = db.masters.filter((m) => m.id !== mstMatch[1]);
    saveDb(db);
    return null;
  }

  // ---- Gratitude ----
  if (path === '/gratitude' && method === 'GET') return db.gratitude;
  if (path === '/gratitude' && method === 'POST') {
    const item = { id: uid('grat'), createdAt: new Date().toISOString(), ...body };
    db.gratitude.unshift(item);
    saveDb(db);
    return item;
  }
  const gratMatch = path.match(/^\/gratitude\/([^/]+)$/);
  if (gratMatch && method === 'DELETE') {
    db.gratitude = db.gratitude.filter((x) => x.id !== gratMatch[1]);
    saveDb(db);
    return null;
  }

  // ---- Reviews ----
  if (path === '/reviews' && method === 'GET') return db.reviews;
  if (path === '/reviews' && method === 'POST') {
    const item = { id: uid('rev'), createdAt: new Date().toISOString(), ...body };
    db.reviews.unshift(item);
    saveDb(db);
    return item;
  }
  if (path === '/reviews' && method === 'DELETE') {
    db.reviews = [];
    saveDb(db);
    return null;
  }

  // ---- Music / Vision / Manifestations / Preferences ----
  if (path === '/music' && method === 'GET') return db.music;
  if (path === '/music' && method === 'POST') {
    const item = { id: uid('mus'), ...body };
    db.music.unshift(item);
    saveDb(db);
    return item;
  }
  if (path === '/affirmation-audio' && method === 'GET') return { base64Audio: db.affirmationAudio };
  if (path === '/affirmation-audio' && method === 'POST') {
    db.affirmationAudio = body.base64Audio || null;
    saveDb(db);
    return { ok: true };
  }
  if (path === '/vision-board' && method === 'GET') return db.visionBoard;
  if (path === '/vision-board' && method === 'PUT') {
    db.visionBoard = { ...db.visionBoard, ...body };
    saveDb(db);
    return db.visionBoard;
  }
  if (path === '/manifestations' && method === 'GET') return db.manifestations;
  if (path === '/manifestations' && method === 'PUT') {
    db.manifestations = { ...db.manifestations, ...body };
    saveDb(db);
    return db.manifestations;
  }
  if (path === '/preferences' && method === 'GET') return { preferences: db.preferences };
  if (path === '/preferences' && method === 'PUT') {
    db.preferences = { ...db.preferences, ...(body.preferences || {}) };
    saveDb(db);
    return { preferences: db.preferences };
  }

  return [];
}

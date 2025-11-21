require('dotenv').config();

const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);

const { initDb } = require('./db');
const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const { requirePageAuth } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

const SESSION_SECRET = process.env.SESSION_SECRET || 'rahasia_session_default';

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session
app.use(session({
  store: new SQLiteStore({
    db: 'sessions.sqlite',
    dir: path.join(__dirname)
  }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 6 } // 6 jam
}));

// Static
const publicDir = path.join(__dirname, '..', 'public');
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

app.use(express.static(publicDir));
app.use('/uploads', express.static(uploadsDir));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
// Return profile images by reading uploads folder (public URLs)
app.get('/api/profile', (_req, res) => {
  try {
    const files = fs.readdirSync(uploadsDir)
      .filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f))
      .map(f => ({ name: f, url: '/uploads/' + f }));
    // sort by name (or could sort by mtime)
    res.json(files.map(x => x.url));
  } catch (e) {
    res.status(500).json({ message: 'Gagal membaca uploads' });
  }
});
app.get('/login', (_req, res) => {
  res.sendFile(path.join(publicDir, 'login.html'));
});

// Protect admin page
app.get('/admin', requirePageAuth, (_req, res) => {
  res.sendFile(path.join(publicDir, 'admin.html'));
});

// Init DB and start
initDb({
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'admin123'
}).then(() => {
  app.listen(PORT, () => {
    console.log(`Server jalan di http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Gagal init DB:', err);
  process.exit(1);
});
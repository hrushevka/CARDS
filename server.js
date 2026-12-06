const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const SECRET = 'change-me-in-production';

const DB_PATH = path.join(__dirname, 'game.db');
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

const db = new sqlite3.Database(DB_PATH);

app.use(express.json({ limit: '10mb' }));
app.use(cors());
app.use(express.static(PUBLIC_DIR));
app.use('/uploads', express.static(UPLOAD_DIR));

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);
const upload = multer({ dest: UPLOAD_DIR });

// ---------- Инициализация таблиц ----------
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password TEXT, balance INTEGER DEFAULT 1000, is_admin INTEGER DEFAULT 0)`);
  
  // Убрали weight из карточек
  db.run(`CREATE TABLE IF NOT EXISTS cards (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, rarity TEXT, price INTEGER, image TEXT, emoji TEXT)`);
  
  // Добавили weights (шансы) в кейсы
  db.run(`CREATE TABLE IF NOT EXISTS cases (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, price INTEGER, icon TEXT, card_ids TEXT, weights TEXT, rarity TEXT)`);
  
  db.run(`CREATE TABLE IF NOT EXISTS inventory (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, card_id INTEGER, case_id INTEGER)`);
});

// ---------- Роуты ----------
app.use('/api', require('./routes/auth')(db, SECRET));
app.use('/api/cards', require('./routes/cards')(db, upload, SECRET));
app.use('/api/cases', require('./routes/cases')(db, SECRET));
app.use('/api/users', require('./routes/users')(db, SECRET));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found' }));

app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Сервер запущен: http://localhost:${PORT}`));
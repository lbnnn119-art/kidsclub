const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || 'kidsclub_secret_2026';

const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Иуук!',
  database: process.env.DB_NAME || 'kidsclub',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4'
});

app.use(cors());
app.use(express.json());
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

const PAGES = ['index.html', 'services.html', 'reviews.html', 'contacts.html', 'admin.html'];
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
PAGES.forEach((file) => {
  app.get(`/${file}`, (_req, res) => res.sendFile(path.join(__dirname, file)));
});

app.use((req, _res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  try {
    req.user = token ? jwt.verify(token, JWT_SECRET) : null;
  } catch (_) {
    req.user = null;
  }
  next();
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const requireAuth = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Требуется вход в кабинет' });
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Требуется вход в кабинет' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
};

const makeToken = (u) => jwt.sign(
  { id: u.id, role: u.role, full_name: u.full_name, email: u.email },
  JWT_SECRET,
  { expiresIn: '7d' }
);

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const pass = String(req.body.password || '');
  if (!email || !pass) return res.status(400).json({ error: 'Укажите email и пароль' });

  const [rows] = await db.query(
    'SELECT id, full_name, email, phone, password_hash, role FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  if (!rows.length) return res.status(401).json({ error: 'Пользователь с таким email не найден' });
  const ok = await bcrypt.compare(pass, rows[0].password_hash);
  if (!ok) return res.status(401).json({ error: 'Неверный пароль' });

  const user = {
    id: rows[0].id,
    full_name: rows[0].full_name,
    email: rows[0].email,
    phone: rows[0].phone,
    role: rows[0].role
  };
  res.json({ token: makeToken(user), user });
}));

app.post('/api/auth/register', wrap(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');
  if (!full_name || !email) return res.status(400).json({ error: 'Укажите имя и email' });
  if (password.length < 4) return res.status(400).json({ error: 'Укажите пароль не короче 4 символов' });

  const [dup] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (dup.length) return res.status(409).json({ error: 'Email уже занят' });

  const hash = await bcrypt.hash(password, 10);
  const [r] = await db.query(
    'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [full_name, email, phone, hash, 'user']
  );
  const user = { id: r.insertId, full_name, email, phone, role: 'user' };
  res.status(201).json({ token: makeToken(user), user });
}));

app.get('/api/auth/me', wrap(async (req, res) => {
  if (!req.user) return res.json({ user: null });
  const [rows] = await db.query(
    'SELECT id, full_name, email, phone, role FROM users WHERE id = ?',
    [req.user.id]
  );
  res.json({ user: rows[0] || null });
}));

app.get('/api/services', wrap(async (_req, res) => {
  const [rows] = await db.query('SELECT * FROM services ORDER BY id ASC');
  res.json(rows);
}));

app.post('/api/services', requireAdmin, wrap(async (req, res) => {
  const { title, age_group, age_label, duration_min, price_month, price_single, icon_url, summary } = req.body;
  if (!String(title || '').trim() || !String(summary || '').trim()) {
    return res.status(400).json({ error: 'Заполните название и описание направления' });
  }
  const [r] = await db.query(
    'INSERT INTO services (title, age_group, age_label, duration_min, price_month, price_single, icon_url, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      String(title).trim(),
      age_group || '2.5-4',
      String(age_label || '').trim(),
      Number(duration_min) || 45,
      Number(price_month) || 0,
      Number(price_single) || 0,
      icon_url || 'assets/prog-1.png',
      String(summary).trim()
    ]
  );
  const [rows] = await db.query('SELECT * FROM services WHERE id = ?', [r.insertId]);
  res.status(201).json(rows[0]);
}));

app.put('/api/services/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный ID' });
  const { title, age_group, age_label, duration_min, price_month, price_single, icon_url, summary } = req.body;
  if (!String(title || '').trim() || !String(summary || '').trim()) {
    return res.status(400).json({ error: 'Заполните название и описание направления' });
  }
  const [result] = await db.query(
    'UPDATE services SET title=?, age_group=?, age_label=?, duration_min=?, price_month=?, price_single=?, icon_url=?, summary=? WHERE id=?',
    [
      String(title).trim(),
      age_group || '2.5-4',
      String(age_label || '').trim(),
      Number(duration_min) || 45,
      Number(price_month) || 0,
      Number(price_single) || 0,
      icon_url || 'assets/prog-1.png',
      String(summary).trim(),
      id
    ]
  );
  if (!result.affectedRows) return res.status(404).json({ error: 'Направление не найдено' });
  const [rows] = await db.query('SELECT * FROM services WHERE id = ?', [id]);
  res.json(rows[0]);
}));

app.delete('/api/services/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный ID' });
  const [result] = await db.query('DELETE FROM services WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Направление не найдено' });
  res.json({ ok: true });
}));

app.get('/api/gallery', wrap(async (_req, res) => {
  const [rows] = await db.query(
    'SELECT g.*, s.title AS service_title FROM gallery g JOIN services s ON s.id = g.service_id ORDER BY g.id ASC'
  );
  res.json(rows);
}));

app.get('/api/reviews', wrap(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT r.id, r.user_id, r.service_id, s.title AS service_title, r.author_name, r.child_info, r.avatar_url, r.rating, r.comment_text, DATE_FORMAT(r.created_at, '%Y-%m-%d') AS created_at FROM reviews r LEFT JOIN services s ON s.id = r.service_id ORDER BY r.id DESC"
  );
  res.json(rows);
}));

app.post('/api/reviews', requireAuth, wrap(async (req, res) => {
  const { service_id, author_name, child_info, comment_text } = req.body;
  if (!String(author_name || '').trim() || !String(comment_text || '').trim()) {
    return res.status(400).json({ error: 'Заполните имя и текст отзыва' });
  }
  const srvId = Number(service_id);
  const [srvRows] = await db.query('SELECT id, title FROM services WHERE id = ? LIMIT 1', [srvId || 0]);
  if (!srvRows.length) return res.status(400).json({ error: 'Выбранное направление не найдено' });

  const [r] = await db.query(
    "INSERT INTO reviews (user_id, service_id, author_name, child_info, avatar_url, rating, comment_text, created_at) VALUES (?, ?, ?, ?, 'assets/avatar-1.png', 5, ?, CURDATE())",
    [req.user.id, srvRows[0].id, String(author_name).trim(), String(child_info || '').trim(), String(comment_text).trim()]
  );
  const [rows] = await db.query(
    "SELECT r.id, r.user_id, r.service_id, s.title AS service_title, r.author_name, r.child_info, r.avatar_url, r.rating, r.comment_text, DATE_FORMAT(r.created_at, '%Y-%m-%d') AS created_at FROM reviews r LEFT JOIN services s ON s.id = r.service_id WHERE r.id = ?",
    [r.insertId]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/reviews/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный ID' });
  const [result] = await db.query('DELETE FROM reviews WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Отзыв не найден' });
  res.json({ ok: true });
}));

app.post('/api/questions', wrap(async (req, res) => {
  const { name, contact, message } = req.body;
  if (!String(name || '').trim() || !String(contact || '').trim() || !String(message || '').trim()) {
    return res.status(400).json({ error: 'Заполните все поля формы' });
  }
  const [r] = await db.query(
    'INSERT INTO questions (user_id, sender_name, contact, message) VALUES (?, ?, ?, ?)',
    [req.user ? req.user.id : null, String(name).trim(), String(contact).trim(), String(message).trim()]
  );
  res.status(201).json({ id: r.insertId, status: 'new' });
}));

app.get('/api/questions', requireAdmin, wrap(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, user_id, sender_name, contact, message, status, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at FROM questions ORDER BY id DESC"
  );
  res.json(rows);
}));

app.patch('/api/questions/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный ID' });
  const status = req.body.status === 'answered' ? 'answered' : 'new';
  const [result] = await db.query('UPDATE questions SET status = ? WHERE id = ?', [status, id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Вопрос не найден' });
  res.json({ ok: true, status });
}));

app.delete('/api/questions/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный ID' });
  const [result] = await db.query('DELETE FROM questions WHERE id = ?', [id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Вопрос не найден' });
  res.json({ ok: true });
}));

app.get('/api/users', requireAdmin, wrap(async (_req, res) => {
  const [rows] = await db.query('SELECT id, full_name, email, phone, role FROM users ORDER BY id ASC');
  res.json(rows);
}));

app.use((err, _req, res, _next) => {
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Запись уже существует' });
  }
  if (err && err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: 'Нельзя удалить направление, к которому привязаны отзывы или фото' });
  }
  console.error(err);
  res.status(500).json({ error: 'Ошибка сервера' });
});

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
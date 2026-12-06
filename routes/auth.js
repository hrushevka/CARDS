const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

module.exports = (db, SECRET) => {
  const router = express.Router();

  const authMiddleware = (req, res, next) => {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.sendStatus(401);
    jwt.verify(token, SECRET, (err, user) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Заполни все поля' });
    const hash = await bcrypt.hash(password, 10);
    
    db.get(`SELECT COUNT(*) as count FROM users`, (err, row) => {
      const isFirstUser = (row.count === 0) ? 1 : 0;
      db.run(`INSERT INTO users (username, password, is_admin) VALUES (?, ?, ?)`, [username, hash, isFirstUser], function (err) {
        if (err) return res.status(400).json({ error: 'Логин занят' });
        res.json({ ok: true, is_admin: isFirstUser === 1 });
      });
    });
  });

  router.post('/login', (req, res) => {
    const { username, password } = req.body;
    db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, user) => {
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: 'Неверный логин или пароль' });
      }
      const token = jwt.sign({ id: user.id, username: user.username, is_admin: user.is_admin }, SECRET);
      res.json({ token, is_admin: user.is_admin });
    });
  });

  router.get('/userdata', authMiddleware, (req, res) => {
    db.get(`SELECT username, balance, is_admin FROM users WHERE id = ?`, [req.user.id], (err, user) => {
      if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
      
      db.all(`SELECT i.id AS inv_id, c.id AS card_id, c.name, c.image, c.emoji, c.price, c.rarity FROM inventory i JOIN cards c ON c.id = i.card_id WHERE i.user_id = ?`, [req.user.id], (err2, cards) => {
        // ВАЖНО: заменили rarities на card_ids
        db.all(`SELECT i.id AS inv_id, c.id AS case_id, c.name, c.icon, c.price, c.card_ids, c.rarity FROM inventory i JOIN cases c ON c.id = i.case_id WHERE i.user_id = ?`, [req.user.id], (err3, cases) => {
          
          res.json({
            username: user.username,
            balance: user.balance,
            is_admin: user.is_admin,
            inventory: {
              cards: (cards || []).map(c => ({
                id: c.inv_id, 
                card: { name: c.name, image: c.image, emoji: c.emoji, price: c.price, rarity: c.rarity }
              })),
              cases: (cases || []).map(c => ({
                id: c.inv_id,
                case: { 
                  id: c.case_id, 
                  name: c.name, 
                  icon: c.icon, 
                  price: c.price, 
                  card_ids: c.card_ids,
                  rarity: c.rarity || 'common'
                }
              }))
            }
          });
        });
      });
    });
  });

  return router;
};
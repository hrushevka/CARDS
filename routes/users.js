const express = require('express');
const jwt = require('jsonwebtoken');

module.exports = (db, SECRET) => {
  const router = express.Router();

  // Проверка на админа
  const adminOnly = (req, res, next) => {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.sendStatus(401);
    jwt.verify(token, SECRET, (err, user) => {
      if (err || !user.is_admin) return res.status(403).json({ error: 'Доступ запрещен' });
      req.user = user;
      next();
    });
  };

  // Получить всех игроков
  router.get('/', adminOnly, (req, res) => {
    db.all(`SELECT id, username, balance, is_admin FROM users ORDER BY id ASC`, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  });

  // Получить инвентарь конкретного игрока (ВАЖНО: Должно быть до /:id)
  router.get('/:id/inventory', adminOnly, (req, res) => {
    db.all(`SELECT i.id AS inv_id, c.name, c.icon, c.price FROM inventory i JOIN cases c ON c.id = i.case_id WHERE i.user_id = ?`, [req.params.id], (err, cases) => {
      db.all(`SELECT i.id AS inv_id, c.name, c.image, c.emoji, c.price FROM inventory i JOIN cards c ON c.id = i.card_id WHERE i.user_id = ?`, [req.params.id], (err2, cards) => {
        if (err || err2) return res.status(500).json({ error: 'Ошибка БД' });
        res.json({ cases: cases || [], cards: cards || [] });
      });
    });
  });

  // Удалить предмет из инвентаря игрока
  router.delete('/:id/inventory/:invId', adminOnly, (req, res) => {
    db.run(`DELETE FROM inventory WHERE id = ? AND user_id = ?`, [req.params.invId, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  // Выдать кейс игроку
  router.post('/:id/inventory/case/:caseId', adminOnly, (req, res) => {
    db.run(`INSERT INTO inventory (user_id, case_id) VALUES (?, ?)`, [req.params.id, req.params.caseId], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  // Выдать деньги
  router.post('/:id/balance', adminOnly, (req, res) => {
    const { amount } = req.body;
    db.run(`UPDATE users SET balance = balance + ? WHERE id = ?`, [amount, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  // Сделать/снять админа
  router.post('/:id/toggle-admin', adminOnly, (req, res) => {
    db.run(`UPDATE users SET is_admin = 1 - is_admin WHERE id = ?`, [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  // Удалить игрока
  router.delete('/:id', adminOnly, (req, res) => {
    db.run(`DELETE FROM users WHERE id = ?`, [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      db.run(`DELETE FROM inventory WHERE user_id = ?`, [req.params.id]);
      res.json({ ok: true });
    });
  });

  return router;
};
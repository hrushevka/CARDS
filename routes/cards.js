const express = require('express');
const jwt = require('jsonwebtoken');

module.exports = (db, upload, SECRET) => {
  const router = express.Router();

  router.get('/', (req, res) => {
    db.all(`SELECT * FROM cards ORDER BY id DESC`, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  });

  router.post('/', upload.single('image'), (req, res) => {
    const { name, rarity, price, emoji } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    db.run(
      `INSERT INTO cards (name, rarity, price, image, emoji) VALUES (?, ?, ?, ?, ?)`,
      [name, rarity, price, imageUrl, emoji || '🎁'],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true, id: this.lastID });
      }
    );
  });

  router.put('/:id', upload.single('image'), (req, res) => {
    const { name, rarity, price, emoji } = req.body;
    const id = req.params.id;
    
    if (req.file) {
      const imageUrl = `/uploads/${req.file.filename}`;
      db.run(`UPDATE cards SET name=?, rarity=?, price=?, image=?, emoji=? WHERE id=?`, 
        [name, rarity, price, imageUrl, emoji, id], function(err) {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ ok: true });
        });
    } else {
      db.run(`UPDATE cards SET name=?, rarity=?, price=?, emoji=? WHERE id=?`, 
        [name, rarity, price, emoji, id], function(err) {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ ok: true });
        });
    }
  });

  router.delete('/:id', (req, res) => {
    db.run(`DELETE FROM cards WHERE id = ?`, [req.params.id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  router.post('/:invId/sell', (req, res) => {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.sendStatus(401);
    
    jwt.verify(token, SECRET, (err, user) => { 
      if (err) return res.sendStatus(403);
      const invId = req.params.invId;
      
      db.get(`SELECT card_id FROM inventory WHERE id = ? AND user_id = ? AND card_id IS NOT NULL`, [invId, user.id], (err, inv) => {
        if (!inv) return res.status(404).json({ error: 'Карточка не найдена в инвентаре' });
        
        db.get(`SELECT price FROM cards WHERE id = ?`, [inv.card_id], (err, card) => {
          if (!card) return res.status(404).json({ error: 'Ошибка данных' });
          
          db.run(`UPDATE users SET balance = balance + ? WHERE id = ?`, [card.price, user.id], (err) => {
            db.run(`DELETE FROM inventory WHERE id = ?`, [invId], (err) => {
              db.get(`SELECT balance FROM users WHERE id = ?`, [user.id], (err, u) => {
                res.json({ ok: true, newBalance: u.balance });
              });
            });
          });
        });
      });
    });
  });

  return router;
};
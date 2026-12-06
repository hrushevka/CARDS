const express = require('express');
const jwt = require('jsonwebtoken');

module.exports = (db, SECRET) => {
  const router = express.Router();

  router.get('/', (req, res) => {
    db.all(`SELECT * FROM cases`, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  });

  router.post('/', (req, res) => {
    const { name, price, icon, cards, weights, rarity } = req.body; 
    if (!cards || !weights) return res.status(400).json({ error: 'Вы не выбрали карточки или веса' });
    
    db.run(
      `INSERT INTO cases (name, price, icon, card_ids, weights, rarity) VALUES (?, ?, ?, ?, ?, ?)`,
      [name, price, icon || '📦', cards, weights, rarity || 'common'],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true, id: this.lastID });
      }
    );
  });

  router.put('/:id', (req, res) => {
    const { name, price, icon, cards, weights, rarity } = req.body;
    if (!cards || !weights) return res.status(400).json({ error: 'Вы не выбрали карточки или веса' });
    
    db.run(`UPDATE cases SET name=?, price=?, icon=?, card_ids=?, weights=?, rarity=? WHERE id=?`, 
      [name, price, icon, cards, weights, rarity || 'common', req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true });
      });
  });

  router.delete('/:id', (req, res) => {
    db.run(`DELETE FROM cases WHERE id = ?`, [req.params.id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });

  // Получить карточки и их веса для рулетки
  router.get('/:id/cards', (req, res) => {
    db.get(`SELECT card_ids, weights FROM cases WHERE id = ?`, [req.params.id], (err, gameCase) => {
      if (!gameCase || !gameCase.card_ids) return res.json([]);
      
      const ids = gameCase.card_ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
      const wts = (gameCase.weights || '').split(',').map(w => parseFloat(w.trim()));
      
      if (ids.length === 0) return res.json([]);

      const placeholders = ids.map(() => '?').join(',');
      db.all(`SELECT * FROM cards WHERE id IN (${placeholders})`, ids, (err, cards) => {
        // Скрепляем карточки с их весами
        const result = ids.map((id, index) => {
          const card = cards.find(c => c.id === id);
          if (card) {
            return { ...card, weight: wts[index] || 0 };
          }
          return null;
        }).filter(c => c !== null);
        
        res.json(result);
      });
    });
  });

  router.post('/:id/buy', (req, res) => {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.sendStatus(401);
    jwt.verify(token, SECRET, (err, user) => {
      if (err) return res.sendStatus(403);
      const caseId = req.params.id;
      db.get(`SELECT price FROM cases WHERE id = ?`, [caseId], (err, gameCase) => {
        if (!gameCase) return res.status(404).json({ error: 'Кейс не найден' });
        db.get(`SELECT balance FROM users WHERE id = ?`, [user.id], (err, u) => {
          if (u.balance < gameCase.price) return res.status(400).json({ error: 'Недостаточно средств' });
          db.run(`UPDATE users SET balance = balance - ? WHERE id = ?`, [gameCase.price, user.id], (err) => {
            db.run(`INSERT INTO inventory (user_id, case_id) VALUES (?, ?)`, [user.id, caseId], (err) => {
              res.json({ ok: true, balance: u.balance - gameCase.price });
            });
          });
        });
      });
    });
  });

  router.post('/:invId/open', (req, res) => {
    const token = (req.headers.authorization || '').split(' ')[1];
    if (!token) return res.sendStatus(401);
    
    jwt.verify(token, SECRET, (err, user) => {
      if (err) return res.sendStatus(403);
      const invId = req.params.invId;

      db.get(`SELECT case_id FROM inventory WHERE id = ? AND user_id = ? AND case_id IS NOT NULL`, [invId, user.id], (err, invEntry) => {
        if (!invEntry) return res.status(404).json({ error: 'Кейс не найден в инвентаре' });
        
        db.get(`SELECT card_ids, weights FROM cases WHERE id = ?`, [invEntry.case_id], (err, gameCase) => {
          if (!gameCase || !gameCase.card_ids) return res.status(400).json({ error: 'В кейсе нет карточек' });
          
          const ids = gameCase.card_ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
          const wts = (gameCase.weights || '').split(',').map(w => parseFloat(w.trim()) || 0);
          if (ids.length === 0) return res.status(400).json({ error: 'Кейс пуст' });

          const placeholders = ids.map(() => '?').join(',');
          db.all(`SELECT * FROM cards WHERE id IN (${placeholders})`, ids, (err, cards) => {
            if (!cards || cards.length === 0) return res.status(400).json({ error: 'Карточки не найдены' });

            const pool = ids.map((id, index) => {
              const card = cards.find(c => c.id === id);
              if (card) return { ...card, weight: wts[index] || 0 };
              return null;
            }).filter(c => c !== null);

            let totalWeight = pool.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
            let winCard;

            if (totalWeight <= 0) {
              winCard = pool[Math.floor(Math.random() * pool.length)];
            } else {
              let random = Math.random() * totalWeight;
              for (let c of pool) {
                const weight = Number(c.weight) || 0;
                if (random < weight) { winCard = c; break; }
                random -= weight;
              }
              if (!winCard) winCard = pool[pool.length - 1];
            }

            db.run(`DELETE FROM inventory WHERE id = ?`, [invId], (err) => {
              db.run(`INSERT INTO inventory (user_id, card_id) VALUES (?, ?)`, [user.id, winCard.id], (err) => {
                res.json({ ok: true, winCard: winCard });
              });
            });
          });
        });
      });
    });
  });

  return router;
};
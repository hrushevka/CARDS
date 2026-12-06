window.initPage = async () => {
  const switchTab = (id) => {
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + id).classList.add('active');
    document.getElementById('tab-btn-' + id).classList.add('active');
  };
  document.getElementById('tab-btn-cards').onclick = () => switchTab('cards');
  document.getElementById('tab-btn-cases').onclick = () => switchTab('cases');
  document.getElementById('tab-btn-players').onclick = () => switchTab('players');

  // ================= КАРТОЧКИ =================
  let allCardsCache = []; 
  
  const loadCards = async () => {
    allCardsCache = await api('/api/cards');
    
    document.getElementById('cards-list').innerHTML = allCardsCache.map(c => `
      <div class="card rarity-${c.rarity}" style="padding:1rem; background:var(--surface-2); cursor:pointer;" onclick="window.editCard(${c.id})">
        <div style="font-size:2rem; text-align:center;">${c.image ? `<img src="${API}${c.image}" style="max-height:50px;">` : c.emoji}</div>
        <div style="font-weight:bold; text-align:center; margin-top:5px;" class="text-${c.rarity}">${c.name}</div>
        <div style="text-align:center; color:var(--green);">${c.price} ₽</div>
      </div>
    `).join('');

    const checkboxes = allCardsCache.map(card => `
      <div style="display:flex; align-items:center; gap:10px; background:var(--surface); padding:5px; border-radius:5px; border:1px solid var(--border);">
        <label style="display:flex; align-items:center; gap:5px; cursor:pointer; flex:1;">
          <input type="checkbox" name="cards" value="${card.id}" onchange="document.getElementById('weight-${card.id}').disabled = !this.checked">
          <span class="text-${card.rarity}">${card.name}</span>
        </label>
        <input type="number" id="weight-${card.id}" placeholder="Вес" disabled style="width:60px; background:var(--surface-2); border:1px solid var(--border); border-radius:5px; color:#fff; padding:2px 5px;">
      </div>
    `).join('');
    
    const checkboxContainer = document.getElementById('case-cards-checkboxes');
    if (checkboxContainer) {
      checkboxContainer.innerHTML = checkboxes || '<p style="color:var(--text-dim); font-size:0.8rem;">Нет доступных карточек</p>';
    }
  };
  await loadCards();

  document.getElementById('form-card').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/api/cards', { method: 'POST', body: new FormData(e.target) }); e.target.reset(); loadCards(); toast('Карточка добавлена'); } catch (err) { toast(err.message); }
  };

  window.editCard = async (id) => {
    const c = allCardsCache.find(x => x.id === id);
    const html = `
      <div class="form-group"><label>Название</label><input type="text" name="name" value="${c.name}" required></div>
      <div class="form-group"><label>Редкость</label>
        <select name="rarity">
          <option value="common" ${c.rarity==='common'?'selected':''}>Обычная</option>
          <option value="rare" ${c.rarity==='rare'?'selected':''}>Редкая</option>
          <option value="epic" ${c.rarity==='epic'?'selected':''}>Эпическая</option>
          <option value="legendary" ${c.rarity==='legendary'?'selected':''}>Легендарная</option>
        </select>
      </div>
      <div class="form-group"><label>Цена (₽)</label><input type="number" name="price" value="${c.price}" required></div>
      <div class="form-group"><label>Эмодзи</label><input type="text" name="emoji" value="${c.emoji || ''}"></div>
      <div class="form-group"><label>Картинка (не обязательно)</label>
        <div class="file-upload-wrapper">
          <div class="file-upload-btn" id="file-label">Выбрать картинку</div>
          <input type="file" name="image" accept="image/*" onchange="document.getElementById('file-label').textContent = this.files[0].name">
        </div>
      </div>
      <input type="hidden" name="id" value="${c.id}">
    `;
    window.showFormModal("Редактировать карточку", html, async (formData, close) => {
      try {
        await api('/api/cards/' + id, { method: 'PUT', body: formData });
        close(); loadCards(); toast('Сохранено');
      } catch (err) { toast(err.message); }
    });
  };

  // ================= КЕЙСЫ =================
  const loadCases = async () => {
    const cases = await api('/api/cases');
    document.getElementById('cases-list').innerHTML = cases.map(c => `
      <div class="card rarity-${c.rarity || 'common'}" style="padding:1rem; background:var(--surface-2); cursor:pointer;" onclick="window.editCase(${c.id})">
        <div style="font-size:2rem; text-align:center;">${c.icon}</div>
        <div style="font-weight:bold; text-align:center; margin-top:5px;" class="text-${c.rarity || 'common'}">${c.name}</div>
        <div style="text-align:center; color:var(--green);">${c.price} ₽</div>
      </div>
    `).join('');
  };
  await loadCases();

  document.getElementById('form-case').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    
    const checkedCards = Array.from(form.querySelectorAll('input[name="cards"]:checked')).map(cb => cb.value);
    const weights = checkedCards.map(id => {
      const w = form.querySelector('#weight-' + id).value;
      return w ? w : '0';
    });

    if (checkedCards.length === 0) return toast('Выберите хотя бы одну карточку!');
    if (weights.includes('0')) return toast('Укажите вес для всех карточек!');

    const data = {
      name: form.querySelector('input[name="name"]').value,
      price: form.querySelector('input[name="price"]').value,
      icon: form.querySelector('input[name="icon"]').value,
      rarity: form.querySelector('select[name="case-rarity"]').value,
      cards: checkedCards.join(','),
      weights: weights.join(',')
    };

    try { 
      await api('/api/cases', { method: 'POST', body: JSON.stringify(data) }); 
      form.reset(); 
      loadCases(); 
      toast('Кейс добавлен'); 
    } catch (err) { toast(err.message); }
  };

  window.editCase = async (id) => {
    const cases = await api('/api/cases');
    const c = cases.find(x => x.id === id);
    const selectedCards = (c.card_ids || '').split(',').map(s => s.trim());
    const savedWeights = (c.weights || '').split(',').map(s => s.trim());

    const checkboxes = allCardsCache.map(card => {
      const index = selectedCards.indexOf(card.id.toString());
      const isChecked = index !== -1 ? 'checked' : '';
      const weightVal = isChecked ? savedWeights[index] : '';
      
      return `
        <div style="display:flex; align-items:center; gap:10px; background:var(--surface); padding:5px; border-radius:5px; border:1px solid var(--border);">
          <label style="display:flex; align-items:center; gap:5px; cursor:pointer; flex:1;">
            <input type="checkbox" name="cards" value="${card.id}" ${isChecked} onchange="document.getElementById('edit-weight-${card.id}').disabled = !this.checked">
            <span class="text-${card.rarity}">${card.name}</span>
          </label>
          <input type="number" id="edit-weight-${card.id}" value="${weightVal}" placeholder="Вес" ${isChecked ? '' : 'disabled'} style="width:60px; background:var(--surface-2); border:1px solid var(--border); border-radius:5px; color:#fff; padding:2px 5px;">
        </div>
      `;
    }).join('');

    const html = `
      <div class="form-group"><label>Название</label><input type="text" name="name" value="${c.name}" required></div>
      <div class="form-group"><label>Цена (₽)</label><input type="number" name="price" value="${c.price}" required></div>
      <div class="form-group"><label>Иконка (Эмодзи)</label><input type="text" name="icon" value="${c.icon}"></div>
      <div class="form-group"><label>Редкость кейса</label>
        <select name="case-rarity">
          <option value="common" ${c.rarity==='common'?'selected':''}>Обычная</option>
          <option value="rare" ${c.rarity==='rare'?'selected':''}>Редкая</option>
          <option value="epic" ${c.rarity==='epic'?'selected':''}>Эпическая</option>
          <option value="legendary" ${c.rarity==='legendary'?'selected':''}>Легендарная</option>
        </select>
      </div>
      <div class="form-group">
        <label>Карточки и их шансы:</label>
        <div style="max-height: 200px; overflow-y: auto; display:flex; flex-direction:column; gap:5px; border:1px solid var(--border); padding:10px; border-radius:1rem; background:var(--surface-2);">
          ${checkboxes}
        </div>
      </div>
    `;
    
    window.showFormModal("Редактировать кейс", html, async (formData, close) => {
      const formEl = document.getElementById('modal-form-element');
      const checkedCards = Array.from(formEl.querySelectorAll('input[name="cards"]:checked')).map(cb => cb.value);
      
      const weights = checkedCards.map(id => {
        const w = formEl.querySelector('#edit-weight-' + id).value;
        return w ? w : '0';
      });

      if (checkedCards.length === 0) return toast('Выберите хотя бы одну карточку!');
      if (weights.includes('0')) return toast('Укажите вес для всех карточек!');

      const data = {
        name: formEl.querySelector('input[name="name"]').value,
        price: formEl.querySelector('input[name="price"]').value,
        icon: formEl.querySelector('input[name="icon"]').value,
        rarity: formEl.querySelector('select[name="case-rarity"]').value,
        cards: checkedCards.join(','),
        weights: weights.join(',')
      };
      
      try {
        await api('/api/cases/' + id, { method: 'PUT', body: JSON.stringify(data) });
        close(); loadCases(); toast('Сохранено');
      } catch (err) { toast(err.message); }
    });
  };

  // ================= ИГРОКИ =================
  const loadPlayers = async () => {
    const players = await api('/api/users');
    document.getElementById('players-list').innerHTML = players.map(p => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:1rem; background:var(--surface-2); border-radius:1rem; margin-bottom:0.5rem;">
        <div style="cursor:pointer; flex:1;" onclick="window.viewPlayer(${p.id})">
          <b style="color:var(--accent); font-size:1.1rem;">${p.username}</b> 
          <span class="badge" style="color:var(--green)">${p.balance} ₽</span> 
          ${p.is_admin ? '<span class="badge" style="background:var(--accent); color:#fff;">Админ</span>' : ''}
        </div>
        <div style="display:flex; gap:0.5rem;">
          <input type="number" id="money-${p.id}" placeholder="Сумма" style="width:80px; border-radius:0.5rem; border:1px solid var(--border); background:var(--surface); color:#fff; padding:0 0.5rem;">
          <button class="btn btn-outline" onclick="window.giveMoney(${p.id})">Выдать</button>
          <button class="btn btn-outline" onclick="window.toggleAdmin(${p.id})">${p.is_admin ? 'Снять' : 'Админ'}</button>
          <button class="btn btn-danger" onclick="window.deletePlayer(${p.id})">Удалить</button>
        </div>
      </div>
    `).join('');
  };
  await loadPlayers();

  window.giveMoney = async (id) => {
    const amt = document.getElementById('money-' + id).value;
    if (!amt) return;
    try { await api('/api/users/' + id + '/balance', { method: 'POST', body: JSON.stringify({ amount: Number(amt) }) }); toast('Выдано'); loadPlayers(); } catch (err) { toast(err.message); }
  };
  window.toggleAdmin = async (id) => { try { await api('/api/users/' + id + '/toggle-admin', { method: 'POST' }); loadPlayers(); } catch(e) { toast(e.message); } };
  window.deletePlayer = async (id) => { if(confirm('Удалить?')) { try { await api('/api/users/' + id, { method: 'DELETE' }); loadPlayers(); } catch(e) { toast(e.message); } } };

  window.viewPlayer = async (id) => {
    const players = await api('/api/users');
    const player = players.find(p => p.id === id);
    if (!player) return toast('Игрок не найден');

    const inv = await api('/api/users/' + id + '/inventory');
    const allCases = await api('/api/cases');

    const casesHtml = inv.cases.map(c => `
      <div style="display:flex; justify-content:space-between; padding:0.5rem; border-bottom:1px solid var(--border);">
        <span>📦 ${c.name}</span>
        <button class="btn btn-danger" style="padding:2px 8px; font-size:0.7rem;" onclick="window.removeInv(${id}, ${c.inv_id})">✕</button>
      </div>
    `).join('') || '<p style="color:var(--text-dim); font-size:0.9rem;">Кейсов нет</p>';

    const html = `
      <div style="margin-bottom:1rem;">
        <h3 style="margin-bottom:0.5rem;">Кейсы:</h3>
        <div style="background:var(--surface); border-radius:0.5rem; max-height:150px; overflow-y:auto; padding:0.5rem; border: 1px solid var(--border);">
          ${casesHtml}
        </div>
      </div>
      
      <div class="form-group">
        <label>Выдать кейс:</label>
        <div style="display:flex; gap:0.5rem;">
          <select id="give-case-select" style="flex:1;">
            ${allCases.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-primary" onclick="window.giveCaseToPlayer(${id})">Выдать</button>
        </div>
      </div>
    `;

    window.showFormModal("Игрок: " + player.username, html, () => {}); 
    document.getElementById('modal-form-cancel').textContent = "Закрыть";
    document.querySelector('#modal-form-element button[type="submit"]').style.display = 'none'; 
  };

  window.removeInv = async (userId, invId) => {
    try {
      await api('/api/users/' + userId + '/inventory/' + invId, { method: 'DELETE' });
      toast('Удалено');
      window.viewPlayer(userId); 
    } catch (err) { toast(err.message); }
  };

  window.giveCaseToPlayer = async (userId) => {
    const caseId = document.getElementById('give-case-select').value;
    try {
      await api('/api/users/' + userId + '/inventory/case/' + caseId, { method: 'POST' });
      toast('Кейс выдан');
      window.viewPlayer(userId);
    } catch (err) { toast(err.message); }
  };
};
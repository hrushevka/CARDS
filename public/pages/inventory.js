(function() {
  let globalInventory = { cards: [], cases: [] };

  window.initPage = async () => {
    const container = document.getElementById('inventory-container');
    const sortSelect = document.getElementById('sort-select');
    if (!container || !sortSelect) return;

    try {
      const data = await api('/api/userdata');
      document.getElementById('balance').textContent = data.balance;
      
      globalInventory.cards = data.inventory.cards || [];
      globalInventory.cases = data.inventory.cases || [];

      sortSelect.onchange = () => renderInventory(sortSelect.value);
      renderInventory('all_random');

    } catch (err) {
      container.innerHTML = `<p style="color:var(--red)">Ошибка: ${err.message}</p>`;
    }
  };

  function renderInventory(sortType) {
    const container = document.getElementById('inventory-container');
    if (!container) return;
    
    let items = [
      ...globalInventory.cards.map(c => ({ ...c, type: 'card' })),
      ...globalInventory.cases.map(c => ({ ...c, type: 'case' }))
    ];

    if (sortType === 'all_random') {
      items.sort(() => Math.random() - 0.5);
    } else if (sortType === 'cards_only') {
      items = items.filter(i => i.type === 'card');
    } else if (sortType === 'cards_price_asc') {
      items = items.filter(i => i.type === 'card').sort((a, b) => a.card.price - b.card.price);
    } else if (sortType === 'cards_price_desc') {
      items = items.filter(i => i.type === 'card').sort((a, b) => b.card.price - a.card.price);
    } else if (sortType === 'cards_rarity_asc') {
      const r = { common: 1, rare: 2, epic: 3, legendary: 4 };
      items = items.filter(i => i.type === 'card').sort((a, b) => r[a.card.rarity] - r[b.card.rarity]);
    } else if (sortType === 'cards_rarity_desc') {
      const r = { common: 1, rare: 2, epic: 3, legendary: 4 };
      items = items.filter(i => i.type === 'card').sort((a, b) => r[b.card.rarity] - r[a.card.rarity]);
    } else if (sortType === 'cases_only') {
      items = items.filter(i => i.type === 'case');
    } else if (sortType === 'cases_price_asc') {
      items = items.filter(i => i.type === 'case').sort((a, b) => a.case.price - b.case.price);
    } else if (sortType === 'cases_price_desc') {
      items = items.filter(i => i.type === 'case').sort((a, b) => b.case.price - a.case.price);
    } else if (sortType === 'cases_rarity_asc') {
      const r = { common: 1, rare: 2, epic: 3, legendary: 4 };
      items = items.filter(i => i.type === 'case').sort((a, b) => (r[a.case.rarity]||1) - (r[b.case.rarity]||1));
    } else if (sortType === 'cases_rarity_desc') {
      const r = { common: 1, rare: 2, epic: 3, legendary: 4 };
      items = items.filter(i => i.type === 'case').sort((a, b) => (r[b.case.rarity]||1) - (r[a.case.rarity]||1));
    }

    if (items.length === 0) {
      container.innerHTML = '<p style="color:var(--text-dim); grid-column: 1 / -1;">Нет предметов для отображения.</p>';
      return;
    }

    container.innerHTML = items.map(item => {
      if (item.type === 'case') {
        const c = item.case;
        return `
          <div class="card rarity-${c.rarity || 'common'}" style="text-align:center; display:flex; flex-direction:column; gap:10px; background:var(--surface-2);">
            <div style="font-size:3rem;">${c.icon}</div>
            <div style="font-weight:bold; font-size:1.1rem;">${c.name}</div>
            <button class="btn btn-primary" onclick="window.openCase(${item.id}, ${c.id})">Открыть</button>
          </div>
        `;
      } else {
        const c = item.card;
        return `
          <div class="card rarity-${c.rarity}" style="text-align:center; display:flex; flex-direction:column; gap:10px; background:var(--surface-2);">
            <div style="font-size:3rem;">${c.image ? `<img src="${API}${c.image}" style="max-height:60px;">` : c.emoji}</div>
            <div style="font-weight:bold; font-size:1.1rem;" class="text-${c.rarity}">${c.name}</div>
            <div style="color:var(--green); font-weight:bold;">${c.price} ₽</div>
            <button class="btn btn-danger" onclick="window.sellCard(${item.id})">Продать</button>
          </div>
        `;
      }
    }).join('');
  }

  window.sellCard = async (invId) => {
    window.showConfirm("Продажа карточки", "Вы уверены, что хотите продать эту карточку?", "Продать", async () => {
      try {
        const res = await api('/api/cards/' + invId + '/sell', { method: 'POST' });
        toast('Карточка продана!');
        document.getElementById('balance').textContent = res.newBalance;
        window.initPage();
      } catch (err) { toast(err.message); }
    });
  };

  window.openCase = async (invId, caseId) => {
    const modal = document.getElementById('modal-confirm');
    document.getElementById('modal-title').textContent = 'Открытие кейса';
    document.getElementById('modal-text').innerHTML = '<div id="roulette-wrapper"><div id="roulette"></div><div class="roulette-pointer"></div></div>';
    
    document.getElementById('modal-btn-cancel').style.display = 'none'; 
    const btnOk = document.getElementById('modal-btn-ok');
    btnOk.disabled = true;
    btnOk.textContent = 'Крутим...';
    modal.style.display = 'flex';

    const roulette = document.getElementById('roulette');
    roulette.innerHTML = '';

    try {
      const possibleCards = await api('/api/cases/' + caseId + '/cards');
      if (!possibleCards || possibleCards.length === 0) throw new Error("В кейсе нет карточек");

      let itemsHtml = '';
      const totalWeight = possibleCards.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

      for (let i = 0; i < 40; i++) {
        let randomCard;
        if (totalWeight <= 0) {
          randomCard = possibleCards[Math.floor(Math.random() * possibleCards.length)];
        } else {
          let random = Math.random() * totalWeight;
          randomCard = possibleCards[0];
          for (let c of possibleCards) {
            const weight = Number(c.weight) || 0;
            if (random < weight) { randomCard = c; break; }
            random -= weight;
          }
        }
        
        let textClass = 'text-common';
        if (randomCard.rarity === 'rare') textClass = 'text-rare';
        if (randomCard.rarity === 'epic') textClass = 'text-epic';
        if (randomCard.rarity === 'legendary') textClass = 'text-legendary';

        itemsHtml += `
          <div class="roulette-item rarity-${randomCard.rarity}">
            <div style="font-size:2rem">${randomCard.image ? `<img src="${API}${randomCard.image}" style="max-height:40px;">` : randomCard.emoji}</div>
            <div style="font-size:0.65rem; font-weight:bold; text-align:center; padding:0 2px;" class="${textClass}">${randomCard.name}</div>
          </div>
        `;
      }
      roulette.innerHTML = itemsHtml;

      const res = await api('/api/cases/' + invId + '/open', { method: 'POST' });
      const winCard = res.winCard;

      const winIndex = 30;
      const winElement = roulette.children[winIndex];
      
      let winTextClass = 'text-common';
      if (winCard.rarity === 'rare') winTextClass = 'text-rare';
      if (winCard.rarity === 'epic') winTextClass = 'text-epic';
      if (winCard.rarity === 'legendary') winTextClass = 'text-legendary';

      winElement.className = `roulette-item rarity-${winCard.rarity}`;
      winElement.innerHTML = `
        <div style="font-size:2rem">${winCard.image ? `<img src="${API}${winCard.image}" style="max-height:40px;">` : winCard.emoji}</div>
        <div style="font-size:0.65rem; font-weight:bold; text-align:center; padding:0 2px;" class="${winTextClass}">${winCard.name}</div>
      `;

      roulette.style.transition = 'none';
      roulette.style.transform = 'translateX(0)';
      
      setTimeout(() => {
        const itemWidth = 130; 
        const wrapperWidth = document.getElementById('roulette-wrapper').offsetWidth;
        const offset = (winIndex * itemWidth) - (wrapperWidth / 2) + (itemWidth / 2);
        
        roulette.style.transition = 'transform 4s cubic-bezier(0.1, 0.7, 0.1, 1)';
        roulette.style.transform = `translateX(-${offset}px)`;

        setTimeout(() => {
          btnOk.disabled = false;
          btnOk.textContent = 'Забрать';
          btnOk.onclick = () => {
            modal.style.display = 'none';
            document.getElementById('modal-btn-cancel').style.display = 'inline-flex';
            window.initPage(); 
          };
        }, 4100);
      }, 50);

    } catch (err) {
      modal.style.display = 'none';
      document.getElementById('modal-btn-cancel').style.display = 'inline-flex';
      toast(err.message);
    }
  };
})();
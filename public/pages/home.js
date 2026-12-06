window.initPage = async () => {
  const shopContainer = document.getElementById('shop-cases');
  if (!shopContainer) return; // Защита от null

  try {
    const cases = await api('/api/cases');
    if (!cases || cases.length === 0) {
      shopContainer.innerHTML = '<p style="color:var(--text-dim)">В магазине пока нет кейсов.</p>';
      return;
    }
    
    shopContainer.innerHTML = cases.map(c => `
      <div class="card rarity-${c.rarity || 'common'}" style="text-align:center; display:flex; flex-direction:column; gap:10px; background:var(--surface-2);">
        <div style="font-size:3rem;">${c.icon}</div>
        <div style="font-weight:bold; font-size:1.1rem;">${c.name}</div>
        <div style="color:var(--green); font-weight:bold;">${c.price} ₽</div>
        <button class="btn btn-primary" onclick="window.buyCase(${c.id}, ${c.price})">Купить</button>
      </div>
    `).join('');
  } catch (err) {
    shopContainer.innerHTML = `<p style="color:var(--red)">Ошибка загрузки: ${err.message}</p>`;
  }

  window.buyCase = async (id, price) => {
    window.showConfirm("Покупка кейса", `Вы действительно хотите купить этот кейс за ${price} ₽?`, "Купить", async () => {
      try {
        const res = await api('/api/cases/' + id + '/buy', { method: 'POST' });
        toast('Кейс добавлен в инвентарь!');
        document.getElementById('balance').textContent = res.balance;
      } catch (err) { toast(err.message); }
    });
  };
};
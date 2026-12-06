const API = 'http://localhost:3000';
let token = localStorage.getItem('token') || '';
let userData = null;

function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
}

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ошибка');
  return data;
}

function logout() {
  localStorage.removeItem('token');
  window.location.href = '/';
}

window.showConfirm = (title, text, okText, onConfirm) => {
  const modal = document.getElementById('modal-confirm');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-text').textContent = text;
  const btnOk = document.getElementById('modal-btn-ok');
  const btnCancel = document.getElementById('modal-btn-cancel');
  btnOk.textContent = okText;
  modal.style.display = 'flex';

  btnOk.onclick = () => { modal.style.display = 'none'; onConfirm(); };
  btnCancel.onclick = () => { modal.style.display = 'none'; };
};

window.showFormModal = (title, fieldsHtml, onSubmit) => {
  const modal = document.getElementById('modal-form');
  document.getElementById('modal-form-title').textContent = title;
  document.getElementById('modal-form-fields').innerHTML = fieldsHtml;
  modal.style.display = 'flex';

  const form = document.getElementById('modal-form-element');
  const newForm = form.cloneNode(true);
  form.parentNode.replaceChild(newForm, form);

  newForm.onsubmit = (e) => {
    e.preventDefault();
    onSubmit(new FormData(newForm), () => { modal.style.display = 'none'; });
  };

  document.getElementById('modal-form-cancel').onclick = () => {
    modal.style.display = 'none';
  };
};

const routes = {
  '/home': { title: 'Кейсы', html: 'home.html', js: 'home.js' },
  '/inventory': { title: 'Инвентарь', html: 'inventory.html', js: 'inventory.js' },
  '/admin': { title: 'Управление', html: 'admin.html', js: 'admin.js', adminOnly: true }
};

async function loadPage(path) {
  if (!routes[path]) path = '/home';
  const route = routes[path];

  if (route.adminOnly && !userData.is_admin) {
    history.pushState({}, '', '/home');
    return loadPage('/home');
  }

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === path);
  });
  document.getElementById('page-title').textContent = route.title;

  const appContent = document.getElementById('app-content');
  try {
    const htmlRes = await fetch(`/pages/${route.html}`);
    if (!htmlRes.ok) throw new Error('HTML не найден');
    appContent.innerHTML = await htmlRes.text();

    const jsPath = `/pages/${route.js}`;
    const existingJs = document.getElementById('page-js');
    if (existingJs) existingJs.remove();
    const script = document.createElement('script');
    script.id = 'page-js';
    script.src = jsPath + '?v=' + Date.now();
    script.onload = () => { setTimeout(() => { if (window.initPage) window.initPage(); }, 10); };
    document.body.appendChild(script);

  } catch (err) {
    appContent.innerHTML = `<div class="card" style="color:red">Ошибка загрузки: ${err.message}</div>`;
  }
}

async function start() {
  const authScreen = document.getElementById('auth-screen');
  const gameScreen = document.getElementById('game-screen');

  if (!token) {
    authScreen.style.display = 'flex'; gameScreen.style.display = 'none';
    document.getElementById('btn-register').onclick = async () => {
      const u = document.getElementById('auth-username').value.trim();
      const p = document.getElementById('auth-password').value;
      try { await api('/api/register', { method: 'POST', body: JSON.stringify({username: u, password: p}) }); toast('Готово'); } 
      catch (e) { document.getElementById('auth-error').textContent = e.message; }
    };
    document.getElementById('btn-login').onclick = async () => {
      const u = document.getElementById('auth-username').value.trim();
      const p = document.getElementById('auth-password').value;
      try {
        const d = await api('/api/login', { method: 'POST', body: JSON.stringify({username: u, password: p}) });
        localStorage.setItem('token', d.token); window.location.href = '/home';
      } catch (e) { document.getElementById('auth-error').textContent = e.message; }
    };
    return;
  }

  try {
    userData = await api('/api/userdata');
    authScreen.style.display = 'none'; gameScreen.style.display = 'grid';
    
    document.getElementById('balance').textContent = userData.balance;
    document.getElementById('user-greeting').textContent = 'Привет, ' + userData.username;
    if (userData.is_admin) document.getElementById('nav-admin').style.display = 'block';

    window.addEventListener('popstate', () => loadPage(window.location.pathname));
    document.querySelectorAll('.nav-item').forEach(item => {
      item.onclick = (e) => { e.preventDefault(); history.pushState({}, '', item.dataset.route); loadPage(item.dataset.route); };
    });

    let path = window.location.pathname;
    if (path === '/' || path === '/index.html') path = '/home';
    loadPage(path);

  } catch (err) {
    logout();
  }
}

start();
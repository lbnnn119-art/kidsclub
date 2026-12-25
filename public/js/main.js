(function () {
  'use strict';

  const TOKEN_KEY = 'kc56_token';
  const USER_KEY = 'kc56_user';
  const ROLES = ['guest', 'user', 'admin'];

  let servicesCache = [];
  let reviewsCache = [];
  let galleryCache = [];
  let usersCache = [];
  let questionsCache = [];
  let currentAge = 'all';
  let currentReviewFilter = 'all';

  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
  const rub = (n) => `${Number(n || 0).toLocaleString('ru-RU')} ₽`;

  const getToken = () => {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
  };
  const setToken = (t) => {
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (_) {}
  };
  const getSavedUser = () => {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (_) { return null; }
  };
  const setSavedUser = (u) => {
    try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch (_) {}
  };

  async function api(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || `HTTP ${res.status}`);
    return payload;
  }

  function notify(text) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;bottom:1rem;right:1rem;z-index:450;background:#222622;color:#fff;padding:0.7rem 1.1rem;border-radius:999px;font-size:0.875rem;';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }
  window.KC56_NOTIFY = notify;

  function applySessionRole(user) {
    const role = user && ROLES.includes(user.role) ? user.role : 'guest';
    document.body.setAttribute('data-role', role);
    document.querySelectorAll('form[data-review-form] button[type="submit"]').forEach((btn) => {
      btn.disabled = role === 'guest';
    });
    renderCabinet();
    document.dispatchEvent(new CustomEvent('kc56:role', { detail: { role, user } }));
  }

  function logout() {
    setToken('');
    setSavedUser(null);
    usersCache = [];
    questionsCache = [];
    applySessionRole(null);
    document.dispatchEvent(new CustomEvent('kc56:sync'));
    notify('Вы вышли из кабинета.');
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-logout]')) logout();
    const closeBtn = e.target.closest('[data-close-dlg]');
    if (closeBtn) window.KC56_DLG.close(closeBtn.dataset.closeDlg);
    if (e.target.classList?.contains('dlg-backdrop')) e.target.classList.remove('is-open');
  });

  const burger = document.getElementById('burgerBtn');
  const drawer = document.getElementById('drawer');
  burger?.addEventListener('click', () => drawer?.classList.add('is-open'));
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => drawer?.classList.remove('is-open'));
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer || e.target.closest('a')) drawer.classList.remove('is-open');
  });

  const photoCard = (p, i) => {
    const fig = document.createElement('figure');
    fig.className = 'shot';
    fig.innerHTML = `<div class="shot__img-wrap"><img src="${esc(p.photo_url || `assets/photo-${i + 1}.png`)}" alt="${esc(p.title)}"></div><figcaption class="shot__caption"><div class="shot__title">${esc(p.title)}</div><div class="shot__note">${esc(p.subtitle)}</div></figcaption>`;
    return fig;
  };

  const medallionCard = (s, i) => {
    const el = document.createElement('article');
    el.className = 'medallion-card';
    el.innerHTML = `<div class="medallion-card__circle"><img src="${esc(s.icon_url || `assets/prog-${(i % 6) + 1}.png`)}" alt="${esc(s.title)}"></div><div class="medallion-card__age">${esc(s.age_label)} • ${Number(s.duration_min)} мин</div><h3 class="medallion-card__title">${esc(s.title)}</h3><p class="medallion-card__desc">${esc(s.summary)}</p><div class="medallion-card__price">${rub(s.price_month)} / мес • ${rub(s.price_single)}</div>`;
    return el;
  };

  const reviewCard = (r, services, i) => {
    const srv = services.find((s) => Number(s.id) === Number(r.service_id));
    const tag = srv ? srv.title : (r.service_title || 'Отзыв');
    const el = document.createElement('article');
    el.className = 'review-card';
    el.innerHTML = `<p class="review-card__body">«${esc(r.comment_text)}»</p><div class="review-card__footer"><img src="${esc(r.avatar_url || `assets/avatar-${(i % 3) + 1}.png`)}" alt="${esc(r.author_name)}" class="review-card__avatar"><div><div class="review-card__author">${esc(r.author_name)}</div><div class="review-card__stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div><div class="review-card__tag">${esc(tag)}${r.child_info ? ` • ${esc(r.child_info)}` : ''}</div></div></div>`;
    return el;
  };

  function renderPhotos() {
    const list = galleryCache.slice(0, 3);
    ['homePhotoGrid', 'aboutPhotoGrid'].forEach((id) => {
      const box = document.getElementById(id);
      if (box) box.replaceChildren(...list.map(photoCard));
    });
  }

  function renderServices() {
    const home = document.getElementById('homeServicesList');
    if (home) home.replaceChildren(...servicesCache.slice(0, 4).map(medallionCard));

    const page = document.getElementById('servicesPageList');
    if (!page) return;
    const filtered = currentAge === 'all'
      ? servicesCache
      : servicesCache.filter((s) => s.age_group === currentAge);
    page.replaceChildren(...filtered.map(medallionCard));
  }

  function renderReviews() {
    const sorted = [...reviewsCache].sort((a, b) => Number(b.id) - Number(a.id));

    const home = document.getElementById('homeReviewsGrid');
    if (home) home.replaceChildren(...sorted.slice(0, 3).map((r, i) => reviewCard(r, servicesCache, i)));

    const all = document.getElementById('allReviewsGrid');
    if (all) {
      const filtered = currentReviewFilter === 'all'
        ? sorted
        : sorted.filter((r) => String(r.service_id) === String(currentReviewFilter));
      all.replaceChildren(...filtered.map((r, i) => reviewCard(r, servicesCache, i)));
    }
  }

  function populateServiceSelects() {
    document.querySelectorAll('select[name="service_id"]').forEach((sel) => {
      sel.innerHTML = servicesCache
        .map((s) => `<option value="${s.id}">${esc(s.title)} (${esc(s.age_label)})</option>`)
        .join('');
    });

    const bar = document.getElementById('reviewServiceFilter');
    if (bar) {
      bar.innerHTML = '<button type="button" class="filter-tab is-active" data-review-service="all">Все направления</button>';
      servicesCache.forEach((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'filter-tab';
        b.dataset.reviewService = String(s.id);
        b.textContent = s.title;
        if (String(s.id) === String(currentReviewFilter)) {
          bar.querySelector('[data-review-service="all"]')?.classList.remove('is-active');
          b.classList.add('is-active');
        }
        bar.appendChild(b);
      });
    }
  }

  function renderCabinet() {
    const grid = document.getElementById('cabinetReviewsGrid');
    if (!grid) return;
    const user = getSavedUser();
    const role = user ? user.role : 'guest';
    const title = document.getElementById('cabinetTitle');
    const meta = document.getElementById('cabinetMeta');
    if (title) title.textContent = user ? `Здравствуйте, ${user.full_name}!` : 'Личный кабинет';
    if (meta) {
      meta.textContent = user
        ? `Роль: ${role === 'admin' ? 'Администратор' : 'Родитель'} • ${user.email}`
        : 'Войдите через форму выше.';
    }
    grid.replaceChildren(...reviewsCache.map((r, i) => reviewCard(r, servicesCache, i)));
  }

  function initFiltersAndForms() {
    const ageBar = document.getElementById('ageFilterBar');
    ageBar?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-age]');
      if (!tab) return;
      currentAge = tab.dataset.age;
      ageBar.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      renderServices();
    });

    const reviewBar = document.getElementById('reviewServiceFilter');
    reviewBar?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-review-service]');
      if (!tab) return;
      currentReviewFilter = tab.dataset.reviewService;
      reviewBar.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      renderReviews();
    });

    document.querySelectorAll('form[data-review-form]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!getToken()) {
          return notify('Войдите в кабинет как родитель или администратор.');
        }
        const selectedId = Number(form.service_id.value);
        const exists = servicesCache.some((s) => Number(s.id) === selectedId);
        if (!exists) {
          return notify('Выберите существующее направление.');
        }
        const body = {
          service_id: selectedId,
          author_name: form.author_name.value.trim(),
          child_info: form.child_info?.value.trim() || '',
          comment_text: form.comment_text.value.trim()
        };
        try {
          const created = await api('/api/reviews', { method: 'POST', body: JSON.stringify(body) });
          reviewsCache = [created, ...reviewsCache];
          form.reset();
          renderReviews();
          renderCabinet();
          document.dispatchEvent(new CustomEvent('kc56:sync'));
          notify('Отзыв сохранён в базе.');
        } catch (err) {
          notify(err.message);
        }
      });
    });

    const tLogin = document.getElementById('tabLogin');
    const tReg = document.getElementById('tabRegister');
    const fLogin = document.getElementById('loginForm');
    const fReg = document.getElementById('registerForm');

    tLogin?.addEventListener('click', () => {
      tLogin.classList.add('is-active');
      tReg?.classList.remove('is-active');
      if (fLogin) fLogin.style.display = 'block';
      if (fReg) fReg.style.display = 'none';
    });

    tReg?.addEventListener('click', () => {
      tReg.classList.add('is-active');
      tLogin?.classList.remove('is-active');
      if (fReg) fReg.style.display = 'block';
      if (fLogin) fLogin.style.display = 'none';
    });

    fLogin?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const auth = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: fLogin.email.value.trim(),
            password: fLogin.password.value
          })
        });
        setToken(auth.token);
        setSavedUser(auth.user);
        applySessionRole(auth.user);
        await loadAdminDataIfNeeded();
        document.dispatchEvent(new CustomEvent('kc56:sync'));
        notify('Вход выполнен.');
      } catch (err) {
        notify(err.message);
      }
    });

    fReg?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const auth = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fReg.full_name.value.trim(),
            phone: fReg.phone.value.trim(),
            email: fReg.email.value.trim(),
            password: fReg.password.value
          })
        });
        setToken(auth.token);
        setSavedUser(auth.user);
        applySessionRole(auth.user);
        document.dispatchEvent(new CustomEvent('kc56:sync'));
        notify('Профиль создан.');
      } catch (err) {
        notify(err.message);
      }
    });

    const qForm = document.getElementById('questionForm');
    qForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/questions', {
          method: 'POST',
          body: JSON.stringify({
            name: qForm.name.value.trim(),
            contact: qForm.contact.value.trim(),
            message: qForm.message.value.trim()
          })
        });
        qForm.reset();
        await loadAdminDataIfNeeded();
        document.dispatchEvent(new CustomEvent('kc56:sync'));
        notify('Вопрос отправлен в админ-панель.');
      } catch (err) {
        notify(err.message);
      }
    });
  }

  async function loadAdminDataIfNeeded() {
    const user = getSavedUser();
    if (user && user.role === 'admin' && getToken()) {
      try {
        const [users, questions] = await Promise.all([
          api('/api/users'),
          api('/api/questions')
        ]);
        usersCache = Array.isArray(users) ? users : [];
        questionsCache = Array.isArray(questions) ? questions : [];
      } catch (_) {
        usersCache = [];
        questionsCache = [];
      }
    } else {
      usersCache = [];
      questionsCache = [];
    }
  }

  async function hydrateFromApi() {
    try {
      const [services, gallery, reviews] = await Promise.all([
        api('/api/services'),
        api('/api/gallery'),
        api('/api/reviews')
      ]);
      servicesCache = Array.isArray(services) ? services : [];
      galleryCache = Array.isArray(gallery) ? gallery : [];
      reviewsCache = Array.isArray(reviews) ? reviews : [];

      if (getToken()) {
        try {
          const me = await api('/api/auth/me');
          if (me.user) {
            setSavedUser(me.user);
            applySessionRole(me.user);
          } else {
            setToken('');
            setSavedUser(null);
            applySessionRole(null);
          }
        } catch (_) {
          setToken('');
          setSavedUser(null);
          applySessionRole(null);
          notify('Сессия истекла, войдите снова.');
        }
      } else {
        setSavedUser(null);
        applySessionRole(null);
      }

      await loadAdminDataIfNeeded();

      renderPhotos();
      renderServices();
      populateServiceSelects();
      renderReviews();
      renderCabinet();
      document.dispatchEvent(new CustomEvent('kc56:sync'));
    } catch (err) {
      notify(`Нет связи с MySQL API: ${err.message}`);
    }
  }

  window.KC56_APP = {
    api,
    getServices: () => servicesCache,
    setServices: (list) => { servicesCache = list; populateServiceSelects(); renderServices(); },
    getReviews: () => reviewsCache,
    setReviews: (list) => { reviewsCache = list; renderReviews(); renderCabinet(); },
    getGallery: () => galleryCache,
    getUsers: () => usersCache,
    getQuestions: () => questionsCache,
    setQuestions: (list) => { questionsCache = list; },
    reloadAll: hydrateFromApi
  };

  window.KC56_DLG = {
    open: (id) => document.getElementById(id)?.classList.add('is-open'),
    close: (id) => document.getElementById(id)?.classList.remove('is-open')
  };

  document.addEventListener('DOMContentLoaded', () => {
    initFiltersAndForms();
    applySessionRole(getSavedUser());
    hydrateFromApi();
  });
})();

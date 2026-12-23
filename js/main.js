(function () {
  'use strict';

  const ROLE_KEY = 'kc56_role';
  const SERVICES_KEY = 'kc56_services';
  const REVIEWS_KEY = 'kc56_reviews';
  const ROLES = ['guest', 'user', 'admin'];
  const data = window.KC56_MOCK_DATA;

  const read = (k, fb) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : fb; }
    catch (_) { return fb; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rub = (n) => `${Number(n || 0).toLocaleString('ru-RU')} ₽`;

  const getServices = () => read(SERVICES_KEY, data.services);
  const saveServices = (list) => write(SERVICES_KEY, list);
  const getReviews = () => read(REVIEWS_KEY, data.reviews);
  const saveReviews = (list) => write(REVIEWS_KEY, list);

  window.KC56_APP = { data, getServices, saveServices, getReviews, saveReviews };
  window.KC56_DLG = {
    open: (id) => document.getElementById(id)?.classList.add('is-open'),
    close: (id) => document.getElementById(id)?.classList.remove('is-open')
  };

  function notify(text) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;bottom:1rem;right:1rem;z-index:450;background:#222622;color:#fff;padding:0.7rem 1.1rem;border-radius:999px;font-size:0.875rem;';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }
  window.KC56_NOTIFY = notify;

  function setRole(role) {
    const next = ROLES.includes(role) ? role : 'guest';
    document.body.setAttribute('data-role', next);
    try { localStorage.setItem(ROLE_KEY, next); } catch (_) {}
    document.querySelectorAll('.role-switch__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.roleSet === next));
    renderCabinet();
    document.dispatchEvent(new CustomEvent('kc56:role', { detail: { role: next } }));
  }
  window.setRole = setRole;

  document.addEventListener('click', (e) => {
    const roleBtn = e.target.closest('[data-role-set]');
    if (roleBtn) setRole(roleBtn.dataset.roleSet);
    const closeBtn = e.target.closest('[data-close-dlg]');
    if (closeBtn) window.KC56_DLG.close(closeBtn.dataset.closeDlg);
    if (e.target.classList?.contains('dlg-backdrop')) e.target.classList.remove('is-open');
  });

  const burger = document.getElementById('burgerBtn');
  const drawer = document.getElementById('drawer');
  burger?.addEventListener('click', () => drawer?.classList.add('is-open'));
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => drawer?.classList.remove('is-open'));
  drawer?.addEventListener('click', (e) => { if (e.target === drawer || e.target.closest('a')) drawer.classList.remove('is-open'); });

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
    const srv = services.find((s) => s.id === Number(r.service_id));
    const el = document.createElement('article');
    el.className = 'review-card';
    el.innerHTML = `<p class="review-card__body">«${esc(r.comment_text)}»</p><div class="review-card__footer"><img src="${esc(r.avatar_url || `assets/avatar-${(i % 3) + 1}.png`)}" alt="${esc(r.author_name)}" class="review-card__avatar"><div><div class="review-card__author">${esc(r.author_name)}</div><div class="review-card__stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div><div class="review-card__tag">${srv ? esc(srv.title) : 'Отзыв'}${r.child_info ? ` • ${esc(r.child_info)}` : ''}</div></div></div>`;
    return el;
  };

  function renderPhotos() {
    const list = data.gallery.slice(0, 3);
    ['homePhotoGrid', 'aboutPhotoGrid'].forEach((id) => {
      const box = document.getElementById(id);
      if (box) box.replaceChildren(...list.map(photoCard));
    });
  }

  function renderServices() {
    const services = getServices();
    const home = document.getElementById('homeServicesList');
    if (home) home.replaceChildren(...services.slice(0, 4).map(medallionCard));

    const page = document.getElementById('servicesPageList');
    const bar = document.getElementById('ageFilterBar');
    if (!page) return;

    let age = 'all';
    const paint = () => {
      const filtered = age === 'all' ? services : services.filter((s) => s.age_group === age);
      page.replaceChildren(...filtered.map(medallionCard));
    };
    paint();

    bar?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-age]');
      if (!tab) return;
      age = tab.dataset.age;
      bar.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      paint();
    });
  }

  function renderReviews(filter = 'all') {
    const services = getServices();
    const reviews = [...getReviews()].sort((a, b) => Number(b.id) - Number(a.id));

    const home = document.getElementById('homeReviewsGrid');
    if (home) home.replaceChildren(...reviews.slice(0, 3).map((r, i) => reviewCard(r, services, i)));

    const all = document.getElementById('allReviewsGrid');
    if (all) {
      const filtered = filter === 'all' ? reviews : reviews.filter((r) => String(r.service_id) === String(filter));
      all.replaceChildren(...filtered.map((r, i) => reviewCard(r, services, i)));
    }
  }

  function initReviews() {
    const services = getServices();
    document.querySelectorAll('select[name="service_id"]').forEach((sel) => {
      sel.innerHTML = services.map((s) => `<option value="${s.id}">${esc(s.title)} (${esc(s.age_label)})</option>`).join('');
    });

    const bar = document.getElementById('reviewServiceFilter');
    let current = 'all';
    if (bar) {
      services.forEach((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'filter-tab';
        b.dataset.reviewService = String(s.id);
        b.textContent = s.title;
        bar.appendChild(b);
      });
      bar.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-review-service]');
        if (!tab) return;
        current = tab.dataset.reviewService;
        bar.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
        renderReviews(current);
      });
    }

    renderReviews(current);

    document.querySelectorAll('form[data-review-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const list = [...getReviews()];
        const nextId = list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        list.push({
          id: nextId,
          user_id: 1,
          service_id: Number(form.service_id.value) || 1,
          author_name: form.author_name.value.trim(),
          child_info: form.child_info?.value.trim() || '',
          avatar_url: 'assets/avatar-default.jpg',
          rating: 5,
          comment_text: form.comment_text.value.trim(),
          created_at: new Date().toISOString().slice(0, 10)
        });
        saveReviews(list);
        form.reset();
        renderReviews(current);
        renderCabinet();
        notify('Отзыв сохранён.');
      });
    });
  }

  function renderCabinet() {
    const grid = document.getElementById('cabinetReviewsGrid');
    if (!grid) return;
    const role = document.body.getAttribute('data-role') || 'guest';
    const user = data.users.find((u) => u.role === (role === 'admin' ? 'admin' : 'user'));
    const title = document.getElementById('cabinetTitle');
    const meta = document.getElementById('cabinetMeta');
    if (title && user) title.textContent = `Здравствуйте, ${user.full_name}!`;
    if (meta && user) meta.textContent = `Роль: ${role === 'admin' ? 'Администратор' : 'Родитель'} • ${user.email}`;
    const services = getServices();
    grid.replaceChildren(...getReviews().map((r, i) => reviewCard(r, services, i)));
  }

  function initForms() {
    const tLogin = document.getElementById('tabLogin');
    const tReg = document.getElementById('tabRegister');
    const fLogin = document.getElementById('loginForm');
    const fReg = document.getElementById('registerForm');
    tLogin?.addEventListener('click', () => { tLogin.classList.add('is-active'); tReg?.classList.remove('is-active'); fLogin.style.display = 'block'; fReg.style.display = 'none'; });
    tReg?.addEventListener('click', () => { tReg.classList.add('is-active'); tLogin?.classList.remove('is-active'); fReg.style.display = 'block'; fLogin.style.display = 'none'; });
    [fLogin, fReg].forEach((f) => f?.addEventListener('submit', (e) => { e.preventDefault(); setRole('user'); notify('Вход выполнен.'); }));

    const qForm = document.getElementById('questionForm');
    qForm?.addEventListener('submit', (e) => { e.preventDefault(); qForm.reset(); notify('Вопрос отправлен.'); });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === SERVICES_KEY) renderServices();
    if (e.key === REVIEWS_KEY) {
      renderReviews();
      renderCabinet();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    renderPhotos();
    renderServices();
    initReviews();
    initForms();
    setRole(localStorage.getItem(ROLE_KEY) || 'guest');
  });
})();
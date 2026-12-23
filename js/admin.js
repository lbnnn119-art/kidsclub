(function () {
  'use strict';

  const app = window.KC56_APP;
  if (!app || !document.getElementById('adminServicesBody')) return;

  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rub = (n) => `${Number(n || 0).toLocaleString('ru-RU')} ₽`;
  let pendingDelete = null;

  function renderServices() {
    const list = app.getServices();
    document.getElementById('adminServicesBody').innerHTML = list.map((s) => `
      <tr>
        <td>${s.id}</td>
        <td><strong>${esc(s.title)}</strong></td>
        <td>${esc(s.age_label)}</td>
        <td>${s.duration_min} мин</td>
        <td>${rub(s.price_month)}</td>
        <td>${rub(s.price_single)}</td>
        <td class="tbl__actions">
          <button type="button" class="btn btn--outline btn--sm" data-edit="${s.id}">Изменить</button>
          <button type="button" class="btn btn--danger btn--sm" data-del-service="${s.id}">Удалить</button>
        </td>
      </tr>
    `).join('');
  }

  function renderTables() {
    renderServices();
    const services = app.getServices();
    const srvName = (id) => services.find((s) => s.id === Number(id))?.title || '—';

    document.getElementById('adminGalleryBody').innerHTML = app.data.gallery.map((g) => `
      <tr>
        <td>${g.id}</td>
        <td>${esc(g.title)}</td>
        <td>${esc(g.subtitle)} (${esc(srvName(g.service_id))})</td>
        <td>${esc(g.photo_url)}</td>
      </tr>
    `).join('');

    document.getElementById('adminReviewsBody').innerHTML = app.getReviews().map((r) => `
      <tr>
        <td>${r.id}</td>
        <td>${esc(r.author_name)}</td>
        <td>${esc(r.child_info || '—')}</td>
        <td>${esc(srvName(r.service_id))}</td>
        <td>${esc(r.created_at)}</td>
        <td>
          ${esc(r.comment_text)}
          <div class="mt-1"><button type="button" class="btn btn--danger btn--sm" data-del-review="${r.id}">Удалить</button></div>
        </td>
      </tr>
    `).join('');

    document.getElementById('adminUsersBody').innerHTML = app.data.users.map((u) => `
      <tr>
        <td>${u.id}</td>
        <td>${esc(u.full_name)}</td>
        <td>${esc(u.email)}</td>
        <td>${esc(u.phone)}</td>
        <td>${esc(u.role)}</td>
      </tr>
    `).join('');
  }

  const form = document.getElementById('serviceForm');

  document.getElementById('addServiceBtn')?.addEventListener('click', () => {
    form.reset();
    form.id.value = '';
    document.getElementById('serviceDlgTitle').textContent = 'Новое направление';
    window.KC56_DLG.open('serviceDlg');
  });

  document.getElementById('adminServicesBody')?.addEventListener('click', (e) => {
    const editId = e.target.closest('[data-edit]')?.dataset.edit;
    if (editId) {
      const s = app.getServices().find((x) => String(x.id) === String(editId));
      if (!s) return;
      form.id.value = s.id;
      form.title.value = s.title;
      form.age_label.value = s.age_label;
      form.age_group.value = s.age_group;
      form.duration_min.value = s.duration_min;
      form.price_month.value = s.price_month;
      form.price_single.value = s.price_single;
      form.summary.value = s.summary;
      document.getElementById('serviceDlgTitle').textContent = 'Редактировать направление';
      window.KC56_DLG.open('serviceDlg');
      return;
    }

    const delId = e.target.closest('[data-del-service]')?.dataset.delService;
    if (delId) {
      const s = app.getServices().find((x) => String(x.id) === String(delId));
      if (!s) return;
      pendingDelete = { type: 'service', id: s.id };
      document.getElementById('deleteDlgTitle').textContent = 'Удалить направление?';
      document.getElementById('deleteDlgText').textContent = `Удалить «${s.title}»?`;
      window.KC56_DLG.open('deleteDlg');
    }
  });

  document.getElementById('adminReviewsBody')?.addEventListener('click', (e) => {
    const delId = e.target.closest('[data-del-review]')?.dataset.delReview;
    if (!delId) return;
    const r = app.getReviews().find((x) => String(x.id) === String(delId));
    if (!r) return;
    pendingDelete = { type: 'review', id: r.id };
    document.getElementById('deleteDlgTitle').textContent = 'Удалить отзыв?';
    document.getElementById('deleteDlgText').textContent = `Удалить отзыв от «${r.author_name}»?`;
    window.KC56_DLG.open('deleteDlg');
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const list = [...app.getServices()];
    const idVal = form.id.value ? Number(form.id.value) : 0;
    const existing = list.find((x) => x.id === idVal);
    const payload = {
      id: idVal || list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1,
      title: form.title.value.trim(),
      age_label: form.age_label.value.trim(),
      age_group: form.age_group.value,
      duration_min: Number(form.duration_min.value) || 45,
      price_month: Number(form.price_month.value) || 0,
      price_single: Number(form.price_single.value) || 0,
      icon_url: existing?.icon_url || 'assets/prog-1.png',
      summary: form.summary.value.trim()
    };
    const idx = list.findIndex((x) => x.id === idVal);
    if (idx >= 0) list[idx] = payload; else list.push(payload);
    app.saveServices(list);
    window.KC56_DLG.close('serviceDlg');
    renderTables();
    window.KC56_NOTIFY('Сохранено.');
  });

  document.getElementById('confirmDeleteBtn')?.addEventListener('click', () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'service') {
      app.saveServices(app.getServices().filter((x) => x.id !== pendingDelete.id));
    } else if (pendingDelete.type === 'review') {
      app.saveReviews(app.getReviews().filter((x) => x.id !== pendingDelete.id));
    }
    pendingDelete = null;
    window.KC56_DLG.close('deleteDlg');
    renderTables();
    window.KC56_NOTIFY('Удалено.');
  });

  document.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('is-active', t === tab));
      document.querySelectorAll('.admin-tab').forEach((p) => { p.style.display = p.id === `tab-${tab.dataset.tab}` ? 'block' : 'none'; });
    });
  });

  document.addEventListener('DOMContentLoaded', renderTables);
  renderTables();
})();
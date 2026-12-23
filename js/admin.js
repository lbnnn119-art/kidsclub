(function () {
  'use strict';

  const app = window.KC56_APP;
  if (!app || !document.getElementById('adminServicesBody')) return;

  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
  const rub = (n) => `${Number(n || 0).toLocaleString('ru-RU')} ₽`;
  const byId = (id) => document.getElementById(id);
  const setHtml = (id, html) => {
    const el = byId(id);
    if (el) el.innerHTML = html;
  };
  const setText = (id, text) => {
    const el = byId(id);
    if (el) el.textContent = text;
  };
  let pendingDelete = null;

  function renderTables() {
    const services = app.getServices();
    const srvName = (id) => services.find((s) => Number(s.id) === Number(id))?.title || '—';

    setHtml('adminServicesBody', services.map((s) => `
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
    `).join(''));

    setHtml('adminGalleryBody', app.getGallery().map((g) => `
      <tr>
        <td>${g.id}</td>
        <td>${esc(g.title)}</td>
        <td>${esc(g.subtitle)} (${esc(g.service_title || srvName(g.service_id))})</td>
        <td>${esc(g.photo_url)}</td>
      </tr>
    `).join(''));

    setHtml('adminReviewsBody', app.getReviews().map((r) => `
      <tr>
        <td>${r.id}</td>
        <td>${esc(r.author_name)}</td>
        <td>${esc(r.child_info || '—')}</td>
        <td>${esc(r.service_title || srvName(r.service_id))}</td>
        <td>${esc(r.created_at)}</td>
        <td>
          ${esc(r.comment_text)}
          <div class="mt-1"><button type="button" class="btn btn--danger btn--sm" data-del-review="${r.id}">Удалить</button></div>
        </td>
      </tr>
    `).join(''));

    setHtml('adminUsersBody', app.getUsers().map((u) => `
      <tr>
        <td>${u.id}</td>
        <td>${esc(u.full_name)}</td>
        <td>${esc(u.email)}</td>
        <td>${esc(u.phone)}</td>
        <td>${esc(u.role)}</td>
      </tr>
    `).join(''));

    setHtml('adminQuestionsBody', app.getQuestions().map((q) => `
      <tr>
        <td>${q.id}</td>
        <td><strong>${esc(q.sender_name)}</strong></td>
        <td>${esc(q.contact)}</td>
        <td>${esc(q.created_at)}</td>
        <td>${q.status === 'answered' ? 'Отвечен' : 'Новый'}</td>
        <td>
          ${esc(q.message)}
          <div class="tbl__actions mt-1">
            <button type="button" class="btn btn--outline btn--sm" data-q-status="${q.id}" data-status="${q.status === 'answered' ? 'new' : 'answered'}">
              ${q.status === 'answered' ? 'Вернуть в новые' : 'Отметить отвеченным'}
            </button>
            <button type="button" class="btn btn--danger btn--sm" data-del-question="${q.id}">Удалить</button>
          </div>
        </td>
      </tr>
    `).join(''));
  }

  function openDeleteDialog(type, id, title, text) {
    pendingDelete = { type, id };
    setText('deleteDlgTitle', title);
    setText('deleteDlgText', text);
    window.KC56_DLG.open('deleteDlg');
  }

  const form = byId('serviceForm');

  byId('addServiceBtn')?.addEventListener('click', () => {
    if (!form) return;
    form.reset();
    form.id.value = '';
    setText('serviceDlgTitle', 'Новое направление');
    window.KC56_DLG.open('serviceDlg');
  });

  byId('adminServicesBody')?.addEventListener('click', (e) => {
    const editId = e.target.closest('[data-edit]')?.dataset.edit;
    if (editId && form) {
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
      setText('serviceDlgTitle', 'Редактировать направление');
      window.KC56_DLG.open('serviceDlg');
      return;
    }

    const delId = e.target.closest('[data-del-service]')?.dataset.delService;
    if (delId) {
      const s = app.getServices().find((x) => String(x.id) === String(delId));
      if (!s) return;
      openDeleteDialog('service', s.id, 'Удалить направление?', `Удалить «${s.title}»?`);
    }
  });

  byId('adminReviewsBody')?.addEventListener('click', (e) => {
    const delId = e.target.closest('[data-del-review]')?.dataset.delReview;
    if (!delId) return;
    const r = app.getReviews().find((x) => String(x.id) === String(delId));
    if (!r) return;
    openDeleteDialog('review', r.id, 'Удалить отзыв?', `Удалить отзыв от «${r.author_name}»?`);
  });

  byId('adminQuestionsBody')?.addEventListener('click', async (e) => {
    const statusBtn = e.target.closest('[data-q-status]');
    if (statusBtn) {
      const id = Number(statusBtn.dataset.qStatus);
      const nextStatus = statusBtn.dataset.status;
      try {
        await app.api(`/api/questions/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
        const list = app.getQuestions().map((q) => (Number(q.id) === id ? Object.assign({}, q, { status: nextStatus }) : q));
        app.setQuestions(list);
        renderTables();
        window.KC56_NOTIFY('Статус обновлён.');
      } catch (err) {
        window.KC56_NOTIFY(err.message);
      }
      return;
    }

    const delId = e.target.closest('[data-del-question]')?.dataset.delQuestion;
    if (delId) {
      const q = app.getQuestions().find((x) => String(x.id) === String(delId));
      if (!q) return;
      openDeleteDialog('question', q.id, 'Удалить вопрос?', `Удалить вопрос от «${q.sender_name}»?`);
    }
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const idVal = form.id.value ? Number(form.id.value) : 0;
    const existing = app.getServices().find((x) => Number(x.id) === idVal);
    const payload = {
      title: form.title.value.trim(),
      age_label: form.age_label.value.trim(),
      age_group: form.age_group.value,
      duration_min: Number(form.duration_min.value) || 45,
      price_month: Number(form.price_month.value) || 0,
      price_single: Number(form.price_single.value) || 0,
      icon_url: existing?.icon_url || 'assets/prog-1.png',
      summary: form.summary.value.trim()
    };

    try {
      const saved = idVal
        ? await app.api(`/api/services/${idVal}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await app.api('/api/services', { method: 'POST', body: JSON.stringify(payload) });
      const list = [...app.getServices()];
      const idx = list.findIndex((x) => Number(x.id) === Number(saved.id));
      if (idx >= 0) list[idx] = saved; else list.push(saved);
      app.setServices(list);
      window.KC56_DLG.close('serviceDlg');
      renderTables();
      window.KC56_NOTIFY('Сохранено в MySQL.');
    } catch (err) {
      window.KC56_NOTIFY(err.message);
    }
  });

  byId('confirmDeleteBtn')?.addEventListener('click', async () => {
    if (!pendingDelete) return;
    try {
      if (pendingDelete.type === 'service') {
        await app.api(`/api/services/${pendingDelete.id}`, { method: 'DELETE' });
        app.setServices(app.getServices().filter((x) => Number(x.id) !== Number(pendingDelete.id)));
      } else if (pendingDelete.type === 'review') {
        await app.api(`/api/reviews/${pendingDelete.id}`, { method: 'DELETE' });
        app.setReviews(app.getReviews().filter((x) => Number(x.id) !== Number(pendingDelete.id)));
      } else if (pendingDelete.type === 'question') {
        await app.api(`/api/questions/${pendingDelete.id}`, { method: 'DELETE' });
        app.setQuestions(app.getQuestions().filter((x) => Number(x.id) !== Number(pendingDelete.id)));
      }
      pendingDelete = null;
      window.KC56_DLG.close('deleteDlg');
      renderTables();
      window.KC56_NOTIFY('Удалено из MySQL.');
    } catch (err) {
      window.KC56_NOTIFY(err.message);
    }
  });

  document.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('is-active', t === tab));
      document.querySelectorAll('.admin-tab').forEach((p) => {
        p.style.display = p.id === `tab-${tab.dataset.tab}` ? 'block' : 'none';
      });
    });
  });

  document.addEventListener('kc56:sync', renderTables);
  document.addEventListener('DOMContentLoaded', renderTables);
  renderTables();
})();
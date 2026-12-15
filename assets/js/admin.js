/* AIZA LASH demo admin (Telegram-style feed) */
(function () {
  'use strict';

  var Store = window.AizaStore;
  if (!Store) return;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  var feedEl = $('#chatFeed');
  var tabs = $$('.chat-tab');
  var vacationToggle = $('#vacationToggle');
  var vacationText = $('#vacationText');
  var closedList = $('#closedList');
  var closeDateInput = $('#closeDateInput');
  var toastEl = $('#toast');

  var ui = {
    filter: 'all',
    rescheduleId: null,
    rescheduleDraft: null
  };

  var toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  function statusLabel(status) {
    if (status === 'confirmed') return 'Подтверждена';
    if (status === 'declined') return 'Отклонена';
    return 'Ожидает';
  }

  function statusPriority(status) {
    if (status === 'pending') return 0;
    if (status === 'confirmed') return 1;
    return 2;
  }

  function statusBadgeClass(status) {
    if (status === 'confirmed') return 'status-confirmed';
    if (status === 'declined') return 'status-declined';
    return 'status-pending';
  }

  function serviceTitle(booking) {
    var service = Store.getService(booking.serviceId);
    return service ? service.title : 'Услуга';
  }

  function dateUnavailableReason(iso) {
    var state = Store.load();
    if (state.vacation) return 'включён режим отпуска';
    if (Store.isPast(iso)) return 'дата уже прошла';
    if (Store.isWeekdayClosed(iso)) return 'воскресенья закрыты для записи';
    if (state.closedDates.indexOf(iso) !== -1) return 'день закрыт для записи';
    return '';
  }

  function slotUnavailableReason(booking) {
    var reason = dateUnavailableReason(booking.date);
    if (reason) return reason;
    if (Store.isSlotPast(booking.date, booking.time)) return 'время уже прошло';
    if (Store.getAvailableSlots(booking.date, booking.id).indexOf(booking.time) === -1) return 'это время уже занято другой записью';
    return '';
  }

  function renderBookingCard(booking) {
    var service = Store.getService(booking.serviceId);
    var addonText = booking.addon ? 'Креативные изгибы или цветные ресницы' : '';
    var dateText = Store.formatWeekday(booking.date) + ', ' + Store.formatDate(booking.date, { day: 'numeric', month: 'long' });

    var html = '';
    html += '<article class="booking-msg' + (booking.status === 'declined' ? ' is-declined' : '') + '" data-id="' + esc(booking.id) + '">';
    html += '<div class="msg-head">';
    html += '<span class="msg-kind">' + (booking.status === 'pending' ? 'Новая заявка' : 'Запись клиента') + '</span>';
    html += '<span class="status-badge ' + statusBadgeClass(booking.status) + '">' + statusLabel(booking.status) + '</span>';
    html += '</div>';
    html += '<div class="msg-fields">';
    html += '<div class="msg-field"><span>Клиент</span><span>' + esc(booking.name) + '</span></div>';
    html += '<div class="msg-field"><span>Телефон</span><a href="tel:' + esc(booking.phone.replace(/[^\d+]/g, '')) + '">' + esc(booking.phone) + '</a></div>';
    html += '<div class="msg-field"><span>Услуга</span><span>' + esc(service ? service.title : '') + '</span></div>';
    if (addonText) html += '<div class="msg-field"><span>Дополнительно</span><span>' + addonText + '</span></div>';
    html += '<div class="msg-field"><span>Дата</span><span>' + esc(dateText) + '</span></div>';
    html += '<div class="msg-field"><span>Время</span><span>' + esc(booking.time) + '</span></div>';
    html += '<div class="msg-field msg-total"><span>Стоимость</span><span>' + Store.formatMoney(booking.price) + '</span></div>';
    html += '</div>';
    if (booking.comment) {
      html += '<div class="msg-comment">Комментарий: ' + esc(booking.comment) + '</div>';
    }

    html += '<div class="msg-actions">';
    if (booking.status === 'pending') {
      html += '<button class="msg-btn msg-btn-approve" type="button" data-action="approve" data-id="' + esc(booking.id) + '">Подтвердить</button>';
      html += '<button class="msg-btn msg-btn-decline" type="button" data-action="decline" data-id="' + esc(booking.id) + '">Отклонить</button>';
      html += '<button class="msg-btn msg-btn-neutral" type="button" data-action="reschedule" data-id="' + esc(booking.id) + '">Перенести</button>';
    } else if (booking.status === 'confirmed') {
      html += '<button class="msg-btn msg-btn-neutral" type="button" data-action="reschedule" data-id="' + esc(booking.id) + '">Перенести</button>';
      html += '<button class="msg-btn msg-btn-decline" type="button" data-action="decline" data-id="' + esc(booking.id) + '">Отменить запись</button>';
    } else {
      html += '<button class="msg-btn msg-btn-neutral" type="button" data-action="restore" data-id="' + esc(booking.id) + '">Вернуть в новые</button>';
      html += '<button class="msg-btn msg-btn-neutral" type="button" data-action="reschedule" data-id="' + esc(booking.id) + '">Перенести</button>';
    }
    html += '</div>';

    if (ui.rescheduleId === booking.id) {
      var draft = ui.rescheduleDraft || { date: booking.date, time: booking.time };
      var slots = Store.getAvailableSlots(draft.date, booking.id);
      var draftReason = dateUnavailableReason(draft.date);
      if (!draftReason && Store.isPast(draft.date)) draftReason = 'дата уже прошла';
      var emptyMessage = draftReason
        ? 'Дата недоступна: ' + draftReason + '.'
        : (slots.length ? '' : 'На эту дату свободного времени нет.');
      html += '<div class="reschedule-panel">';
      html += '<div class="reschedule-row">';
      html += '<label class="reschedule-field"><span class="caption-3">Новая дата</span>';
      html += '<input class="input" type="date" data-reschedule-date="' + esc(booking.id) + '" min="' + Store.todayISO() + '" value="' + esc(draft.date) + '"></label>';
      html += '<label class="reschedule-field"><span class="caption-3">Время</span>';
      html += '<select class="input" data-reschedule-time="' + esc(booking.id) + '"' + (slots.length ? '' : ' disabled') + '>';
      if (slots.length) {
        if (slots.indexOf(draft.time) === -1) draft.time = slots[0];
        slots.forEach(function (slot) {
          html += '<option value="' + slot + '"' + (slot === draft.time ? ' selected' : '') + '>' + slot + '</option>';
        });
      } else {
        html += '<option value="">Нет свободного времени</option>';
      }
      html += '</select></label>';
      html += '</div>';
      if (emptyMessage) html += '<p class="reschedule-error">' + esc(emptyMessage) + '</p>';
      html += '<div class="reschedule-actions">';
      html += '<button class="msg-btn msg-btn-approve" type="button" data-action="reschedule-save" data-id="' + esc(booking.id) + '"' + (slots.length ? '' : ' disabled') + '>Сохранить</button>';
      html += '<button class="msg-btn msg-btn-neutral" type="button" data-action="reschedule-cancel" data-id="' + esc(booking.id) + '">Отмена</button>';
      html += '</div>';
      html += '</div>';
      ui.rescheduleDraft = draft;
    }

    html += '</article>';
    return html;
  }

  function emptyState() {
    var titles = {
      pending: 'Новых заявок пока нет',
      confirmed: 'Нет подтверждённых записей',
      declined: 'Нет отклонённых заявок',
      all: 'Записей пока нет'
    };
    return '<div class="feed-empty">' +
      '<span class="feed-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 6h16v12H4zM4 10h16M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '<p class="title-3">' + titles[ui.filter] + '</p>' +
      '<p class="caption-2">Когда клиент оставит запись на сайте, она появится здесь.</p>' +
      '</div>';
  }

  function renderFeed(state) {
    var counts = { all: state.bookings.length, pending: 0, confirmed: 0, declined: 0 };
    state.bookings.forEach(function (b) {
      if (counts[b.status] != null) counts[b.status]++;
    });
    $$('.tab-count').forEach(function (el) {
      var key = el.getAttribute('data-count');
      el.textContent = String(counts[key] || 0);
    });

    var visible = state.bookings.filter(function (b) {
      return ui.filter === 'all' || b.status === ui.filter;
    });
    visible.sort(function (a, b) {
      var p = statusPriority(a.status) - statusPriority(b.status);
      if (p !== 0) return p;
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.time < b.time ? -1 : (a.time > b.time ? 1 : 0);
    });

    if (!visible.length) {
      feedEl.innerHTML = emptyState();
      return;
    }
    feedEl.innerHTML = visible.map(renderBookingCard).join('');
  }

  function renderStats(state) {
    var pending = state.bookings.filter(function (b) { return b.status === 'pending'; }).length;
    var confirmed = state.bookings.filter(function (b) { return b.status === 'confirmed'; }).length;
    $('#statPending').textContent = String(pending);
    $('#statConfirmed').textContent = String(confirmed);

    var today = Store.todayISO();
    var upcoming = state.bookings.filter(function (b) {
      return (b.status === 'confirmed' || b.status === 'pending') && b.date >= today;
    }).sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.time < b.time ? -1 : 1;
    });
    var nextEl = $('#statNext');
    if (upcoming.length) {
      var first = upcoming[0];
      nextEl.textContent = Store.formatDate(first.date, { day: 'numeric', month: 'short' }) + ', ' + first.time;
      nextEl.title = first.status === 'pending' ? 'Ожидает подтверждения' : 'Подтверждена';
    } else {
      nextEl.textContent = '—';
    }
  }

  function renderVacation(state) {
    vacationToggle.checked = state.vacation;
    vacationText.textContent = state.vacation ? 'Запись на сайте закрыта' : 'Запись на сайте открыта';
  }

  function renderClosed(state) {
    if (!state.closedDates.length) {
      closedList.innerHTML = '';
      return;
    }
    closedList.innerHTML = state.closedDates.map(function (iso) {
      var label = Store.formatDate(iso, { day: 'numeric', month: 'short' }) + ', ' + Store.formatWeekday(iso);
      return '<li class="closed-chip">' + esc(label) +
        '<button type="button" data-open-date="' + esc(iso) + '" aria-label="Открыть дату ' + esc(label) + '">×</button></li>';
    }).join('');
  }

  function renderAll() {
    var state = Store.load();
    if (closeDateInput) closeDateInput.min = Store.todayISO();
    renderFeed(state);
    renderStats(state);
    renderVacation(state);
    renderClosed(state);
  }

  function activateTab(tab) {
    ui.filter = tab.getAttribute('data-filter');
    tabs.forEach(function (t) {
      var active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.setAttribute('tabindex', active ? '0' : '-1');
    });
    ui.rescheduleId = null;
    ui.rescheduleDraft = null;
    renderAll();
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { activateTab(tab); });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var idx = tabs.indexOf(tab);
      var next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      activateTab(next);
      next.focus();
    });
  });
  tabs.forEach(function (t, i) { t.setAttribute('tabindex', i === 0 ? '0' : '-1'); });

  feedEl.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    var state = Store.load();
    var booking = null;
    state.bookings.forEach(function (b) { if (b.id === id) booking = b; });
    if (!booking) return;

    if (action === 'approve') {
      var approveReason = slotUnavailableReason(booking);
      if (approveReason) {
        toast('Нельзя подтвердить: ' + approveReason);
        return;
      }
      Store.updateBooking(id, { status: 'confirmed' });
      toast('Запись подтверждена: ' + booking.name);
    } else if (action === 'decline') {
      Store.updateBooking(id, { status: 'declined' });
      toast('Заявка отклонена, слот освобождён');
    } else if (action === 'restore') {
      var restoreReason = slotUnavailableReason(booking);
      if (restoreReason) {
        toast('Нельзя вернуть в новые: ' + restoreReason);
        return;
      }
      Store.updateBooking(id, { status: 'pending' });
      toast('Заявка возвращена в новые');
    } else if (action === 'reschedule') {
      if (ui.rescheduleId === id) {
        ui.rescheduleId = null;
        ui.rescheduleDraft = null;
      } else {
        ui.rescheduleId = id;
        ui.rescheduleDraft = { date: booking.date, time: booking.time };
      }
    } else if (action === 'reschedule-cancel') {
      ui.rescheduleId = null;
      ui.rescheduleDraft = null;
    } else if (action === 'reschedule-save') {
      var draft = ui.rescheduleDraft;
      if (!draft || !draft.date || !draft.time) {
        toast('Выберите дату и время');
        return;
      }
      var dateReason = dateUnavailableReason(draft.date);
      if (dateReason) {
        toast('Нельзя перенести: ' + dateReason);
        return;
      }
      if (Store.isSlotPast(draft.date, draft.time)) {
        toast('Нельзя перенести: время уже прошло');
        return;
      }
      if (Store.getAvailableSlots(draft.date, id).indexOf(draft.time) === -1) {
        toast('Это время уже занято. Выберите другое.');
        return;
      }
      Store.updateBooking(id, { date: draft.date, time: draft.time });
      toast('Время изменено: ' + Store.formatDate(draft.date, { day: 'numeric', month: 'short' }) + ', ' + draft.time);
      ui.rescheduleId = null;
      ui.rescheduleDraft = null;
    }
    renderAll();
    var focusTarget = null;
    if (ui.rescheduleId) focusTarget = feedEl.querySelector('[data-reschedule-date]');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
    else feedEl.focus({ preventScroll: true });
  });

  feedEl.addEventListener('change', function (e) {
    var target = e.target;
    if (!target || !target.getAttribute) return;
    var dateId = target.getAttribute('data-reschedule-date');
    if (dateId) {
      var booking = null;
      Store.load().bookings.forEach(function (b) { if (b.id === dateId) booking = b; });
      if (!booking) return;
      var newDate = target.value;
      var slots = Store.getAvailableSlots(newDate, dateId);
      ui.rescheduleDraft = { date: newDate, time: slots.length ? slots[0] : null };
      renderAll();
      var dateEl = feedEl.querySelector('[data-reschedule-date]');
      if (dateEl) dateEl.focus({ preventScroll: true });
      return;
    }
    var timeId = target.getAttribute('data-reschedule-time');
    if (timeId && ui.rescheduleDraft) {
      ui.rescheduleDraft.time = target.value;
    }
  });

  vacationToggle.addEventListener('change', function () {
    var state = Store.setVacation(vacationToggle.checked);
    renderAll();
    toast(state.vacation ? 'Режим отпуска включён: запись на сайте закрыта' : 'Режим отпуска выключен: запись открыта');
  });

  $('#closeDateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var iso = closeDateInput.value;
    if (!iso) {
      toast('Выберите дату');
      return;
    }
    if (iso < Store.todayISO()) {
      toast('Нельзя закрыть прошедшую дату');
      return;
    }
    if (Store.isWeekdayClosed(iso)) {
      toast('Воскресенья закрыты всегда');
      return;
    }
    var activeOnDate = Store.load().bookings.filter(function (b) {
      return b.date === iso && (b.status === 'pending' || b.status === 'confirmed');
    });
    if (activeOnDate.length) {
      toast('На этот день есть записи (' + activeOnDate.length + '). Сначала перенесите или отклоните их.');
      return;
    }
    Store.addClosedDate(iso);
    closeDateInput.value = '';
    renderAll();
    toast('День закрыт для записи');
  });

  closedList.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-open-date]') : null;
    if (!btn) return;
    Store.removeClosedDate(btn.getAttribute('data-open-date'));
    renderAll();
    toast('День снова открыт для записи');
  });

  $('#resetDemo').addEventListener('click', function () {
    try {
      window.localStorage.removeItem(Store.STORAGE_KEY);
    } catch (err) { /* no-op */ }
    window.location.reload();
  });

  window.addEventListener('storage', function (e) {
    if (e.key === Store.STORAGE_KEY) renderAll();
  });

  renderAll();
})();

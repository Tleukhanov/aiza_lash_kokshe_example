/* AIZA LASH landing page interactions */
(function () {
  'use strict';

  var Store = window.AizaStore;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* Footer year */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* Mobile menu */
  var menuToggle = $('.menu-toggle');
  var mobileMenu = $('#mobileMenu');
  function menuFocusables() {
    return [menuToggle].concat($$('a', mobileMenu));
  }
  function menuKeydown(e) {
    if (mobileMenu.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
      if (menuToggle) menuToggle.focus();
      return;
    }
    if (e.key !== 'Tab') return;
    var items = menuFocusables().filter(function (el) { return el && !el.disabled; });
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    var activeIndex = items.indexOf(document.activeElement);
    if (e.shiftKey && (activeIndex <= 0)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (activeIndex === items.length - 1 || activeIndex === -1)) {
      e.preventDefault();
      first.focus();
    }
  }
  function closeMenu() {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
    mobileMenu.classList.remove('is-open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', menuKeydown);
    window.setTimeout(function () {
      if (menuToggle.getAttribute('aria-expanded') === 'false') mobileMenu.hidden = true;
    }, 300);
  }
  function openMenu() {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Закрыть меню');
    mobileMenu.hidden = false;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', menuKeydown);
    window.requestAnimationFrame(function () { mobileMenu.classList.add('is-open'); });
    var firstLink = $('a', mobileMenu);
    if (firstLink) firstLink.focus();
  }
  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', function () {
      if (menuToggle.getAttribute('aria-expanded') === 'true') closeMenu();
      else openMenu();
    });
    $$('a', mobileMenu).forEach(function (link) { link.addEventListener('click', closeMenu); });
  }

  /* Hide the sticky mobile CTA while the booking block is on screen */
  var mobileCta = $('.mobile-cta');
  var bookingSection = $('#booking');
  if (mobileCta && bookingSection && 'IntersectionObserver' in window) {
    var bookingObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        mobileCta.classList.toggle('is-hidden', entry.isIntersecting);
      });
    }, { threshold: 0.08 });
    bookingObserver.observe(bookingSection);
  }

  /* Scroll reveal */
  var revealTargets = $$('.section-head, .benefit-card, .price-row, .extras, .gallery-item, .booking-aside, .booking-card, .contacts-grid > *');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    revealTargets.forEach(function (el, i) {
      el.setAttribute('data-reveal', '');
      if (i % 4) el.style.transitionDelay = (i % 4) * 0.06 + 's';
    });
    var revealObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach(function (el) { revealObserver.observe(el); });
  }

  /* Tagline reveal */
  var tagline = $('[data-reveal-words]');
  if (tagline) {
    var text = tagline.textContent.trim();
    tagline.textContent = '';
    var words = text.split(/\s+/);
    var spans = words.map(function (word, i) {
      var span = document.createElement('span');
      span.className = 'word';
      span.textContent = word;
      tagline.appendChild(span);
      if (i < words.length - 1) tagline.appendChild(document.createTextNode(' '));
      return span;
    });
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var wordObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-lit');
            wordObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
      spans.forEach(function (s) { wordObserver.observe(s); });
    } else {
      spans.forEach(function (s) { s.classList.add('is-lit'); });
    }
  }

  /* Lightbox */
  var lightbox = $('#lightbox');
  var lightboxImg = $('#lightboxImg');
  var lightboxCaption = $('#lightboxCaption');
  var galleryButtons = $$('.gallery-item');
  var currentImage = 0;
  var lastFocused = null;

  function showImage(index) {
    if (!galleryButtons.length) return;
    currentImage = (index + galleryButtons.length) % galleryButtons.length;
    var btn = galleryButtons[currentImage];
    var img = $('img', btn);
    lightboxImg.src = btn.getAttribute('data-lightbox');
    lightboxImg.alt = img ? img.alt : '';
    lightboxCaption.textContent = btn.getAttribute('data-caption') || '';
  }
  function setBackgroundInert(value) {
    $$('.site-header, main, .site-footer, .mobile-cta').forEach(function (el) {
      if (value) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }
  function openLightbox(index) {
    lastFocused = document.activeElement;
    showImage(index);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    setBackgroundInert(true);
    window.requestAnimationFrame(function () { lightbox.classList.add('is-open'); });
    $('#lightboxClose').focus();
  }
  function closeLightbox() {
    lightbox.classList.remove('is-open');
    document.body.style.overflow = '';
    setBackgroundInert(false);
    window.setTimeout(function () { lightbox.hidden = true; }, 250);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }
  if (lightbox) {
    galleryButtons.forEach(function (btn, i) {
      btn.addEventListener('click', function () { openLightbox(i); });
    });
    $('#lightboxClose').addEventListener('click', closeLightbox);
    $('#lightboxPrev').addEventListener('click', function () { showImage(currentImage - 1); });
    $('#lightboxNext').addEventListener('click', function () { showImage(currentImage + 1); });
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener('keydown', function (e) {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') showImage(currentImage - 1);
      if (e.key === 'ArrowRight') showImage(currentImage + 1);
      if (e.key === 'Tab') {
        var focusables = [$('#lightboxClose'), $('#lightboxPrev'), $('#lightboxNext')];
        var idx = focusables.indexOf(document.activeElement);
        e.preventDefault();
        var next = (idx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
        focusables[next].focus();
      }
    });
    var touchStartX = null;
    lightbox.addEventListener('touchstart', function (e) {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (touchStartX === null) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 48) showImage(currentImage + (dx < 0 ? 1 : -1));
      touchStartX = null;
    }, { passive: true });
  }

  /* Booking wizard */
  var form = $('#bookingForm');
  if (!form) return;

  var state = {
    step: 1,
    serviceId: null,
    addon: false,
    date: null,
    time: null,
    calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    lastBooking: null
  };
  var MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  var DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  var serviceOptionsEl = $('#serviceOptions');
  var addonInput = $('#addonCreative');
  var totalStep1 = $('#totalStep1');
  var toStep2 = $('#toStep2');
  var toStep3 = $('#toStep3');
  var backToStep1 = $('#backToStep1');
  var backToStep2 = $('#backToStep2');
  var calMonthEl = $('#calMonth');
  var calDaysEl = $('#calDays');
  var calPrev = $('#calPrev');
  var calNext = $('#calNext');
  var timeLabel = $('#timeLabel');
  var timeSlotsEl = $('#timeSlots');
  var vacationBanner = $('#vacationBanner');
  var bookingSummary = $('#bookingSummary');
  var successSummary = $('#successSummary');

  function totalPrice() {
    var service = Store.getService(state.serviceId);
    if (!service) return 0;
    return service.price + (state.addon ? Store.ADDON_PRICE : 0);
  }

  function isVacation() { return Store.load().vacation; }

  function renderServices() {
    serviceOptionsEl.innerHTML = '';
    Store.SERVICES.forEach(function (service) {
      var label = document.createElement('label');
      label.className = 'service-option' + (state.serviceId === service.id ? ' is-selected' : '');
      label.innerHTML =
        '<input type="radio" name="service" value="' + service.id + '"' + (state.serviceId === service.id ? ' checked' : '') + '>' +
        '<span class="radio-dot" aria-hidden="true"></span>' +
        '<span class="service-option-text">' +
          '<span class="title-3">' + service.title + '</span>' +
          '<span class="caption-2">' + service.desc + '</span>' +
        '</span>' +
        '<span class="service-option-price">' + Store.formatMoney(service.price) + '</span>';
      serviceOptionsEl.appendChild(label);
    });
    totalStep1.textContent = Store.formatMoney(totalPrice());
    toStep2.disabled = !state.serviceId || isVacation();
  }

  serviceOptionsEl.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'service') {
      state.serviceId = e.target.value;
      $('#errorStep1').hidden = true;
      renderServices();
    }
  });
  addonInput.addEventListener('change', function () {
    state.addon = addonInput.checked;
    totalStep1.textContent = Store.formatMoney(totalPrice());
  });

  function updateVacationUI() {
    var vacation = isVacation();
    vacationBanner.hidden = !vacation;
    toStep2.disabled = !state.serviceId || vacation;
    if (vacation) {
      state.date = null;
      state.time = null;
    }
    renderCalendar();
    renderSlots();
  }

  function renderCalendar() {
    var month = state.calendarMonth;
    var today = Store.todayISO();
    var now = new Date();
    var currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    var maxMonthStart = new Date(now.getFullYear(), now.getMonth() + 2, 1);

    calMonthEl.textContent = MONTH_NAMES[month.getMonth()] + ' ' + month.getFullYear();
    calPrev.disabled = month <= currentMonthStart;
    calNext.disabled = month >= maxMonthStart;

    calDaysEl.innerHTML = '';
    var firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    var offset = (firstDay.getDay() + 6) % 7; // Monday first
    var daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

    for (var i = 0; i < offset; i++) {
      var empty = document.createElement('span');
      empty.className = 'cal-day-empty';
      calDaysEl.appendChild(empty);
    }
    for (var d = 1; d <= daysInMonth; d++) {
      (function (day) {
        var iso = Store.toISO(new Date(month.getFullYear(), month.getMonth(), day));
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-day';
        btn.textContent = String(day);
        btn.setAttribute('data-date', iso);

        var disabled = false;
        if (iso < today) disabled = true;
        if (Store.isWeekdayClosed(iso)) disabled = true;
        if (isVacation()) disabled = true;
        if (Store.load().closedDates.indexOf(iso) !== -1) disabled = true;
        if (iso === today && !disabled) btn.classList.add('is-today');
        if (state.date === iso) btn.classList.add('is-selected');
        btn.disabled = disabled;
        btn.setAttribute('aria-label', Store.formatDate(iso, { day: 'numeric', month: 'long' }) + (disabled ? ', недоступно' : ''));
        if (!disabled) {
          btn.addEventListener('click', function () {
            state.date = iso;
            state.time = null;
            $('#errorStep2').hidden = true;
            $('#errorStep2').textContent = 'Выберите дату и время.';
            renderCalendar();
            renderSlots();
          });
        }
        calDaysEl.appendChild(btn);
      })(d);
    }
  }

  function renderSlots() {
    timeSlotsEl.innerHTML = '';
    toStep3.disabled = true;

    if (isVacation()) {
      timeLabel.textContent = 'Онлайн-запись закрыта: мастер в отпуске';
      return;
    }
    if (!state.date) {
      timeLabel.textContent = 'Выберите дату, чтобы увидеть свободное время';
      return;
    }
    if (!Store.canBookDate(state.date)) {
      timeLabel.textContent = 'Этот день недоступен для записи';
      return;
    }
    timeLabel.textContent = Store.formatWeekday(state.date) + ', ' + Store.formatDate(state.date) + ' · свободное время';
    var available = Store.getAvailableSlots(state.date);
    if (!available.length) {
      var empty = document.createElement('p');
      empty.className = 'time-empty';
      empty.textContent = 'На этот день свободного времени нет. Выберите другую дату.';
      timeSlotsEl.appendChild(empty);
      return;
    }
    available.forEach(function (slot) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'time-slot' + (state.time === slot ? ' is-selected' : '');
      btn.textContent = slot;
      btn.setAttribute('aria-pressed', state.time === slot ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.time = slot;
        $('#errorStep2').hidden = true;
        $('#errorStep2').textContent = 'Выберите дату и время.';
        renderSlots();
      });
      timeSlotsEl.appendChild(btn);
    });
    toStep3.disabled = !state.time;
  }

  function renderSummary(el, booking) {
    var service = Store.getService(booking.serviceId);
    var rows = [
      ['Услуга', service ? service.title : ''],
      ['Дополнительно', booking.addon ? 'Креативные изгибы или цветные ресницы' : null],
      ['Дата', Store.formatWeekday(booking.date) + ', ' + Store.formatDate(booking.date, { day: 'numeric', month: 'long', year: 'numeric' })],
      ['Время', booking.time]
    ].filter(function (r) { return r[1]; });

    var html = rows.map(function (r) {
      return '<div class="summary-row"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>';
    }).join('');
    html += '<div class="summary-row summary-total"><span>Итого</span><span>' + Store.formatMoney(booking.price) + '</span></div>';
    el.innerHTML = html;
  }

  function focusStep(step) {
    var target = step === 4
      ? $('.success-step .heading-4')
      : $('.booking-step[data-step="' + step + '"] .step-title');
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }

  function goToStep(step) {
    state.step = step;
    $$('.booking-step', form).forEach(function (el) {
      el.hidden = el.getAttribute('data-step') !== String(step);
    });
    $$('.success-step').forEach(function (el) {
      el.hidden = step !== 4;
    });
    $('.steps').hidden = step === 4;
    if (step === 4) {
      focusStep(4);
      return;
    }
    $$('[data-step-indicator]').forEach(function (ind) {
      var n = Number(ind.getAttribute('data-step-indicator'));
      ind.classList.toggle('is-active', n === step);
      ind.classList.toggle('is-done', n < step);
    });
    if (step === 2) {
      renderCalendar();
      renderSlots();
    }
    if (step === 3) {
      var s = Store.getService(state.serviceId);
      renderSummary(bookingSummary, {
        serviceId: state.serviceId,
        addon: state.addon,
        date: state.date,
        time: state.time,
        price: totalPrice()
      });
      if (s) {
        $('#bookingCard').setAttribute('data-service', s.id);
      }
    }
    var card = $('#bookingCard');
    if (card && step > 1) {
      var rect = card.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }
    focusStep(step);
  }

  toStep2.addEventListener('click', function () {
    if (!state.serviceId) {
      $('#errorStep1').hidden = false;
      return;
    }
    if (isVacation()) return;
    goToStep(2);
  });
  backToStep1.addEventListener('click', function () { goToStep(1); });
  toStep3.addEventListener('click', function () {
    if (!state.date || !state.time) {
      $('#errorStep2').hidden = false;
      return;
    }
    goToStep(3);
  });
  backToStep2.addEventListener('click', function () { goToStep(2); });

  calPrev.addEventListener('click', function () {
    state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() - 1, 1);
    renderCalendar();
  });
  calNext.addEventListener('click', function () {
    state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + 1, 1);
    renderCalendar();
  });

  function showFieldError(input, errorEl, show) {
    errorEl.hidden = !show;
    input.classList.toggle('has-error', show);
    input.setAttribute('aria-invalid', show ? 'true' : 'false');
  }
  $('#clientName').addEventListener('input', function () {
    if ($('#clientName').value.trim().length >= 2) showFieldError($('#clientName'), $('#nameError'), false);
  });
  $('#clientPhone').addEventListener('input', function () {
    var digits = $('#clientPhone').value.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) showFieldError($('#clientPhone'), $('#phoneError'), false);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nameInput = $('#clientName');
    var phoneInput = $('#clientPhone');
    var commentInput = $('#clientComment');
    var name = nameInput.value.trim();
    var phone = phoneInput.value.trim();
    var digits = phone.replace(/\D/g, '');
    var nameBad = name.length < 2;
    var phoneBad = digits.length < 10 || digits.length > 15;
    showFieldError(nameInput, $('#nameError'), nameBad);
    showFieldError(phoneInput, $('#phoneError'), phoneBad);
    if (nameBad || phoneBad) {
      $('#errorStep3').hidden = false;
      (nameBad ? nameInput : phoneInput).focus();
      return;
    }
    $('#errorStep3').hidden = true;

    if (!state.serviceId || !state.date || !state.time) {
      goToStep(1);
      return;
    }
    if (!Store.getAvailableSlots(state.date).length || Store.getAvailableSlots(state.date).indexOf(state.time) === -1) {
      state.time = null;
      goToStep(2);
      $('#errorStep2').hidden = false;
      $('#errorStep2').textContent = 'Выбранное время уже заняли. Выберите другое.';
      return;
    }

    var booking = Store.createBooking({
      name: name,
      phone: phone,
      serviceId: state.serviceId,
      addon: state.addon,
      date: state.date,
      time: state.time,
      comment: commentInput.value.trim()
    });
    state.lastBooking = booking;
    renderSummary(successSummary, booking);
    form.reset();
    goToStep(4);
    $('#bookingCard').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  });

  $('#newBookingBtn').addEventListener('click', function () {
    state.serviceId = null;
    state.addon = false;
    state.date = null;
    state.time = null;
    addonInput.checked = false;
    $('#errorStep1').hidden = true;
    $('#errorStep2').hidden = true;
    $('#errorStep3').hidden = true;
    renderServices();
    goToStep(1);
    $('#bookingCard').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });

  /* Price list "book" buttons */
  $$('[data-book]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-book');
      state.serviceId = id;
      state.addon = false;
      addonInput.checked = false;
      state.date = null;
      state.time = null;
      $('#errorStep1').hidden = true;
      $('#errorStep2').hidden = true;
      $('#errorStep3').hidden = true;
      renderServices();
      goToStep(1);
      var booking = $('#booking');
      if (booking) booking.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      var card = $('#bookingCard');
      if (card) {
        card.classList.add('is-highlight');
        window.setTimeout(function () { card.classList.remove('is-highlight'); }, 900);
      }
    });
  });

  function refreshFromStore() {
    var vacation = isVacation();
    vacationBanner.hidden = !vacation;
    if (vacation) {
      state.date = null;
      state.time = null;
    }
    if (state.step === 1) {
      renderServices();
      toStep2.disabled = !state.serviceId || vacation;
    }
    if (state.step === 2) {
      renderCalendar();
      renderSlots();
    }
    if (state.step === 3 && vacation) {
      $('#errorStep2').textContent = 'Мастер ушёл в отпуск, запись временно закрыта. Выберите другую дату после окончания отпуска.';
      goToStep(2);
      $('#errorStep2').hidden = false;
    }
  }
  window.addEventListener('storage', function (e) {
    if (e.key === Store.STORAGE_KEY) refreshFromStore();
  });

  renderServices();
  updateVacationUI();
})();

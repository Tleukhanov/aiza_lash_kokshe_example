/* Shared demo data layer for the landing page and admin demo. */
(function () {
  'use strict';

  var STORAGE_KEY = 'aiza_mvp_v1';

  var SERVICES = [
    { id: 'classic', title: 'Классика', desc: 'Естественный эффект, ресницы по одной', price: 10000 },
    { id: 'wet', title: 'Мокрый эффект', desc: 'Глянцевый выразительный взгляд', price: 11000 },
    { id: '2d', title: 'Объём 2D, 3D, 4D', desc: 'Плотность и выразительность на каждый день', price: 11000 },
    { id: '5d', title: 'Объём 5D–8D', desc: 'Максимально густой и яркий эффект', price: 12000 },
    { id: 'effects', title: 'Дополнительные эффекты', desc: 'Лучики, Кайли, стрелка, аниме, американка', price: 12000 },
    { id: 'correction', title: 'Коррекция', desc: 'До 2–2,5 недель после наращивания', price: 7500 }
  ];

  var ADDON_PRICE = 1000;
  var SLOTS = ['10:00', '12:30', '15:00', '17:30', '20:00'];
  var CLOSED_WEEKDAYS = [0]; // Sunday

  var memoryState = null;
  var storageOK = true;
  try {
    var probe = '__aiza_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
  } catch (e) {
    storageOK = false;
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function toISO(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function fromISO(iso) {
    var parts = iso.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function todayISO() { return toISO(new Date()); }

  function addDays(date, days) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function formatDate(iso, opts) {
    var d = fromISO(iso);
    var defaultOpts = { day: 'numeric', month: 'long' };
    return d.toLocaleDateString('ru-RU', opts || defaultOpts);
  }

  function formatWeekday(iso) {
    return fromISO(iso).toLocaleDateString('ru-RU', { weekday: 'short' });
  }

  function formatMoney(value) {
    return value.toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' ₸';
  }

  function getService(id) {
    for (var i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i].id === id) return SERVICES[i];
    }
    return null;
  }

  function nextOpenDay(from, minOffset) {
    var d = addDays(from, minOffset);
    while (CLOSED_WEEKDAYS.indexOf(d.getDay()) !== -1) d = addDays(d, 1);
    return toISO(d);
  }

  function createSeedState() {
    var now = new Date();
    var d1 = nextOpenDay(now, 1);
    var d2 = nextOpenDay(now, 2);
    if (d2 === d1) d2 = nextOpenDay(now, 3);
    return {
      seeded: true,
      version: 1,
      vacation: false,
      closedDates: [],
      bookings: [
        {
          id: 'demo-1',
          name: 'Алина',
          phone: '+7 701 000 00 01',
          serviceId: 'wet',
          addon: false,
          date: d1,
          time: '15:00',
          comment: 'Хочу мягкий объём',
          price: 11000,
          status: 'pending',
          createdAt: new Date().toISOString(),
          demo: true
        },
        {
          id: 'demo-2',
          name: 'Мадина',
          phone: '+7 701 000 00 02',
          serviceId: 'classic',
          addon: true,
          date: d2,
          time: '10:00',
          comment: '',
          price: 11000,
          status: 'confirmed',
          createdAt: new Date().toISOString(),
          demo: true
        }
      ]
    };
  }

  function normalize(state) {
    if (!state || typeof state !== 'object') return createSeedState();
    if (!Array.isArray(state.bookings)) state.bookings = [];
    if (!Array.isArray(state.closedDates)) state.closedDates = [];
    state.closedDates = state.closedDates.filter(function (d) { return d >= todayISO(); });
    state.vacation = !!state.vacation;
    if (!state.seeded) {
      var seed = createSeedState();
      state.seeded = true;
      state.bookings = state.bookings.concat(seed.bookings);
    }
    return state;
  }

  function load() {
    if (!storageOK) {
      if (!memoryState) memoryState = createSeedState();
      return memoryState;
    }
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var initial = createSeedState();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      return normalize(JSON.parse(raw));
    } catch (e) {
      if (!memoryState) memoryState = createSeedState();
      return memoryState;
    }
  }

  function save(state) {
    if (!storageOK) {
      memoryState = state;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      memoryState = state;
    }
  }

  function isWeekdayClosed(iso) {
    return CLOSED_WEEKDAYS.indexOf(fromISO(iso).getDay()) !== -1;
  }

  function isDateClosed(iso) {
    var state = load();
    if (state.vacation) return true;
    if (isWeekdayClosed(iso)) return true;
    return state.closedDates.indexOf(iso) !== -1;
  }

  function isPast(iso) {
    return iso < todayISO();
  }

  function canBookDate(iso) {
    if (!iso) return false;
    if (isPast(iso)) return false;
    if (isDateClosed(iso)) return false;
    return true;
  }

  function busyTimes(iso, ignoreId) {
    var state = load();
    var times = [];
    state.bookings.forEach(function (b) {
      if (b.date !== iso) return;
      if (b.id === ignoreId) return;
      if (b.status === 'declined') return;
      times.push(b.time);
    });
    return times;
  }

  function isSlotPast(iso, time) {
    var today = todayISO();
    if (iso < today) return true;
    if (iso > today) return false;
    var now = new Date();
    var nowMinutes = now.getHours() * 60 + now.getMinutes();
    var parts = String(time).split(':');
    var slotMinutes = Number(parts[0]) * 60 + Number(parts[1] || 0);
    return slotMinutes <= nowMinutes;
  }

  function getAvailableSlots(iso, ignoreId) {
    if (!canBookDate(iso)) return [];
    var busy = busyTimes(iso, ignoreId);
    return SLOTS.filter(function (t) {
      return busy.indexOf(t) === -1 && !isSlotPast(iso, t);
    });
  }

  function createBooking(data) {
    var state = load();
    var service = getService(data.serviceId);
    var price = (service ? service.price : 0) + (data.addon ? ADDON_PRICE : 0);
    var booking = {
      id: 'b-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: data.name,
      phone: data.phone,
      serviceId: data.serviceId,
      addon: !!data.addon,
      date: data.date,
      time: data.time,
      comment: data.comment || '',
      price: price,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    state.bookings.push(booking);
    save(state);
    return booking;
  }

  function updateBooking(id, patch) {
    var state = load();
    var updated = null;
    state.bookings = state.bookings.map(function (b) {
      if (b.id !== id) return b;
      updated = Object.assign({}, b, patch);
      return updated;
    });
    save(state);
    return updated;
  }

  function setVacation(value) {
    var state = load();
    state.vacation = !!value;
    save(state);
    return state;
  }

  function addClosedDate(iso) {
    var state = load();
    if (iso && state.closedDates.indexOf(iso) === -1) {
      state.closedDates.push(iso);
      state.closedDates.sort();
      save(state);
    }
    return state;
  }

  function removeClosedDate(iso) {
    var state = load();
    state.closedDates = state.closedDates.filter(function (d) { return d !== iso; });
    save(state);
    return state;
  }

  window.AizaStore = {
    STORAGE_KEY: STORAGE_KEY,
    SERVICES: SERVICES,
    ADDON_PRICE: ADDON_PRICE,
    SLOTS: SLOTS,
    load: load,
    save: save,
    toISO: toISO,
    fromISO: fromISO,
    todayISO: todayISO,
    addDays: addDays,
    formatDate: formatDate,
    formatWeekday: formatWeekday,
    formatMoney: formatMoney,
    getService: getService,
    isWeekdayClosed: isWeekdayClosed,
    isDateClosed: isDateClosed,
    isPast: isPast,
    canBookDate: canBookDate,
    busyTimes: busyTimes,
    isSlotPast: isSlotPast,
    getAvailableSlots: getAvailableSlots,
    createBooking: createBooking,
    updateBooking: updateBooking,
    setVacation: setVacation,
    addClosedDate: addClosedDate,
    removeClosedDate: removeClosedDate
  };
})();

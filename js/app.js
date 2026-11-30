(function () {
  'use strict';

  const FILLINGS = Object.freeze({
    snickers: { name: 'Сникерс с домашней солёной карамелью', price: 2800 },
    milk: { name: 'Молочная девочка с клубникой', price: 2500 },
    velvet: { name: 'Красный бархат с малиновым конфи', price: 2800 },
    pistachio: { name: 'Фисташка-малина', price: 3200 },
    chocolate: { name: 'Три шоколада', price: 3000 },
    honey: { name: 'Медовик со сметанным кремом', price: 2500 }
  });
  const DECOR = Object.freeze({
    berries: { name: 'Свежие ягоды', price: 600 },
    inscription: { name: 'Надпись', price: 200 },
    spheres: { name: 'Шоколадные сферы', price: 400 },
    minimal: { name: 'Минимализм', price: 0 }
  });
  const CONTACT_PARTS = ['7', '926', '145', '33', '12'];
  const SOCIAL_PARTS = { primary: ['elen', '.', 'desserts'], secondary: ['elen', '_', 'cakebakery'] };
  const COOLDOWN = 8000;
  const money = value => new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0
  }).format(value);

  function todayInMoscow(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now);
    const part = type => parts.find(item => item.type === type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  }

  function validDate(value, minimum) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day && value >= minimum;
  }

  function calculateOrder(type, weight, fillingId, decorIds, cupcakeCount = 6) {
    const filling = Object.hasOwn(FILLINGS, fillingId) ? FILLINGS[fillingId] : null;
    if (!filling || !['cake', 'bento', 'cupcakes'].includes(type)) {
      throw new Error('Выберите формат десерта и начинку из списка.');
    }
    const count = type === 'cupcakes' ? Number(cupcakeCount) : null;
    if (type === 'cupcakes' && ![6, 9, 12].includes(count)) {
      throw new Error('Выберите набор из 6, 9 или 12 капкейков.');
    }
    const actualWeight = type === 'cake' ? Number(weight) : type === 'bento' ? 0.45 : null;
    if (type === 'cake' && (!Number.isFinite(actualWeight) || actualWeight < 1.5 ||
      actualWeight > 5 || !Number.isInteger(actualWeight * 2))) {
      throw new Error('Выберите вес от 1,5 до 5 кг с шагом 0,5 кг.');
    }
    const decor = [...new Set(decorIds)].filter(id => Object.hasOwn(DECOR, id) && id !== 'minimal');
    if (!decor.length) decor.push('minimal');
    const unitPrice = type === 'cupcakes' ? 350 + Math.round((filling.price - 2500) * 0.08) : null;
    const base = type === 'bento' ? 1500 + Math.round((filling.price - 2500) * 0.45) :
      type === 'cupcakes' ? count * unitPrice : Math.round(actualWeight * filling.price);
    const decoration = decor.reduce((sum, id) => sum + DECOR[id].price, 0);
    return {
      type, weight: actualWeight, count, unitPrice, filling, decor, base, decoration,
      total: base + decoration,
      format: type === 'bento' ? 'Бенто-торт · 450 г' : type === 'cupcakes' ?
        `Капкейки · ${count} шт.` : `Классический торт · ${String(actualWeight).replace('.', ',')} кг`,
      portions: type === 'bento' ? '1–2 порции' : type === 'cupcakes' ? `${count} порций` :
        `${Math.round(actualWeight * 5)}–${Math.round(actualWeight * 7)} порций`
    };
  }

  function orderMessage(order, date, note = '') {
    const lines = [
      'Elen Desserts, здравствуйте! Хочу заказать десерт 🎂', '',
      `Формат: ${order.format}`,
      `Начинка: ${order.filling.name}`,
      `Декор: ${order.decor.map(id => DECOR[id].name).join(', ')}`,
      `Дата мероприятия: ${date.split('-').reverse().join('.')}`
    ];
    const comment = String(note).trim().slice(0, 300);
    if (comment) lines.push(`Пожелания: ${comment}`);
    lines.push('', `Основа: ${money(order.base)}`, `Декор: ${money(order.decoration)}`,
      `Предварительная стоимость: ${money(order.total)}`, '',
      'Подскажите, пожалуйста, свободна ли дата? Итоговую стоимость, дизайн, самовывоз или доставку по Москве согласуем с вами.');
    return lines.join('\n');
  }

  function messengerURL(channel, message, pageURL) {
    let url;
    if (channel === 'whatsapp') {
      url = new URL(`https://wa.me/${CONTACT_PARTS.join('')}`);
    } else if (channel === 'telegram') {
      url = new URL('https://t.me/share/url');
      // Не передаём параметры URL, якоря или локальные пути посетителя в мессенджер.
      const page = new URL(pageURL);
      const publicURL = ['https:', 'http:'].includes(page.protocol) ?
        `${page.origin}${page.pathname}` : `https://www.instagram.com/${SOCIAL_PARTS.primary.join('')}/`;
      url.searchParams.set('url', publicURL);
    } else throw new Error('Выберите Telegram или WhatsApp.');
    url.searchParams.set('text', message);
    return url.href;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FILLINGS, DECOR, todayInMoscow, validDate, calculateOrder, orderMessage, messengerURL };
  }
  if (typeof document === 'undefined') return;

  function init() {
    const form = document.getElementById('cake-form');
    const status = document.getElementById('form-status');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const say = message => { if (status) status.textContent = message; };
    let lastSend = -Infinity;

    function sendMessage(channel, message) {
      if (document.getElementById('website')?.value.trim()) {
        say('Не удалось подготовить сообщение. Обновите страницу и попробуйте снова.');
        return;
      }
      const elapsed = Date.now() - lastSend;
      if (elapsed < COOLDOWN) {
        say(`Повторная отправка доступна через ${Math.ceil((COOLDOWN - elapsed) / 1000)} сек.`);
        return;
      }
      try {
        const url = messengerURL(channel, message, window.location.href);
        lastSend = Date.now();
        window.open(url, '_blank', 'noopener,noreferrer');
        say(channel === 'telegram' ?
          'В Telegram выберите получателя и отправьте подготовленный расчёт. Сообщение ещё не отправлено.' :
          'Открываем мессенджер с вашим расчётом. Отправьте сообщение в приложении, чтобы обсудить заказ.');
      } catch (error) { say(error.message); }
    }

    document.querySelectorAll('[data-contact]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        const channel = button.dataset.contact;
        if (channel === 'call') {
          document.querySelectorAll('[data-phone-label]').forEach(label => {
            label.textContent = `+${CONTACT_PARTS[0]} ${CONTACT_PARTS[1]} ${CONTACT_PARTS[2]}-${CONTACT_PARTS[3]}-${CONTACT_PARTS[4]}`;
          });
          window.location.href = `tel:+${CONTACT_PARTS.join('')}`;
        } else {
          sendMessage(channel, 'Elen Desserts, здравствуйте! Хочу обсудить заказ десерта. Подскажите, пожалуйста, какие даты свободны?');
        }
      });
    });
    document.querySelectorAll('[data-social]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        const parts = SOCIAL_PARTS[button.dataset.social];
        if (parts) window.open(`https://www.instagram.com/${parts.join('')}/`, '_blank', 'noopener,noreferrer');
      });
    });

    if (form) {
      const dessert = document.getElementById('dessert');
      const weight = document.getElementById('weight');
      const count = document.getElementById('cupcake-count');
      const filling = document.getElementById('filling');
      const date = document.getElementById('event-date');
      const note = document.getElementById('order-note');
      const decorations = [...form.querySelectorAll('input[name="decor"]')];
      const updateDate = () => {
        date.min = todayInMoscow();
        date.setCustomValidity(date.value && !validDate(date.value, date.min) ?
          'Выберите сегодняшнюю или будущую дату по московскому времени.' : '');
      };
      const readOrder = () => calculateOrder(dessert.value, weight.value, filling.value,
        decorations.filter(input => input.checked).map(input => input.value), count.value);
      const setText = (selector, value) => {
        document.querySelectorAll(selector).forEach(element => { element.textContent = value; });
      };
      const render = () => {
        const isCake = dessert.value === 'cake';
        const isCupcakes = dessert.value === 'cupcakes';
        weight.disabled = !isCake;
        count.disabled = !isCupcakes;
        document.querySelectorAll('[data-weight-control]').forEach(element => { element.hidden = !isCake; });
        document.querySelectorAll('[data-count-control]').forEach(element => { element.hidden = !isCupcakes; });
        const rangeProgress = (Number(weight.value) - Number(weight.min)) / (Number(weight.max) - Number(weight.min));
        weight.style.setProperty('--range-progress', `${Math.max(0, Math.min(1, rangeProgress)) * 100}%`);
        try {
          const order = readOrder();
          setText('#weight-value', isCake ? `${String(order.weight).replace('.', ',')} кг` : '450 г');
          setText('#total-price', money(order.total));
          setText('[data-base-price]', money(order.base));
          setText('[data-decor-price]', order.decoration ? money(order.decoration) : 'Включён');
          setText('[data-portions]', order.portions);
          setText('[data-order-format]', order.format);
        } catch (error) { say(error.message); }
      };
      decorations.forEach(input => input.addEventListener('change', () => {
        const minimal = decorations.find(item => item.value === 'minimal');
        if (input.checked && input.value === 'minimal') {
          decorations.forEach(item => { if (item !== input) item.checked = false; });
        } else if (input.checked && minimal) minimal.checked = false;
        if (minimal && !decorations.some(item => item.checked)) minimal.checked = true;
        render();
      }));
      form.addEventListener('input', render);
      form.addEventListener('change', render);
      date.addEventListener('focus', updateDate);
      date.addEventListener('input', updateDate);
      window.addEventListener('focus', updateDate);
      form.addEventListener('submit', event => {
        event.preventDefault();
        updateDate();
        if (!form.reportValidity()) return;
        if (!validDate(date.value, date.min)) {
          say('Выберите сегодняшнюю или будущую дату.');
          date.focus();
          return;
        }
        const channel = event.submitter?.dataset.channel || 'whatsapp';
        try { sendMessage(channel, orderMessage(readOrder(), date.value, note.value)); }
        catch (error) { say(error.message); }
      });
      updateDate();
      render();
      document.querySelectorAll('.flavor-select[data-flavor]').forEach(link => {
        link.addEventListener('click', () => {
          if (!Object.hasOwn(FILLINGS, link.dataset.flavor)) return;
          filling.value = link.dataset.flavor;
          render();
        });
      });
    }

    document.querySelectorAll('img[data-fallback]').forEach(image => {
      let failed = false;
      const showPlaceholder = () => {
        if (failed) return;
        failed = true;
        image.closest('.cake-photo')?.classList.add('is-placeholder');
        image.src = image.dataset.fallback;
      };
      image.addEventListener('error', showPlaceholder, { once: true });
      if (image.complete && !image.naturalWidth) showPlaceholder();
    });

    const schema = document.getElementById('business-schema');
    if (schema) {
      try {
        const data = JSON.parse(schema.textContent);
        data.telephone = `+${CONTACT_PARTS.join('')}`;
        schema.textContent = JSON.stringify(data);
      } catch (error) { console.warn('Проверьте JSON-LD кондитерской:', error.message); }
    }

    const reveal = [...document.querySelectorAll('.reveal')];
    let observer;
    if ('IntersectionObserver' in window && !motion.matches) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('reveal-visible');
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.08 });
      reveal.forEach(element => observer.observe(element));
      document.documentElement.classList.add('js-ready');
    }
    const showReveals = () => {
      if (!motion.matches) return;
      observer?.disconnect();
      reveal.forEach(element => element.classList.add('reveal-visible'));
    };
    motion.addEventListener('change', showReveals);

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    document.querySelectorAll('.tilt-card').forEach(card => {
      let frame = 0;
      let x = 0;
      let y = 0;
      const reset = () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      };
      card.addEventListener('pointermove', event => {
        if (motion.matches || !finePointer.matches || event.pointerType === 'touch') return;
        const bounds = card.getBoundingClientRect();
        x = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5));
        y = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5));
        if (!frame) frame = window.requestAnimationFrame(() => {
          card.style.setProperty('--rx', `${-y * 8}deg`);
          card.style.setProperty('--ry', `${x * 8}deg`);
          frame = 0;
        });
      });
      card.addEventListener('pointerleave', reset);
      card.addEventListener('pointercancel', reset);
      motion.addEventListener('change', reset);
      finePointer.addEventListener('change', reset);
    });

    const marquee = document.querySelector('.marquee');
    const reviewsToggle = document.getElementById('reviews-toggle');
    if (marquee) {
      marquee.querySelectorAll('.marquee-track').forEach(track => {
        [...track.children].forEach(card => {
          const duplicate = card.cloneNode(true);
          duplicate.setAttribute('aria-hidden', 'true');
          duplicate.inert = true;
          track.append(duplicate);
        });
      });
      marquee.classList.add('is-ready');
      let paused = false;
      const setPaused = value => {
        paused = value;
        marquee.classList.toggle('is-paused', paused);
        if (reviewsToggle) {
          reviewsToggle.setAttribute('aria-pressed', String(paused));
          reviewsToggle.textContent = paused ? 'Продолжить ленту' : 'Остановить ленту';
        }
      };
      reviewsToggle?.addEventListener('click', () => setPaused(!paused));
      marquee.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') setPaused(true);
      });
    }
    const updateVisibility = () => document.documentElement.classList.toggle('page-hidden', document.hidden);
    document.addEventListener('visibilitychange', updateVisibility);
    updateVisibility();

    const contactToggle = document.getElementById('contact-toggle');
    const contactMenu = document.getElementById('contact-menu');
    if (contactToggle && contactMenu) {
      const setOpen = open => {
        contactMenu.hidden = !open;
        contactToggle.setAttribute('aria-expanded', String(open));
      };
      contactToggle.addEventListener('click', () => setOpen(contactMenu.hidden));
      document.addEventListener('click', event => {
        if (!contactMenu.contains(event.target) && !contactToggle.contains(event.target)) setOpen(false);
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !contactMenu.hidden) {
          setOpen(false);
          contactToggle.focus();
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}());

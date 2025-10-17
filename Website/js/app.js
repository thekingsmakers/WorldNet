(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const storage = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
  };

  function initYear() {
    const y = new Date().getFullYear();
    const el = $('#year');
    if (el) el.textContent = y;
  }

  function initIcons() {
    if (window.lucide && lucide.createIcons) lucide.createIcons();
  }

  function initTheme() {
    const saved = storage.get('theme', null);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved ? saved === 'dark' : prefersDark;
    document.documentElement.classList.toggle('dark', isDark);
    const btn = $('#themeToggle');
    if (btn) btn.addEventListener('click', () => {
      const nowDark = !document.documentElement.classList.contains('dark');
      document.documentElement.classList.toggle('dark', nowDark);
      storage.set('theme', nowDark ? 'dark' : 'light');
      initIcons();
    });
  }

  function initMobileMenu() {
    const btn = $('#mobileMenuBtn');
    const menu = $('#mobileMenu');
    if (!btn || !menu) return;
    btn.addEventListener('click', () => {
      menu.classList.toggle('hidden');
    });
    $$('#mobileMenu a').forEach((a) => a.addEventListener('click', () => menu.classList.add('hidden')));
  }

  function initReveal() {
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add('show');
    }, { threshold: 0.1 });
    $$('.reveal').forEach((el) => obs.observe(el));
  }

  function randInt(maxExclusive) {
    const u32 = new Uint32Array(1);
    window.crypto.getRandomValues(u32);
    return u32[0] % maxExclusive;
  }

  function pickChar(str) { return str[randInt(str.length)]; }

  function passwordStrength(pw) {
    if (!pw) return { score: 0, label: 'empty', hints: '' };
    const L = pw.length;
    let variety = 0;
    if (/[a-z]/.test(pw)) variety++;
    if (/[A-Z]/.test(pw)) variety++;
    if (/[0-9]/.test(pw)) variety++;
    if (/[^A-Za-z0-9]/.test(pw)) variety++;
    const entropy = L * Math.log2(Math.max(1, (variety === 1 ? 26 : variety === 2 ? 52 : variety === 3 ? 62 : 94)));
    let label = 'weak';
    if (entropy > 60 && L >= 12) label = 'strong';
    else if (entropy > 40 && L >= 10) label = 'medium';
    const hints = label === 'strong' ? '' : 'Use longer length and more character types for stronger passwords.';
    return { score: entropy, label, hints };
  }

  function initPasswordGenerator() {
    const lenSlider = $('#pwLength');
    const lenVal = $('#pwLenVal');
    const upper = $('#pwUpper');
    const lower = $('#pwLower');
    const nums = $('#pwNums');
    const syms = $('#pwSyms');
    const genBtn = $('#genPassword');
    const copyBtn = $('#copyPassword');
    const out = $('#pwOutput');
    const reveal = $('#revealPassword');
    const strength = $('#pwStrength');
    const hints = $('#pwHints');

    if (!lenSlider) return;
    const updateLen = () => lenVal.textContent = lenSlider.value;
    lenSlider.addEventListener('input', updateLen);
    updateLen();

    function buildCharset() {
      let cs = '';
      if (upper.checked) cs += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      if (lower.checked) cs += 'abcdefghijklmnopqrstuvwxyz';
      if (nums.checked) cs += '0123456789';
      if (syms.checked) cs += "!@#$%^&*()-_=+[]{};:'\",.<>/?`~|\\";
      return cs;
    }

    function generate() {
      const cs = buildCharset();
      const L = parseInt(lenSlider.value, 10) || 16;
      if (!cs) {
        out.value = '';
        strength.textContent = 'Select options';
        hints.textContent = '';
        return;
      }
      let pw = '';
      for (let i = 0; i < L; i++) pw += pickChar(cs);
      out.value = pw;
      const st = passwordStrength(pw);
      strength.textContent = st.label;
      strength.className = 'text-xs px-2 py-1 rounded-full ' + (st.label === 'strong' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : st.label === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300');
      hints.textContent = st.hints;
    }

    genBtn.addEventListener('click', generate);
    [upper, lower, nums, syms].forEach((cb) => cb.addEventListener('change', generate));

    copyBtn.addEventListener('click', async () => {
      if (!out.value) return;
      try { await navigator.clipboard.writeText(out.value); copyBtn.classList.add('ring-2','ring-emerald-400'); setTimeout(()=>copyBtn.classList.remove('ring-2','ring-emerald-400'), 600);} catch {}
    });

    let revealed = false;
    reveal.addEventListener('click', () => {
      revealed = !revealed;
      out.type = revealed ? 'text' : 'text';
      // Keep as text but this toggles icon feedback
      reveal.classList.toggle('bg-slate-100');
    });

    generate();
  }

  function initQR() {
    const typeSel = $('#qrType');
    const txt = $('#qrText');
    const color = $('#qrColor');
    const bg = $('#qrBgColor');
    const size = $('#qrSize');
    const logo = $('#qrLogo');
    const make = $('#makeQR');
    const dl = $('#downloadQR');
    const mount = $('#qrCanvas');
    const formArea = $('#qrFormArea');
    const cTitle = $('#cTitle');
    const cSubtitle = $('#cSubtitle');
    const cAccent = $('#cAccent');
    const cLogo = $('#cLogo');
    const cFieldLabel = $('#cFieldLabel');
    const cFieldValue = $('#cFieldValue');
    const addCField = $('#addCField');
    const cFields = $('#cFields');

    if (!typeSel || !mount) return;

    let qr = null;
    let customFields = [];

    function escMecard(s) {
      if (!s) return '';
      return String(s).replace(/[\\;:,]/g, (m) => `\\${m}`);
    }

    function wifiString() {
      const ssid = $('#wifiSsid').value || '';
      const enc = $('#wifiEnc').value || 'WPA';
      const pass = $('#wifiPass').value || '';
      const hidden = $('#wifiHidden').checked ? 'true' : 'false';
      return `WIFI:T:${escMecard(enc)};S:${escMecard(ssid)};P:${escMecard(pass)};H:${hidden};;`;
    }

    function mailtoString() {
      const to = ($('#emailAddr')?.value || '').trim();
      const subject = $('#emailSubject')?.value || '';
      const body = $('#emailBody')?.value || '';
      const params = [];
      if (subject) params.push('subject=' + encodeURIComponent(subject));
      if (body) params.push('body=' + encodeURIComponent(body));
      return `mailto:${encodeURIComponent(to)}${params.length ? '?' + params.join('&') : ''}`;
    }

    function telString() {
      const num = ($('#phoneNumber')?.value || '').trim();
      return `tel:${encodeURIComponent(num)}`;
    }

    function smsString() {
      const num = ($('#smsNumber')?.value || '').trim();
      const msg = $('#smsMessage')?.value || '';
      const params = msg ? `?body=${encodeURIComponent(msg)}` : '';
      return `sms:${encodeURIComponent(num)}${params}`;
    }

    function mecardString() {
      const name = escMecard($('#vName')?.value || '');
      const tel = escMecard($('#vPhone')?.value || '');
      const email = escMecard($('#vEmail')?.value || '');
      const addr = escMecard($('#vAddr')?.value || '');
      const org = escMecard($('#vOrg')?.value || '');
      const note = escMecard($('#vNote')?.value || '');
      let parts = ['MECARD:'];
      if (name) parts.push(`N:${name};`);
      if (tel) parts.push(`TEL:${tel};`);
      if (email) parts.push(`EMAIL:${email};`);
      if (addr) parts.push(`ADR:${addr};`);
      if (org) parts.push(`ORG:${org};`);
      if (note) parts.push(`NOTE:${note};`);
      parts.push(';');
      return parts.join('');
    }

    function geoString() {
      const lat = ($('#geoLat')?.value || '').trim();
      const lng = ($('#geoLng')?.value || '').trim();
      return `geo:${lat},${lng}`;
    }

    function toICS(dtVal) {
      if (!dtVal) return '';
      const d = new Date(dtVal);
      const pad = (n) => String(n).padStart(2, '0');
      const yyyy = d.getFullYear();
      const mm = pad(d.getMonth() + 1);
      const dd = pad(d.getDate());
      const HH = pad(d.getHours());
      const MM = pad(d.getMinutes());
      const SS = pad(d.getSeconds());
      return `${yyyy}${mm}${dd}T${HH}${MM}${SS}`;
    }

    function eventString() {
      const sum = ($('#evtSummary')?.value || '').trim();
      const loc = ($('#evtLocation')?.value || '').trim();
      const start = toICS($('#evtStart')?.value || '');
      const end = toICS($('#evtEnd')?.value || '');
      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        sum ? `SUMMARY:${sum}` : '',
        loc ? `LOCATION:${loc}` : '',
        start ? `DTSTART:${start}` : '',
        end ? `DTEND:${end}` : '',
        'END:VEVENT',
        'END:VCALENDAR'
      ].filter(Boolean);
      return lines.join('\n');
    }

    function payloadByType() {
      const t = typeSel.value;
      switch (t) {
        case 'text':
          return (txt?.value || '').trim() || 'https://thekingsmakers.org';
        case 'email':
          return mailtoString();
        case 'phone':
          return telString();
        case 'sms':
          return smsString();
        case 'wifi':
          return wifiString();
        case 'vcard':
          return mecardString();
        case 'geo':
          return geoString();
        case 'event':
          return eventString();
        case 'custom': {
          const data = {
            title: cTitle?.value || '',
            subtitle: cSubtitle?.value || '',
            accent: cAccent?.value || '#0ea5e9',
            logo: cLogo?.value || '',
            fields: customFields,
          };
          const json = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(data)))));
          const viewer = new URL('viewer.html', location.href).toString();
          return `${viewer}?data=${json}`;
        }
        default:
          return 'https://thekingsmakers.org';
      }
    }

    function build() {
      const s = parseInt(size.value, 10) || 280;
      const opts = {
        width: s,
        height: s,
        type: 'svg',
        data: payloadByType(),
        image: logo.value || undefined,
        dotsOptions: { color: color.value, type: 'rounded' },
        backgroundOptions: { color: bg.value },
        cornersSquareOptions: { type: 'extra-rounded' },
        cornersDotOptions: { type: 'dot' },
        imageOptions: { hideBackgroundDots: true, imageSize: 0.25, margin: 4 },
      };
      if (!qr) {
        qr = new QRCodeStyling(opts);
        mount.innerHTML = '';
        qr.append(mount);
      } else {
        qr.update(opts);
      }
    }

    function showForm(type) {
      $$('#qrFormArea .qr-form').forEach((f) => {
        if (f.getAttribute('data-qrtype') === type) f.classList.remove('hidden');
        else f.classList.add('hidden');
      });
    }

    typeSel.addEventListener('change', () => { showForm(typeSel.value); build(); });
    make.addEventListener('click', build);
    [color, bg, size, logo].forEach((el) => el.addEventListener('input', build));
    // Auto build on any form input changes
    formArea?.querySelectorAll('input,select,textarea').forEach((el) => {
      el.addEventListener('input', build);
      el.addEventListener('change', build);
    });

    function renderCustomFields() {
      if (!cFields) return;
      cFields.innerHTML = '';
      customFields.forEach((f, idx) => {
        const li = document.createElement('li');
        li.className = 'p-2 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2';
        const left = document.createElement('div');
        left.className = 'text-sm truncate';
        left.textContent = `${f.label}: ${f.value}`;
        const btn = document.createElement('button');
        btn.className = 'text-xs px-2 py-1 rounded bg-rose-500 text-white hover:bg-rose-600';
        btn.textContent = 'Remove';
        btn.addEventListener('click', () => {
          customFields.splice(idx, 1);
          renderCustomFields();
          build();
        });
        li.appendChild(left);
        li.appendChild(btn);
        cFields.appendChild(li);
      });
    }

    if (addCField) {
      addCField.addEventListener('click', (e) => {
        e.preventDefault();
        const label = (cFieldLabel?.value || '').trim();
        const value = (cFieldValue?.value || '').trim();
        if (!label || !value) return;
        customFields.push({ label, value });
        cFieldLabel.value = '';
        cFieldValue.value = '';
        renderCustomFields();
        build();
      });
    }

    dl.addEventListener('click', () => {
      if (!qr) return;
      qr.download({ name: 'qr-kingsmaker', extension: 'png' });
    });

    showForm(typeSel.value);
    build();
  }

  function initShortener() {
    const input = $('#longUrl');
    const btn = $('#shortenBtn');
    const err = $('#shortErr');
    const res = $('#shortResult');
    const shortInput = $('#shortUrl');
    const copyBtn = $('#copyShort');
    const countBadge = $('#shortCount');
    const historyUl = $('#history');

    const history = storage.get('short_history', []);

    function renderHistory() {
      historyUl.innerHTML = '';
      history.slice().reverse().forEach((item) => {
        const li = document.createElement('li');
        li.className = 'p-2 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2';
        li.innerHTML = `<span class="truncate max-w-[60%]" title="${item.long}">${item.long}</span><a class="text-brand hover:underline truncate" href="${item.short}" target="_blank" rel="noopener">${item.short}</a><span class="text-xs bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">${item.count || 1}x</span>`;
        historyUl.appendChild(li);
      });
    }

    function bumpCount(shortUrl) {
      let total = storage.get('short_counts', {});
      total[shortUrl] = (total[shortUrl] || 0) + 1;
      storage.set('short_counts', total);
      return total[shortUrl];
    }

    async function shorten() {
      let url = (input.value || '').trim();
      err.classList.add('hidden');
      if (!/^https?:\/\//i.test(url)) {
        // Prepend https:// if scheme missing
        if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(url)) {
          url = 'https://' + url;
        } else {
          err.textContent = 'Enter a valid URL (e.g., https://example.com)';
          err.classList.remove('hidden');
          return;
        }
      }
      btn.disabled = true; btn.classList.add('opacity-60');
      try {
        const shortUrl = await shortenViaProviders(url);
        shortInput.value = shortUrl;
        res.classList.remove('hidden');
        const c = bumpCount(shortUrl);
        countBadge.textContent = `${c} times`;
        history.push({ long: url, short: shortUrl, count: c });
        storage.set('short_history', history.slice(-20));
        renderHistory();
      } catch (e) {
        err.textContent = e.message || 'Could not shorten URL. Try again later.';
        err.classList.remove('hidden');
      } finally {
        btn.disabled = false; btn.classList.remove('opacity-60');
      }
    }

    async function shortenViaProviders(url) {
      // Try shrtco.de first
      try {
        const r = await fetch(`https://api.shrtco.de/v2/shorten?url=${encodeURIComponent(url)}`);
        const data = await r.json();
        if (data && data.ok && data.result && data.result.full_short_link) {
          return data.result.full_short_link;
        }
        throw new Error(data?.error || 'shrtco.de unavailable');
      } catch (e1) {
        // Fallback to is.gd
        try {
          const r2 = await fetch(`https://is.gd/create.php?format=json&url=${encodeURIComponent(url)}`);
          const data2 = await r2.json();
          if (data2 && data2.shorturl) return data2.shorturl;
          throw new Error(data2?.errormessage || 'is.gd failed');
        } catch (e2) {
          // Surface combined error
          throw new Error('Shortening failed (shrtco.de and is.gd).');
        }
      }
    }

    btn.addEventListener('click', shorten);

    copyBtn.addEventListener('click', async () => {
      if (!shortInput.value) return;
      try { await navigator.clipboard.writeText(shortInput.value); copyBtn.classList.add('ring-2','ring-emerald-400'); setTimeout(()=>copyBtn.classList.remove('ring-2','ring-emerald-400'), 600);} catch {}
    });

    renderHistory();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initYear();
    initTheme();
    initMobileMenu();
    initReveal();
    initIcons();
    initPasswordGenerator();
    initQR();
    initShortener();
    initIcons();
  });
})();

// Componentes de interface: ícones, logo, modal, toast, formulários, PIN do dono, padrão de desbloqueio, fotos, gráficos
window.UI = (function () {
  const ICONS = {
    nail: '<path d="M9 3h6v5H9z"/><path d="M8 8h8l1 3v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8z"/><path d="M10 14h4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>', chevronRight: '<path d="m9 18 6-6-6-6"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    x2: '<path d="M18 6 6 18M6 6l12 12"/>',
    painel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3h2.6l2.4 12.2a1.5 1.5 0 0 0 1.5 1.3h8.7a1.5 1.5 0 0 0 1.5-1.2L21 7H6"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M16 15h2"/><path d="M6 6V5a2 2 0 0 1 2-2h8"/>',
    package: '<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/><path d="m7.5 5.5 9 5"/>',
    truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6 6 0 0 1 3.5 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h3a1 1 0 0 1 1 1v11"/><path d="M2 21h20"/><path d="M8 7h4M8 11h4M8 15h4"/>',
    banknote: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v.01M18 14.5v.01"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="5" rx=".5"/><rect x="12" y="8" width="3" height="9" rx=".5"/><rect x="17" y="5" width="3" height="12" rx=".5"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19c3-4 6-7 10-9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    message: '<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    trendUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    trendDown: '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
    download: '<path d="M12 4v12M6 11l6 6 6-6M4 20h16"/>',
    upload: '<path d="M12 20V8M6 13l6-6 6 6M4 4h16"/>',
    barcode: '<path d="M4 5v14M7 5v14M11 5v14M14 5v14M18 5v14M20 5v14"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L21 15"/><path d="M21 20v-5h-5"/>',
    cash: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/>',
    pix: '<path d="m12 3 9 9-9 9-9-9z"/><path d="m8.5 12 3.5-3.5 3.5 3.5-3.5 3.5z"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h13"/><path d="m17 20 4-4-4-4"/><path d="M21 16H8"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    box: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18M9 15h6M7 7V4h10v3"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    userX: '<circle cx="10" cy="8" r="4"/><path d="M2.5 21a7.5 7.5 0 0 1 12.5-5.6"/><path d="m17 15 4 4M21 15l-4 4"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13"/><path d="M12 8C10 4 6.5 4 6.5 6S9 8 12 8c3 0 5.5 0 5.5-2S14 4 12 8z"/>',
    store: '<path d="M3 9 5 4h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v9h14v-9M10 21v-5h4v5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    bread: '<path d="M5 11a7 4.5 0 0 1 14 0v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5z"/><path d="M9 10.5l1.5 3M12.5 9.5l1.5 3"/>',
    wheat: '<path d="M12 21V8"/><path d="M12 8c-2-1.5-2.5-4-1-6 2 1.5 2.5 4 1 6z"/><path d="M12 12c-3 0-5-2-5.5-5 3 0 5 2 5.5 5zM12 12c3 0 5-2 5.5-5-3 0-5 2-5.5 5zM12 17c-3 0-5-2-5.5-5 3 0 5 2 5.5 5zM12 17c3 0 5-2 5.5-5-3 0-5 2-5.5 5z"/>',
    oven: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6" y="10" width="12" height="7" rx="1"/><path d="M7 7h.01M10 7h.01M15 7h2"/>',
    scale: '<path d="M12 3v3M5 21h14l-2-10H7z"/><circle cx="12" cy="8" r="2"/><path d="M10 15h4"/>',
    cake: '<path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0M12 11V7M12 4.5v.01"/>',
    coffee: '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    phone2: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a1.8 1.8 0 0 0 2.6 2.6l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    kanban: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    grid9: '<circle cx="6" cy="6" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="18" cy="6" r="1.6"/><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>'
  };
  function icon(name, size = 18, cls = '') {
    return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }
  // Logo da Datacel em texto, com um ícone simples de celular
  function logoDatacel(size = 34, comTexto = false) {
    const ic = `<span class="dc-ico" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" width="${Math.round(size * .62)}" height="${Math.round(size * .62)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.3h3"/><path d="M9.5 6.5h5" opacity=".55"/></svg></span>`;
    return comTexto ? `<span class="dc-logo">${ic}<span class="dc-word">data<b>cel</b></span></span>` : ic;
  }
  function avatar(nome, cls = '') { return `<span class="avatar ${cls}">${F.iniciais(nome) || F.esc(String(nome || '?')[0])}</span>`; }
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const e = F.esc;

  // ------------------------------------------------------------ toast
  function toast(msg, tipo = 'ok', ms) {
    const box = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + tipo;
    t.setAttribute('role', tipo === 'err' ? 'alert' : 'status');
    t.innerHTML = icon(tipo === 'err' ? 'alert' : tipo === 'info' ? 'info' : 'check', 18) + `<div>${e(msg)}</div>`;
    box.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, ms || (tipo === 'err' ? 6000 : 3000));
  }
  // Executa uma operação de negócio; erro vira toast com a mensagem em português
  function run(fn, ok) {
    try {
      const r = fn();
      if (ok) toast(ok);
      return r === undefined ? true : r;
    } catch (err) {
      if (err instanceof DB.ErroNegocio) toast(err.message, 'err');
      else { console.error(err); toast('Erro inesperado: ' + err.message, 'err'); }
      return null;
    }
  }

  // ------------------------------------------------------------ modal
  const pilha = [];
  function modal({ title, sub, body, footer, size, onClose, cls }) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="modal ${size || ''} ${cls || ''}" role="dialog" aria-modal="true" aria-label="${e(title || '')}">
      ${title ? `<div class="modal-h"><div style="flex:1;min-width:0"><h3>${e(title)}</h3>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
        <button class="icon-btn" data-close aria-label="Fechar" style="box-shadow:none;border:0;width:32px;height:32px">${icon('x', 18)}</button></div>` : ''}
      <div class="modal-b">${body || ''}</div>
      ${footer ? `<div class="modal-f">${footer}</div>` : ''}
    </div>`;
    const m = { el: ov.firstElementChild, ov, closed: false };
    m.close = (v) => {
      if (m.closed) return; m.closed = true;
      ov.remove(); pilha.splice(pilha.indexOf(m), 1);
      if (onClose) onClose(v);
    };
    ov.addEventListener('mousedown', ev => { if (ev.target === ov) m.close(); });
    $$('[data-close]', ov).forEach(b => b.addEventListener('click', () => m.close()));
    $('#modals').appendChild(ov);
    pilha.push(m);
    setTimeout(() => { const f = $('[autofocus]', ov) || $('input:not([type=checkbox]):not([readonly]), select, textarea', ov); if (f) { f.focus(); if (f.select && f.type !== 'date') f.select(); } }, 30);
    return m;
  }
  function topModal() { return pilha[pilha.length - 1]; }
  function fecharTodos() { pilha.slice().forEach(m => m.close()); }
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && pilha.length) { ev.preventDefault(); ev.stopPropagation(); topModal().close(); }
    // Ctrl+Enter salva o formulário do modal do topo
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && pilha.length) {
      const b = $('[data-submit]', topModal().el) || $('.modal-f .btn.primary:not(:disabled)', topModal().el);
      if (b) { ev.preventDefault(); ev.stopPropagation(); b.click(); }
    }
  }, true);

  function confirmar(msg, { title = 'Confirmar', ok = 'Confirmar', danger = false } = {}) {
    return new Promise(res => {
      const m = modal({ title, body: `<p style="margin:0">${msg}</p>`,
        footer: `<button class="btn" data-close>Voltar</button><button class="btn ${danger ? 'danger solid' : 'primary'}" data-ok>${e(ok)}</button>`,
        onClose: v => res(!!v) });
      $('[data-ok]', m.el).addEventListener('click', () => m.close(true));
      setTimeout(() => $('[data-ok]', m.el).focus(), 40);
    });
  }

  // Formulário rápido: fields = [{name,label,type,value,options,hint,span,step,placeholder}]
  function campo(f) {
    const id = 'f_' + f.name;
    const v = f.value == null ? '' : f.value;
    let inp;
    if (f.type === 'select') {
      inp = `<select class="select" id="${id}" name="${f.name}">${(f.options || []).map(o => {
        const [val, lab] = Array.isArray(o) ? o : [o, o];
        return `<option value="${e(val)}" ${String(val) === String(v) ? 'selected' : ''}>${e(lab)}</option>`;
      }).join('')}</select>`;
    } else if (f.type === 'checkbox') {
      return `<div class="field ${f.span ? 'span2' : ''}"><label class="check" style="margin-top:${f.label2 ? 0 : 22}px"><input type="checkbox" id="${id}" name="${f.name}" ${v ? 'checked' : ''}> ${e(f.label)}</label>${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
    } else if (f.type === 'textarea') {
      inp = `<textarea class="input" rows="${f.rows || 3}" id="${id}" name="${f.name}" placeholder="${e(f.placeholder || '')}">${e(v)}</textarea>`;
    } else if (f.type === 'money' || f.type === 'number') {
      const txt = v === '' ? '' : (typeof v === 'number' ? F.num(v, f.type === 'money' ? 2 : (f.decimals || 0)) : v);
      inp = `<input class="input num" inputmode="decimal" id="${id}" name="${f.name}" value="${e(txt)}" placeholder="${e(f.placeholder || (f.type === 'money' ? '0,00' : '0'))}" ${f.autofocus ? 'autofocus' : ''}>`;
    } else {
      inp = `<input class="input" type="${f.type || 'text'}" id="${id}" name="${f.name}" value="${e(v)}" placeholder="${e(f.placeholder || '')}" ${f.autofocus ? 'autofocus' : ''} ${f.readonly ? 'readonly' : ''} ${f.list ? `list="${f.list}"` : ''}>`;
    }
    return `<div class="field ${f.span ? 'span2' : ''}"><label for="${id}">${e(f.label)}</label>${inp}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
  }
  function lerCampos(root, fields) {
    const d = {};
    fields.forEach(f => {
      const el = root.querySelector(`[name="${f.name}"]`);
      if (!el) return;
      if (f.type === 'checkbox') d[f.name] = el.checked;
      else if (f.type === 'money' || f.type === 'number') d[f.name] = el.value.trim() === '' ? (f.type === 'money' ? NaN : 0) : F.parseNum(el.value);
      else d[f.name] = el.value;
    });
    return d;
  }
  // Abre um formulário; onSubmit(dados) retorna true/objeto para fechar, null para manter aberto (erro)
  function form({ title, sub, fields, submit = 'Salvar', size, onSubmit, intro, danger, cols }) {
    const m = modal({
      title, sub, size,
      body: `${intro || ''}<form class="form-grid ${cols === 3 ? 'g3' : ''}" novalidate>${fields.map(campo).join('')}<button type="submit" hidden></button></form>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn ${danger ? 'danger solid' : 'primary'}" data-submit>${e(submit)}</button>`
    });
    const f = $('form', m.el);
    if (cols === 1) f.style.gridTemplateColumns = '1fr';
    const go = ev => { if (ev) ev.preventDefault(); const r = onSubmit(lerCampos(f, fields), m); if (r) m.close(r); };
    f.addEventListener('submit', go);
    $('[data-submit]', m.el).addEventListener('click', go);
    return m;
  }

  // ------------------------------------------------------------ badges
  const SIT = {
    // OS
    analise: ['Aguardando análise', 'tone-warn'], orcamento: ['Orçamento enviado', 'tone-blue'], aprovado: ['Aprovado', 'tone-cyan'], aguardando_peca: ['Aguardando peça', 'tone-violet'],
    em_reparo: ['Em reparo', 'tone-cyan'], pronto: ['Pronto p/ retirada', 'tone-green'], entregue: ['Entregue', 'tone-gray'], recusado: ['Recusado', 'tone-red'],
    urgente: ['Urgente', 'tone-red'], garantia: ['Garantia', 'tone-violet'], interna: ['OS interna', 'tone-gray'],
    // aparelhos
    em_revisao: ['Em revisão', 'tone-warn'], a_venda: ['À venda', 'tone-green'], reservado: ['Reservado', 'tone-blue'], vendido: ['Vendido', 'tone-gray'], devolvido: ['Devolvido', 'tone-red'],
    // estoque
    ok: ['OK', 'tone-green'], baixo: ['Abaixo do mínimo', 'tone-warn'], zerado: ['Zerado', 'tone-red'],
    // contas / caixa / vendas / notas
    vencida: ['Vencida', 'tone-red'], vence_hoje: ['Vence hoje', 'tone-warn'], a_vencer: ['A vencer', 'tone-blue'], paga: ['Paga', 'tone-green'],
    cancelada: ['Cancelada', 'tone-red'], emitida: ['Emitida (simulação)', 'tone-green'], aberto_cx: ['Aberto', 'tone-green'], fechado: ['Fechado', 'tone-gray'],
    // RMA
    aberto: ['Aberto', 'tone-warn'], enviado: ['Enviado', 'tone-blue'], trocado: ['Trocado', 'tone-green'], reembolsado: ['Reembolsado', 'tone-cyan'], negado: ['Negado', 'tone-red'],
    // avaliações
    aceita: ['Aceita', 'tone-green'], recusada: ['Recusada', 'tone-red'], aberta: ['Aberta', 'tone-blue'], compra: ['Compra', 'tone-blue'], troca: ['Troca', 'tone-violet']
  };
  function badge(sit, txt) { const s = SIT[sit] || [sit, 'tone-blue']; return `<span class="badge ${s[1]}">${e(txt || s[0])}</span>`; }
  const FORMA_ICON = { dinheiro: 'cash', pix: 'pix', debito: 'card', credito: 'card', parcelado: 'card' };
  const FORMA_NOME = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito à vista', parcelado: 'Crédito parcelado' };

  // ------------------------------------------------------------ PIN do dono (desconto acima do limite, cancelamento)
  function pinDono(motivo) {
    return new Promise(res => {
      const m = modal({ title: 'Autorização do dono', sub: e(motivo || 'Esta ação precisa do PIN de um ADM.'), size: 'sm',
        body: `<div class="pin-box">${icon('lock', 26)}<input class="input pin-input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••" aria-label="PIN do dono"><div class="hint">Peça para o Jefferson digitar o PIN dele. <span class="muted">Demonstração: PIN 0000</span></div></div>`,
        footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" data-ok>Autorizar</button>`, onClose: v => res(v || null) });
      const inp = $('input', m.el);
      const ok = () => {
        if (DB.pinDono(inp.value)) { const u = DB.S.usuarios.find(x => x.perfil === 'adm' && String(x.pin) === inp.value); m.close(u.id); }
        else { toast('PIN do dono incorreto.', 'err'); inp.value = ''; inp.focus(); }
      };
      $('[data-ok]', m.el).onclick = ok;
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') ok(); });
      inp.addEventListener('input', () => { if (inp.value.length === 4) ok(); });
    });
  }

  // ------------------------------------------------------------ grade 3×3 para desenhar o padrão de desbloqueio
  // Assinatura com o dedo, caneta ou mouse. Guarda o traço como caminho SVG (leve e nítido na impressão).
  function assinatura(el, { onChange } = {}) {
    let d = '', desenhando = false, ultimo = null;
    el.classList.add('ass');
    el.innerHTML = `<svg viewBox="0 0 320 120" class="ass-svg" role="img" aria-label="Campo de assinatura"><line x1="20" y1="92" x2="300" y2="92" class="ass-linha"/><path class="ass-traco" d=""/></svg>
      <div class="pat-foot"><span>Assine com o dedo (ou o mouse) acima da linha</span><button type="button" class="btn sm ghost" data-limpar>Limpar</button></div>`;
    const svg = $('svg', el), path = $('.ass-traco', el);
    const ponto = ev => { const r = svg.getBoundingClientRect(), p = ev.touches ? ev.touches[0] : ev; return [Math.round((p.clientX - r.left) / r.width * 320), Math.round((p.clientY - r.top) / r.height * 120)]; };
    const ini = ev => { ev.preventDefault(); desenhando = true; ultimo = ponto(ev); d += `M${ultimo[0]} ${ultimo[1]}`; path.setAttribute('d', d); };
    const mover = ev => { if (!desenhando) return; ev.preventDefault(); const p = ponto(ev); if (Math.hypot(p[0] - ultimo[0], p[1] - ultimo[1]) < 2) return; ultimo = p; d += `L${p[0]} ${p[1]}`; path.setAttribute('d', d); };
    const fim = () => { if (!desenhando) return; desenhando = false; if (onChange) onChange(d.length > 40 ? d : ''); };
    svg.addEventListener('mousedown', ini); svg.addEventListener('touchstart', ini, { passive: false });
    window.addEventListener('mousemove', mover); svg.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', fim); svg.addEventListener('touchend', fim);
    $('[data-limpar]', el).onclick = () => { d = ''; path.setAttribute('d', ''); if (onChange) onChange(''); };
  }
  const assinaturaSVG = (d, w = 220) => d ? `<svg viewBox="0 0 320 120" width="${w}" height="${Math.round(w * 120 / 320)}" class="ass-img"><path d="${String(d).replace(/[^MLQTmlqt0-9 .\-]/g, '')}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '';

  function padrao(el, { value = '', onChange } = {}) {
    let seq = value ? value.split('-').map(Number) : [];
    let desenhando = false;
    el.classList.add('pat');
    const pos = n => [((n - 1) % 3) * 60 + 30, Math.floor((n - 1) / 3) * 60 + 30];
    const draw = (cursor) => {
      const pts = seq.map(pos);
      el.innerHTML = `<svg viewBox="0 0 180 180" class="pat-svg" role="img" aria-label="Padrão de desbloqueio">
        ${pts.length > 1 || (pts.length && cursor) ? `<polyline points="${pts.concat(cursor ? [cursor] : []).map(p => p.join(',')).join(' ')}" class="pat-line"/>` : ''}
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => { const [x, y] = pos(n), i = seq.indexOf(n); return `<g data-n="${n}"><circle cx="${x}" cy="${y}" r="24" class="pat-hit"/><circle cx="${x}" cy="${y}" r="${i >= 0 ? 10 : 7}" class="pat-dot ${i >= 0 ? 'on' : ''}"/>${i === 0 ? `<circle cx="${x}" cy="${y}" r="17" class="pat-ring"/>` : ''}</g>`; }).join('')}
      </svg>
      <div class="pat-foot"><span>${seq.length ? 'Sequência: ' + seq.join(' → ') : 'Arraste o dedo ou o mouse pelos pontos'}</span>${seq.length ? '<button type="button" class="btn sm ghost" data-limpar>Limpar</button>' : ''}</div>`;
      const lb = $('[data-limpar]', el); if (lb) lb.onclick = () => { seq = []; draw(); if (onChange) onChange(''); };
    };
    const ponto = ev => {
      const svg = $('svg', el); const r = svg.getBoundingClientRect();
      const p = ev.touches ? ev.touches[0] : ev;
      return [(p.clientX - r.left) / r.width * 180, (p.clientY - r.top) / r.height * 180];
    };
    const tocar = ([x, y]) => {
      for (let n = 1; n <= 9; n++) { const [cx, cy] = pos(n); if (Math.hypot(cx - x, cy - y) < 22 && !seq.includes(n)) { seq.push(n); return true; } }
      return false;
    };
    const ini = ev => { if (!ev.target.closest('svg')) return; ev.preventDefault(); desenhando = true; seq = []; tocar(ponto(ev)); draw(); };
    const mover = ev => { if (!desenhando) return; ev.preventDefault(); const p = ponto(ev); tocar(p); draw(p); };
    const fim = () => { if (!desenhando) return; desenhando = false; draw(); if (onChange) onChange(seq.join('-')); };
    el.addEventListener('mousedown', ini); el.addEventListener('touchstart', ini, { passive: false });
    window.addEventListener('mousemove', mover); el.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', fim); el.addEventListener('touchend', fim);
    draw();
    return { get valor() { return seq.join('-'); } };
  }

  // ------------------------------------------------------------ fotos (até 4, reduzidas e salvas em base64)
  function reduzirImagem(file, max = 640) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', .62));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function fotos(el, { max = 4, value = [], onChange, rotulo = 'Adicionar foto' } = {}) {
    let lista = value.slice();
    const draw = () => {
      el.innerHTML = `<div class="fotos">${lista.map((src, i) => `<div class="foto"><img src="${src}" alt="Foto ${i + 1}"><button type="button" data-rm="${i}" aria-label="Remover foto">${icon('x', 13)}</button></div>`).join('')}
        ${lista.length < max ? `<label class="foto add">${icon('camera', 20)}<span>${e(rotulo)}</span><input type="file" accept="image/*" capture="environment" hidden ${max - lista.length > 1 ? 'multiple' : ''}></label>` : ''}</div>`;
      $$('[data-rm]', el).forEach(b => b.onclick = () => { lista.splice(+b.dataset.rm, 1); draw(); if (onChange) onChange(lista); });
      const inp = $('input', el);
      if (inp) inp.onchange = async () => {
        for (const f of Array.from(inp.files).slice(0, max - lista.length)) { try { lista.push(await reduzirImagem(f)); } catch (err) { toast('Não foi possível ler a foto.', 'err'); } }
        draw(); if (onChange) onChange(lista);
      };
    };
    draw();
    return { get valor() { return lista; } };
  }

  // ------------------------------------------------------------ gráfico de barras em várias séries (empilhado ou agrupado)
  // data = [{ label, sub, valores: {serie: valor} }], series = [{ key, label, color }]
  function multiBar(el, data, series, { height = 240, stacked = true, fmt = F.moeda, fmtAxis = F.moedaCurta } = {}) {
    const draw = () => {
      const W = Math.max(280, el.clientWidth), Hh = height, padL = 54, padB = 26, padT = 10;
      const tot = d => series.reduce((s, x) => s + (d.valores[x.key] || 0), 0);
      const max = Math.max(1, ...data.map(d => stacked ? tot(d) : Math.max(...series.map(x => d.valores[x.key] || 0))));
      const step = niceStep(max / 4), nTicks = Math.ceil(max / step), nice = step * nTicks;
      const bw = (W - padL) / data.length;
      const y = v => padT + (Hh - padT - padB) * (1 - v / nice);
      let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Gráfico de barras">`;
      for (let i = 0; i <= nTicks; i++) { const v = step * i, yy = y(v); s += `<line class="grid-line" x1="${padL}" x2="${W}" y1="${yy}" y2="${yy}"/><text class="axis" x="${padL - 8}" y="${yy + 3.5}" text-anchor="end">${fmtAxis(v)}</text>`; }
      const estreito = W <= 480; // celular: rótulos mais espaçados, contados a partir do último dia
      const passo = Math.ceil(data.length / Math.max(1, Math.floor((W - padL) / (estreito ? 52 : 40))));
      data.forEach((d, i) => {
        const x0 = padL + i * bw;
        s += `<rect class="hit" data-i="${i}" x="${x0}" y="${padT}" width="${bw}" height="${Hh - padT - padB}" fill="transparent"/>`;
        if (stacked) {
          const w = Math.max(3, bw * .62), x = x0 + (bw - w) / 2; let acc = 0;
          series.forEach((sr, k) => {
            const v = d.valores[sr.key] || 0; if (v <= 0) return;
            const y1 = y(acc + v), y2 = y(acc); acc += v;
            const top = !series.slice(k + 1).some(z => (d.valores[z.key] || 0) > 0);
            s += `<rect class="mb" data-b="${i}" x="${x}" y="${y1}" width="${w}" height="${Math.max(1, y2 - y1 - (top ? 0 : 1))}" rx="${top ? Math.min(3, w / 2) : 0}" fill="${sr.color}"/>`;
          });
          if (!acc) s += `<rect x="${x}" y="${y(0) - 1.5}" width="${w}" height="1.5" class="mb-zero"/>`;
        } else {
          const gw = bw * .72, w = Math.max(2, gw / series.length - 2);
          series.forEach((sr, k) => {
            const v = d.valores[sr.key] || 0, yy = y(v);
            s += `<rect class="mb" data-b="${i}" x="${x0 + (bw - gw) / 2 + k * (w + 2)}" y="${yy}" width="${w}" height="${Math.max(v > 0 ? 2 : 1, y(0) - yy)}" rx="${Math.min(3, w / 2)}" fill="${sr.color}"/>`;
          });
        }
        if (estreito ? (data.length - 1 - i) % passo === 0 : (i % passo === 0 || i === data.length - 1)) s += `<text class="axis" x="${x0 + bw / 2}" y="${Hh - 8}" text-anchor="middle">${e(d.label)}</text>`;
      });
      s += '</svg><div class="chart-tip hide"></div>';
      el.classList.add('chart');
      el.innerHTML = s;
      const tip = $('.chart-tip', el);
      $$('.hit', el).forEach(r => {
        r.addEventListener('mouseenter', () => {
          const i = +r.dataset.i, d = data[i];
          $$('.mb', el).forEach(b => b.classList.toggle('dim', b.dataset.b != i));
          tip.innerHTML = `<b>${e(d.sub || d.label)}</b>` + series.map(sr => `<div class="tip-l"><i style="background:${sr.color}"></i>${e(sr.label)}<span>${fmt(d.valores[sr.key] || 0)}</span></div>`).join('') + (stacked ? `<div class="tip-l tot">Total<span>${fmt(tot(d))}</span></div>` : '');
          tip.classList.remove('hide');
          const bx = el.getBoundingClientRect().width / W;
          tip.style.left = Math.min(Math.max((padL + i * bw + bw / 2) * bx, 90), el.clientWidth - 90) + 'px';
          tip.style.top = (padT + 10) * bx + 'px';
        });
        r.addEventListener('mouseleave', () => { tip.classList.add('hide'); $$('.mb', el).forEach(b => b.classList.remove('dim')); });
      });
    };
    draw();
    if (window.ResizeObserver) {
      let w0 = el.clientWidth;
      const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w0) > 4) { w0 = el.clientWidth; draw(); } });
      ro.observe(el);
    }
  }
  const legenda = series => `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${e(s.label)}</span>`).join('')}</div>`;

  // ------------------------------------------------------------ gráficos (SVG)
  function barChart(el, data, { height = 240, fmt = F.moeda, fmtAxis = F.moedaCurta } = {}) {
    const draw = () => {
      const W = Math.max(280, el.clientWidth), H = height, padL = 54, padB = 26, padT = 10;
      const max = Math.max(1, ...data.map(d => d.value));
      const step = niceStep(max / 4), nTicks = Math.ceil(max / step), nice = step * nTicks;
      const bw = (W - padL) / data.length;
      const y = v => padT + (H - padT - padB) * (1 - v / nice);
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">`;
      for (let i = 0; i <= nTicks; i++) {
        const v = step * i, yy = y(v);
        s += `<line class="grid-line" x1="${padL}" x2="${W}" y1="${yy}" y2="${yy}"/><text class="axis" x="${padL - 8}" y="${yy + 3.5}" text-anchor="end">${fmtAxis(v)}</text>`;
      }
      const passo = Math.ceil(data.length / Math.max(1, Math.floor((W - padL) / 42)));
      data.forEach((d, i) => {
        const x = padL + i * bw + bw * 0.18, w = Math.max(2, bw * 0.64), yy = y(d.value), h = Math.max(d.value > 0 ? 2 : 1.5, H - padB - yy);
        s += `<rect class="hit" data-i="${i}" x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padT - padB}" fill="transparent"/>`;
        s += `<rect class="bar-r ${d.highlight ? 'today' : ''} ${d.value === 0 ? 'zero' : ''}" data-b="${i}" x="${x}" y="${H - padB - h}" width="${w}" height="${h}" rx="${Math.min(4, w / 2)}"/>`;
        if (i % passo === 0 || i === data.length - 1) s += `<text class="axis" x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${e(d.label)}</text>`;
      });
      s += '</svg><div class="chart-tip hide"></div>';
      el.classList.add('chart');
      el.innerHTML = s;
      const tip = $('.chart-tip', el);
      $$('.hit', el).forEach(r => {
        r.addEventListener('mouseenter', () => {
          const i = +r.dataset.i, d = data[i];
          $$('.bar-r', el).forEach(b => b.classList.toggle('hover', b.dataset.b == i));
          tip.innerHTML = `<b>${fmt(d.value)}</b>${e(d.sub || d.label)}`;
          tip.classList.remove('hide');
          const bx = el.getBoundingClientRect().width / W;
          tip.style.left = ((padL + i * bw + bw / 2) * bx) + 'px';
          tip.style.top = (y(d.value) * bx) + 'px';
        });
        r.addEventListener('mouseleave', () => { tip.classList.add('hide'); $$('.bar-r', el).forEach(b => b.classList.remove('hover')); });
      });
    };
    draw();
    if (window.ResizeObserver) {
      let w0 = el.clientWidth;
      const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w0) > 4) { w0 = el.clientWidth; draw(); } });
      ro.observe(el);
    }
  }
  function niceStep(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function sparkline(values, { w = 96, h = 34, color = 'var(--primary)' } = {}) {
    if (!values.length) return '';
    const max = Math.max(...values, 1), min = Math.min(...values, 0);
    const pts = values.map((v, i) => [i / (values.length - 1 || 1) * w, h - 3 - (v - min) / (max - min || 1) * (h - 6)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const id = 'sg' + Math.random().toString(36).slice(2, 7);
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function donut(segs, { size = 150, thick = 20, center = '' } = {}) {
    const tot = segs.reduce((s, x) => s + x.value, 0);
    const r = (size - thick) / 2, c = 2 * Math.PI * r;
    let off = 0, s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Distribuição"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${thick}"/>`;
    if (tot > 0) segs.forEach(x => {
      const len = x.value / tot * c;
      if (len <= 0) return;
      s += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${x.color}" stroke-width="${thick}" stroke-dasharray="${Math.max(0, len - 2)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${e(x.label)}: ${F.moeda(x.value)}</title></circle>`;
      off += len;
    });
    return s + `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" style="font-weight:800;font-size:14px;fill:var(--ink)">${center}</text></svg>`;
  }

  // ------------------------------------------------------------ util
  function exportCSV(nome, colunas, linhas) {
    const val = v => {
      if (v == null) return '';
      if (typeof v === 'number') return String(v).replace('.', ',');
      const s = String(v);
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = '﻿' + [colunas.map(c => c.label).join(';')].concat(linhas.map(l => colunas.map(c => val(c.get(l))).join(';'))).join('\r\n');
    baixar(nome.endsWith('.csv') ? nome : nome + '.csv', csv, 'text/csv;charset=utf-8');
    toast('Planilha gerada: abre direto no Excel.');
  }
  function baixar(nome, conteudo, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  async function copiar(txt, msg = 'Copiado! Cole no WhatsApp.') {
    try { await navigator.clipboard.writeText(txt); }
    catch (err) {
      const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (e2) { /* sem área de transferência */ }
      t.remove();
    }
    toast(msg);
  }
  function whatsLink(fone, texto) {
    const d = String(fone || '').replace(/\D/g, '');
    if (!d) return null;
    return 'https://wa.me/55' + d + '?text=' + encodeURIComponent(texto || '');
  }
  function abrirWhats(url) { if (!url) { toast('Cliente sem telefone cadastrado.', 'err'); return; } window.open(url, '_blank', 'noopener'); }
  function empty(msg, ico = 'inbox') { return `<div class="empty">${icon(ico, 36)}<div>${msg}</div></div>`; }
  function debounce(fn, ms = 150) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  function infoCliente(c) {
    const st = DB.statsCliente(c.id);
    const p = [F.fone(c.telefone)];
    if (st.osAbertas) p.push(st.osAbertas + ' OS aberta(s)');
    else if (st.ultima) p.push('última visita ' + F.data(st.ultima));
    else p.push('cliente novo');
    return p.filter(Boolean).join(' · ');
  }

  // Busca de cliente por nome, telefone ou CPF, com cadastro rápido (nome, WhatsApp e CPF).
  // onChange recebe { id }, { novo: { nome, telefone, cpf } } ou null.
  function clientePicker(el, { onChange, id, exigeCpf } = {}) {
    let atual = id ? { id } : null;
    const avisar = () => { if (onChange) onChange(atual); };
    const desenhar = () => {
      if (atual && atual.id) {
        const c = DB.cliente(atual.id);
        el.innerHTML = `<div class="cli-card">${avatar(c.nome)}
          <div class="li-main"><b>${e(c.nome)}</b><span>${infoCliente(c)}${c.cpfCnpj ? ' · CPF ' + F.doc(c.cpfCnpj) : ''}</span></div>
          <button type="button" class="btn sm ghost" data-trocar>Trocar</button></div>
          ${exigeCpf && (!c.cpfCnpj || c.cpfCnpj.length !== 11) ? `<div class="field mt-s"><label>CPF do vendedor (obrigatório)</label><input class="input" data-cpf inputmode="numeric" placeholder="000.000.000-00"></div>` : ''}`;
        $('[data-trocar]', el).onclick = () => { atual = null; avisar(); desenhar(); setTimeout(() => $('input', el).focus(), 10); };
        const cpf = $('[data-cpf]', el); if (cpf) cpf.oninput = () => { atual.cpf = cpf.value; avisar(); };
        return;
      }
      if (atual && atual.novo) {
        el.innerHTML = `<div class="form-grid g3"><div class="field"><label>Nome</label><input class="input" data-nome value="${e(atual.novo.nome)}"></div>
          <div class="field"><label>WhatsApp</label><input class="input" data-tel inputmode="tel" placeholder="(24) 99999-9999" value="${e(atual.novo.telefone)}"></div>
          <div class="field"><label>CPF ${exigeCpf ? '(obrigatório)' : '(opcional)'}</label><input class="input" data-cpf inputmode="numeric" placeholder="000.000.000-00" value="${e(atual.novo.cpf)}"></div></div>
          <button type="button" class="btn sm ghost mt-s" data-voltar>${icon('search', 14)} Buscar cliente cadastrado</button>`;
        const upd = () => { atual.novo = { nome: $('[data-nome]', el).value, telefone: $('[data-tel]', el).value, cpf: $('[data-cpf]', el).value }; avisar(); };
        $$('input', el).forEach(i => { i.oninput = upd; });
        $('[data-voltar]', el).onclick = () => { atual = null; avisar(); desenhar(); };
        setTimeout(() => $(atual.novo.nome ? '[data-tel]' : '[data-nome]', el).focus(), 10);
        return;
      }
      el.innerHTML = `<div class="picker"><div class="input-icon">${icon('search', 16)}<input class="input" placeholder="Nome, telefone ou CPF do cliente" autocomplete="off" aria-label="Buscar cliente"></div><div class="results hide"></div></div>`;
      const inp = $('input', el), res = $('.results', el);
      let itens = [], sel = 0;
      const marcar = () => $$('.res', res).forEach(r => r.classList.toggle('sel', +r.dataset.i === sel));
      const buscar = () => {
        const q = inp.value.trim();
        if (!q) { res.classList.add('hide'); itens = []; return; }
        itens = DB.buscarClientes(q, 6).concat([{ novo: true }]);
        sel = 0;
        res.innerHTML = itens.map((c, i) => c.novo
          ? `<div class="res" data-i="${i}"><span class="li-ico tone-green">${icon('plus', 16)}</span><div class="li-main"><b>Cadastrar "${e(q)}"</b><span>Cadastro rápido: nome, WhatsApp e CPF</span></div></div>`
          : `<div class="res" data-i="${i}">${avatar(c.nome, 'sm')}<div class="li-main"><b>${e(c.nome)}</b><span>${infoCliente(c)}</span></div></div>`).join('');
        res.classList.remove('hide');
        marcar();
        $$('.res', res).forEach(r => r.onmousedown = ev => { ev.preventDefault(); escolher(+r.dataset.i); });
      };
      const escolher = i => {
        const c = itens[i], q = inp.value.trim();
        if (!c) return;
        const dg = q.replace(/\D/g, '');
        if (c.novo) atual = { novo: dg.length === 11 && !/^\d{2}9/.test(dg) ? { nome: '', telefone: '', cpf: dg } : dg.length >= 8 ? { nome: '', telefone: q, cpf: '' } : { nome: q, telefone: '', cpf: '' } };
        else atual = { id: c.id };
        avisar(); desenhar();
      };
      inp.addEventListener('input', debounce(buscar, 80));
      inp.addEventListener('keydown', ev => {
        if (!itens.length) return;
        if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); marcar(); }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); marcar(); }
        if (ev.key === 'Enter') { ev.preventDefault(); escolher(sel); }
      });
      inp.addEventListener('blur', () => setTimeout(() => res.classList.add('hide'), 150));
    };
    desenhar();
    return { get valor() { return atual; }, set(v) { atual = v; desenhar(); avisar(); } };
  }
  // Resolve o valor do picker: cria o cliente novo se preciso; retorna o id (ou null)
  function resolverCliente(v, { exigeCpf } = {}) {
    if (!v) return null;
    if (v.id) {
      const c = DB.cliente(v.id);
      if (v.cpf && String(v.cpf).replace(/\D/g, '').length) DB.salvarCliente(Object.assign({}, c, { cpfCnpj: v.cpf }));
      if (exigeCpf && (!DB.cliente(v.id).cpfCnpj || DB.cliente(v.id).cpfCnpj.length !== 11)) DB.erro('O CPF do vendedor é obrigatório.');
      return v.id;
    }
    if (v.novo) {
      if (exigeCpf && String(v.novo.cpf || '').replace(/\D/g, '').length !== 11) DB.erro('O CPF do vendedor é obrigatório.');
      return DB.salvarCliente({ nome: v.novo.nome, telefone: v.novo.telefone, cpfCnpj: v.novo.cpf }).id;
    }
    return null;
  }
  // Campo de modelo com autocompletar (marca + modelo a partir do histórico)
  function datalistModelos() {
    let dl = document.getElementById('dl-modelos');
    if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl-modelos'; document.body.appendChild(dl); }
    dl.innerHTML = DB.modelosConhecidos().map(m => `<option value="${e(m.modelo)}">${e(m.marca)}</option>`).join('');
    return 'dl-modelos';
  }
  // Checklist de 3 estados (OK / Com defeito / Não testado)
  function checklist3(itens, valores = {}, nome = 'ck') {
    return `<div class="ck3">${itens.map((k, i) => { const v = valores[k] || 'ok'; return `<div class="ck3-row"><span>${e(k)}</span><div class="seg3" data-k="${e(k)}">
      ${[['ok', 'OK'], ['defeito', 'Com defeito'], ['nt', 'Não testado']].map(([val, lab]) => `<label class="${v === val ? 'on' : ''} s-${val}"><input type="radio" name="${nome}${i}" value="${val}" ${v === val ? 'checked' : ''}>${lab}</label>`).join('')}</div></div>`; }).join('')}</div>`;
  }
  function lerChecklist3(root) {
    const o = {};
    $$('.seg3', root).forEach(g => { const r = $('input:checked', g); o[g.dataset.k] = r ? r.value : 'ok'; });
    return o;
  }
  function ligarChecklist3(root) {
    $$('.seg3 input', root).forEach(r => r.onchange = () => { $$('label', r.closest('.seg3')).forEach(l => l.classList.toggle('on', $('input', l).checked)); });
  }
  // Variação percentual com seta verde/vermelha
  function delta(a, b, { inverso = false, pontos = false } = {}) {
    if (b == null || a == null || (!b && !pontos)) return '<span class="muted">sem base de comparação</span>';
    // base anterior muito pequena (menos de 20% do valor atual): a porcentagem não diz nada
    if (!pontos && Math.abs(b) < Math.abs(a) * .2) return '<span class="muted">sem base de comparação</span>';
    const p = pontos ? a - b : (a - b) / Math.abs(b) * 100;
    if (Math.abs(p) < 0.05) return '<span class="muted">= igual ao período anterior</span>';
    const up = p > 0, bom = inverso ? !up : up;
    if (!pontos && p > 300) return `<span class="${bom ? 'trend-up' : 'trend-down'}">▲ mais de 300%</span>`;
    return `<span class="${bom ? 'trend-up' : 'trend-down'}">${up ? '▲' : '▼'} ${F.num(Math.abs(p), Math.abs(p) < 10 && pontos ? 1 : 0)}${pontos ? ' p.p.' : '%'}</span>`;
  }

  return { fecharTodos, topModal, icon, logoDatacel, avatar, $, $$, toast, run, modal, confirmar, form, campo, lerCampos, badge, SIT, FORMA_ICON, FORMA_NOME,
    pinDono, padrao, assinatura, assinaturaSVG, fotos, reduzirImagem, barChart, multiBar, legenda, sparkline, donut, exportCSV, baixar, copiar, whatsLink, abrirWhats, empty, debounce,
    clientePicker, resolverCliente, infoCliente, datalistModelos, checklist3, lerChecklist3, ligarChecklist3, delta };
})();

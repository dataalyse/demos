window.Pages = window.Pages || {};
Pages.agenda = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const ROW = 22, PASSO = 15, PX = ROW / PASSO;   // 22 px a cada 15 min
  let dia = null, filtro = [], verCancelados = false, vista = 'dia';

  function barbeirosVisiveis() {
    const meu = DB.meuBarbeiroId();
    if (meu) return [DB.barbeiro(meu)];
    const todos = DB.barbeirosAtivos();
    return filtro.length ? todos.filter(b => filtro.includes(b.id)) : todos;
  }

  function render(root, params, opts) {
    const H = DB.hoje();
    if (!(opts && opts.refresh)) { dia = params.data || H; if (params.v) vista = params.v; }
    const ini = F.addDias(dia, -((F.parseData(dia).getDay() + 6) % 7)); // segunda-feira da semana
    const meu = DB.meuBarbeiroId();
    const h = DB.horarioDia(dia);
    const lista = barbeirosVisiveis();
    const pend = DB.lembretesPendentes(F.addDias(H, 1)).filter(a => !meu || a.barbeiro_id === meu).length;

    root.innerHTML = `
      <div class="ag-toolbar">
        <div class="ag-date">
          <button class="icon-btn" data-nav="-1" aria-label="Dia anterior">${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
          <button class="btn sm" data-nav="0">Hoje</button>
          <button class="icon-btn" data-nav="1" aria-label="Próximo dia">${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
          <div class="lbl">${vista === 'semana' ? `<span class="dl">Semana de ${F.data(ini).slice(0, 5)} a ${F.data(F.addDias(ini, 6)).slice(0, 5)}</span><span class="ds">${F.data(ini).slice(0, 5)} a ${F.data(F.addDias(ini, 6)).slice(0, 5)}</span>` : `<span class="dl">${F.dataLonga(dia)}</span>`}${vista === 'semana' ? '' : `<span class="ds">${F.diaSemanaCurto(dia)}, ${F.data(dia).slice(0, 5)}</span>${dia === H ? ' <span class="badge tone-green" style="vertical-align:2px">hoje</span>' : ''}`}</div>
          <input type="date" class="input" id="ag-pick" value="${dia}" style="width:150px" aria-label="Escolher dia">
          <div class="tabs sw-tabs"><button class="tab ${vista === 'dia' ? 'on' : ''}" data-vis="dia">Dia</button><button class="tab ${vista === 'semana' ? 'on' : ''}" data-vis="semana">Semana</button></div>
        </div>
        <div class="topbar-spacer"></div>
        <button class="btn" id="ag-lemb" title="Lembretes de amanhã">${icon('message', 16)}<span class="bt"> Lembretes de amanhã</span>${pend ? ` <span class="badge tone-red plain">${pend}</span>` : ''}</button>
        <button class="btn" id="ag-blq" title="Bloquear horário">${icon('lock', 16)}<span class="bt"> Bloquear horário</span></button>
        <button class="btn" id="ag-enc" title="Encaixe: atender agora">${icon('bolt', 16)}<span class="bt"> Encaixe</span></button>
        <button class="btn primary" id="ag-novo">${icon('plus', 16)} Novo<span class="bt"> agendamento</span></button>
      </div>
      ${meu ? '' : `<div class="row wrap between mb">
        <div class="chips" id="ag-filtro"><button class="chip ${filtro.length ? '' : 'on'}" data-f="">Todos</button>
          ${DB.barbeirosAtivos().map(b => `<button class="chip ${filtro.includes(b.id) ? 'on' : ''}" data-f="${b.id}"><span class="dot-c" style="background:${b.cor};margin-right:6px;vertical-align:-1px"></span>${e(b.nome.split(' ')[0])}</button>`).join('')}</div>
        <label class="check small"><input type="checkbox" id="ag-canc" ${verCancelados ? 'checked' : ''}> Mostrar cancelados</label></div>`}
      ${faixaSemana(ini, H, lista)}
      ${vista === 'semana' ? semana(ini, H, lista) : h ? grade(lista, h, H) : `<div class="card">${UI.empty(`O salão não abre ${F.diaSemana(dia).toLowerCase()}. Escolha outro dia.`, 'calendar')}</div>`}`;

    $$('[data-nav]', root).forEach(b => b.onclick = () => {
      const n = +b.dataset.nav;
      App.go('agenda', { data: n === 0 ? H : F.addDias(dia, vista === 'semana' ? n * 7 : n) });
    });
    $$('[data-vis]', root).forEach(b => b.onclick = () => { vista = b.dataset.vis; App.refresh(); });
    $$('[data-dia]', root).forEach(b => b.onclick = () => { vista = 'dia'; App.go('agenda', { data: b.dataset.dia }); });
    $$('[data-sw-ag]', root).forEach(x => x.onclick = () => detalhe(x.dataset.swAg));
    $('#ag-pick', root).onchange = ev => { if (ev.target.value) App.go('agenda', { data: ev.target.value }); };
    $('#ag-novo', root).onclick = () => novo({ data: dia < H ? H : dia });
    $('#ag-enc', root).onclick = encaixe;
    $('#ag-lemb', root).onclick = () => lembretes(F.addDias(H, 1));
    $('#ag-blq', root).onclick = bloquear;
    $$('[data-f]', root).forEach(b => b.onclick = () => {
      const id = b.dataset.f;
      if (!id) filtro = [];
      else filtro = filtro.includes(id) ? filtro.filter(x => x !== id) : filtro.concat([id]);
      if (filtro.length === DB.barbeirosAtivos().length) filtro = [];
      App.refresh();
    });
    const canc = $('#ag-canc', root);
    if (canc) canc.onchange = () => { verCancelados = canc.checked; App.refresh(); };
    if (h && vista === 'dia') ligarGrade(root, lista, h, H, opts);
    if (!(opts && opts.refresh)) {
      if (params.ag) setTimeout(() => detalhe(params.ag), 50);
      if (params.lembretes) setTimeout(() => lembretes(dia), 50);
    }
  }

  // ------------------------------------------------------------ faixa da semana e visão semanal
  function agsVisiveis(d, lista) {
    const ids = lista.map(b => b.id);
    return DB.agsDoDia(d).filter(a => ids.includes(a.barbeiro_id) && (verCancelados || a.status !== 'cancelado')).sort((x, y) => x.inicio.localeCompare(y.inicio));
  }
  function faixaSemana(ini, H, lista) {
    return `<div class="sw-week">${[0, 1, 2, 3, 4, 5, 6].map(i => {
      const d = F.addDias(ini, i), aberto = !!DB.horarioDia(d);
      const n = agsVisiveis(d, lista).filter(a => !['cancelado', 'faltou'].includes(a.status)).length;
      return `<button class="sw-d ${d === dia && vista === 'dia' ? 'on' : ''} ${d === H ? 'today' : ''} ${aberto ? '' : 'off'}" data-dia="${d}">
        <span class="dw">${F.diaSemanaCurto(d)}</span><span class="dn">${F.parseData(d).getDate()}</span>
        <span class="dots">${!aberto ? 'fechado' : n ? `<i></i><b>${n}</b>` : 'livre'}</span></button>`;
    }).join('')}</div>`;
  }
  function semana(ini, H, lista) {
    return `<div class="sw-grid">${[0, 1, 2, 3, 4, 5, 6].map(i => {
      const d = F.addDias(ini, i), aberto = !!DB.horarioDia(d);
      const ags = agsVisiveis(d, lista);
      const tot = ags.filter(a => !['cancelado', 'faltou'].includes(a.status)).reduce((s, a) => s + DB.precoServicos(a.servicos), 0);
      return `<div class="card sw-day ${d === H ? 'today' : ''} ${aberto ? '' : 'off'}">
        <div class="sw-h" data-dia="${d}"><b>${F.diaSemanaCurto(d)} ${F.data(d).slice(0, 5)}</b><span>${aberto ? F.moeda(tot) : 'fechado'}</span></div>
        <div class="sw-b">${ags.length ? ags.map(a => { const b = DB.barbeiro(a.barbeiro_id), c = DB.cliente(a.cliente_id);
          return `<div class="sw-ev st-${a.status}" data-sw-ag="${a.id}" style="--c:${b.cor}" title="${e(b.nome)}"><div class="t"><b>${a.inicio}</b><span>${e(b.nome.split(' ')[0])}</span></div><div class="n">${e(c.nome.split(' ')[0])}${c.nome.split(' ')[1] ? ' ' + e(c.nome.split(' ')[1][0]) + '.' : ''}</div><div class="s">${e(DB.nomesServicos(a.servicos))}</div></div>`; }).join('')
          : `<div class="sw-vazio">${aberto ? 'Nenhum horário' : 'Salão fechado'}</div>`}</div></div>`;
    }).join('')}</div>`;
  }

  // ------------------------------------------------------------ grade do dia
  function grade(lista, h, H) {
    const altura = (h.fecha - h.abre) * PX;
    const top = m => (m - h.abre) * PX;
    const agora = DB.agoraMin();
    let labels = '';
    for (let m = h.abre; m <= h.fecha; m += 30) {
      labels += `<div class="${m % 60 === 0 ? 'h' : ''}" style="top:${top(m)}px;${m === h.abre ? 'transform:none' : ''}${m === h.fecha ? ';transform:translateY(-100%)' : ''}">${F.hm(m)}</div>`;
    }
    const ags = DB.agsDoDia(dia);
    let previsto = 0, qtd = 0;
    const colunas = lista.map(b => {
      const aus = DB.ausencia(b, dia);
      const meus = ags.filter(a => a.barbeiro_id === b.id && (verCancelados || a.status !== 'cancelado'));
      let inner = '';
      if (aus) inner += `<div class="ag-off" style="top:0;height:${altura}px"><span>${e(aus.charAt(0).toUpperCase() + aus.slice(1))}</span></div>`;
      else DB.expediente(b, dia).pausas.forEach(p => {
        const i = Math.max(p.inicio, h.abre), f = Math.min(p.fim, h.fecha);
        if (f > i) inner += `<div class="ag-off" ${p.bloqueio_id ? `data-blq="${p.bloqueio_id}"` : ''} style="top:${top(i)}px;height:${(f - i) * PX}px" title="${e(p.motivo)} · ${F.hm(p.inicio)} às ${F.hm(p.fim)}${p.bloqueio_id ? ' · clique para remover' : ''}"><span>${e(p.motivo.charAt(0).toUpperCase() + p.motivo.slice(1))}</span></div>`;
      });
      if (dia < H) inner += `<div class="ag-past" style="height:${altura}px"></div>`;
      else if (dia === H && agora > h.abre) inner += `<div class="ag-past" style="height:${Math.min(altura, top(agora))}px"></div>`;
      if (dia === H && agora >= h.abre && agora <= h.fecha) inner += `<div class="ag-now" style="top:${top(agora)}px"></div>`;
      meus.forEach(a => {
        const c = DB.cliente(a.cliente_id), ini = F.min(a.inicio), dur = F.min(a.fim) - ini;
        if (a.status !== 'cancelado' && a.status !== 'faltou') { previsto += DB.precoServicos(a.servicos); qtd++; }
        const ass = DB.assinaturaDe(c.id);
        inner += `<div class="ag-ev st-${a.status} ${dur <= 20 ? 'short' : ''}" data-ag="${a.id}" style="top:${top(ini) + 1}px;height:${Math.max(16, dur * PX - 2)}px"
          title="${e(a.inicio + '–' + a.fim + ' · ' + c.nome + ' · ' + DB.nomesServicos(a.servicos) + ' · ' + UI.SIT[a.status][0])}">
          <div class="t">${a.inicio}${dur > 20 ? '–' + a.fim : ''}<span class="ic">${ass ? icon('crown', 12) : ''}${a.lembrete_em ? icon('check', 12) : ''}${icon(UI.ORIGEM_ICON[a.origem] || 'calendar', 12)}</span></div>
          <div class="n">${e(c.nome)}</div><div class="s">${e(DB.nomesServicos(a.servicos))}</div></div>`;
      });
      inner += '<div class="ag-hover"></div>';
      return `<div class="ag-col" data-b="${b.id}" style="height:${altura}px;${dia < H || aus ? 'cursor:default' : ''}">${inner}</div>`;
    }).join('');
    const ocup = DB.ocupacao(dia, dia, lista.length === 1 ? lista[0].id : null);
    const cab = lista.map(b => {
      const aus = DB.ausencia(b, dia);
      const n = ags.filter(a => a.barbeiro_id === b.id && !['cancelado', 'faltou'].includes(a.status)).length;
      const oc = DB.ocupacao(dia, dia, b.id);
      return `<div class="ag-colh">${UI.avatarBarbeiro(b, 32)}<div style="min-width:0"><b class="ellipsis">${e(b.nome)}</b><span class="ellipsis" style="display:block" title="${e(b.obs || '')} · ${n} horário(s)">${aus ? e(aus) : `${b.obs ? e(b.obs) + ' · ' : ''}${F.num(oc.pct, 0)}% ocupada`}</span></div></div>`;
    }).join('');
    return `<div class="card"><div class="agenda-scroll"><div class="agenda" style="--n:${lista.length}">
        <div class="ag-corner"></div>${cab}<div class="ag-times" style="height:${altura}px">${labels}</div>${colunas}
      </div></div></div>
      <div class="row wrap between mt">
        <div class="ag-legend"><span><i style="background:var(--info)"></i>Agendado</span><span><i style="background:var(--primary)"></i>Confirmado</span>
          <span><i style="background:var(--accent)"></i>Em atendimento</span><span><i style="background:var(--border-strong)"></i>Concluído</span><span><i style="background:var(--danger)"></i>Faltou</span>
          <span>${icon('crown', 12)} Clube</span><span>${icon('link', 12)} Veio pelo link</span><span>${icon('check', 12)} Lembrete enviado</span></div>
        <div class="small muted">Dia: <b class="strong" style="color:var(--ink)">${qtd} atendimento(s)</b> · previsto <b style="color:var(--ink)">${F.moeda(previsto)}</b> · ocupação <b style="color:var(--ink)">${F.num(ocup.pct, 0)}%</b></div>
      </div>
      <div class="xs muted mt-s">Clique num espaço livre para agendar naquele horário. Clique num agendamento para confirmar, iniciar o atendimento, remarcar ou cancelar.</div>`;
  }

  function ligarGrade(root, lista, h, H, opts) {
    const sc = $('.agenda-scroll', root);
    if (!(opts && opts.refresh) && sc) {
      const alvo = dia === H ? DB.agoraMin() : h.abre + 60;
      sc.scrollTop = Math.max(0, (alvo - h.abre) * PX - 140);
    }
    $$('.ag-col', root).forEach(col => {
      const bId = col.dataset.b, b = DB.barbeiro(bId);
      const hover = $('.ag-hover', col);
      const slot = ev => h.abre + Math.floor((ev.clientY - col.getBoundingClientRect().top) / ROW) * PASSO;
      const bloqueado = dia < H || !!DB.ausencia(b, dia);
      col.addEventListener('mousemove', ev => {
        if (bloqueado || ev.target.closest('.ag-ev') || ev.target.closest('.ag-off')) { hover.style.display = 'none'; return; }
        const m = slot(ev);
        hover.style.display = 'block';
        hover.style.top = ((m - h.abre) * PX) + 'px';
        hover.textContent = F.hm(m) + ' · agendar';
      });
      col.addEventListener('mouseleave', () => { hover.style.display = 'none'; });
      col.addEventListener('click', ev => {
        const evEl = ev.target.closest('.ag-ev');
        if (evEl) return detalhe(evEl.dataset.ag);
        const off = ev.target.closest('.ag-off');
        if (off) {
          if (off.dataset.blq) removerBloqueio(off.dataset.blq);
          return;
        }
        if (dia < H) return UI.toast('Esse dia já passou.', 'info');
        if (DB.ausencia(b, dia)) return;
        novo({ data: dia, barbeiro_id: bId, inicio: F.hm(slot(ev)) });
      });
    });
  }

  // ------------------------------------------------------------ detalhe
  function detalhe(id) {
    const a = DB.agendamento(id);
    if (!a) return;
    const H = DB.hoje();
    const c = DB.cliente(a.cliente_id), b = DB.barbeiro(a.barbeiro_id), r = DB.recorrencia(c.id), ass = DB.assinaturaDe(c.id);
    const passou = DB.jaPassou(a), aberto = ['agendado', 'confirmado'].includes(a.status);
    const lembLink = UI.whatsLink(c.whatsapp, DB.msgAgendamento(a, a.status === 'agendado' ? 'lembrete' : 'confirmacao'));
    const btn = (act, txt, cls = '', ic = '') => `<button class="btn ${cls}" data-a="${act}">${ic ? icon(ic, 16) : ''}${txt}</button>`;
    let botoes = '';
    if (aberto) {
      botoes += lembLink ? `<a class="btn left" href="${lembLink}" target="_blank" rel="noopener" data-lemb>${icon('message', 16)} ${a.status === 'agendado' ? 'Lembrete' : 'Mensagem'}</a>` : '';
      botoes += btn('cancelar', 'Cancelar', 'danger') + btn('remarcar', 'Remarcar', '', 'repeat');
      if (passou) botoes += btn('faltou', 'Faltou', 'danger', 'userX');
      if (a.status === 'agendado') botoes += btn('confirmar', 'Confirmar', '', 'check');
      if (a.data === H) botoes += btn('iniciar', 'Iniciar atendimento', 'primary', 'play');
    } else if (a.status === 'em_atendimento') {
      botoes += btn('desfazer', 'Desfazer início', 'left') + btn('fechar', 'Fechar conta', 'primary', 'receipt');
    } else if (a.status === 'concluido') {
      botoes += btn('comanda', 'Ver comprovante', 'primary', 'receipt');
    } else if (a.status === 'cancelado' && !passou) {
      botoes += btn('reativar', 'Reativar horário', 'primary', 'refresh');
    }
    botoes = `<button class="btn" data-close>Fechar</button>` + botoes;

    const m = UI.modal({
      title: c.nome, sub: `${F.dataLonga(a.data)} · ${a.inicio} às ${a.fim} · ${e(b.nome)}`, size: 'wide',
      body: `
        <div class="row wrap" style="gap:8px">${UI.badge(a.status)}
          <span class="badge plain tone-blue">${icon(UI.ORIGEM_ICON[a.origem] || 'calendar', 13)} ${e(UI.ORIGENS[a.origem] || a.origem)}</span>
          ${a.lembrete_em ? `<span class="badge plain tone-green">${icon('check', 13)} Lembrete enviado ${F.dataHora(a.lembrete_em)}</span>` : ''}</div>
        <div class="cli-card mt"><span class="avatar">${F.iniciais(c.nome)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${F.whats(c.whatsapp)}</span></div>
          <button class="btn sm" data-a="ficha">${icon('user', 14)} Ficha do cliente</button></div>
        <div class="stat-row mt">
          <div class="stat"><div class="l">Visitas</div><div class="v">${r.visitas}</div></div>
          <div class="stat"><div class="l">Vem a cada</div><div class="v">${r.intervalo ? F.num(r.intervalo, 0) + ' dias' : '—'}</div></div>
          <div class="stat"><div class="l">Última visita</div><div class="v">${r.ultima ? F.data(r.ultima) : '—'}</div></div>
          <div class="stat"><div class="l">Faltas</div><div class="v ${r.faltas >= 2 ? 'trend-down' : ''}">${r.faltas}</div></div>
        </div>
        ${c.obs ? `<div class="alert info mt">${icon('scissors', 16)}<div><b>Ficha:</b> ${e(c.obs)}</div></div>` : ''}
        ${ass ? (() => { const p = DB.plano(ass.plano_id), s = DB.situacaoAssinatura(ass); return `<div class="alert ${s.cobre ? 'ok' : 'warn'} mt">${icon('crown', 16)}<div>Assinante do <b>${e(p.nome)}</b>: ${DB.usosNoMes(c.id, a.data.slice(0, 7))} de ${p.usos_mes} usos neste mês.${s.status === 'atrasada' ? ` Mensalidade atrasada há ${s.dias_atraso} dia(s)${s.cobre ? '' : ': o plano não cobre até regularizar'}.` : ''}</div></div>`; })() : ''}
        ${r.faltas >= 2 && aberto ? `<div class="alert warn mt">${icon('alert', 16)}<div>Esse cliente já faltou ${r.faltas} vezes. Vale pedir confirmação ou um sinal no Pix.</div></div>` : ''}
        <div class="section-label mt">Serviços</div>
        <div class="list" style="border:1px solid var(--border);border-radius:12px">${a.servicos.map(sid => { const s = DB.servico(sid); return `<div class="li"><div class="li-main"><b>${e(s.nome)}</b><span>${F.duracao(s.duracao)}</span></div><b>${F.moeda(s.preco)}</b></div>`; }).join('')}</div>
        ${a.obs ? `<div class="small mt"><b>Observação:</b> ${e(a.obs)}</div>` : ''}
        ${a.cancel_motivo ? `<div class="small mt"><b>Motivo do cancelamento:</b> ${e(a.cancel_motivo)}</div>` : ''}`,
      footer: botoes
    });
    const fim = msg => { if (msg) UI.toast(msg); m.close(); App.refresh(); };
    const acao = (act, fn) => { const el = $(`[data-a="${act}"]`, m.el); if (el) el.onclick = fn; };
    const lemb = $('[data-lemb]', m.el);
    if (lemb) lemb.addEventListener('click', () => { DB.marcarLembrete(a.id); setTimeout(() => fim(), 100); });
    acao('ficha', () => Pages.clientes.ficha(c.id));
    acao('confirmar', () => { if (UI.run(() => DB.mudarStatus(id, 'confirmado'))) fim('Horário confirmado.'); });
    acao('iniciar', () => { if (UI.run(() => DB.abrirComanda(id))) fim(`Atendimento de ${c.nome.split(' ')[0]} iniciado. Feche a conta quando terminar.`); });
    acao('fechar', () => { m.close(); Pages.caixa.fechar(a.comanda_id); });
    acao('desfazer', () => { if (UI.run(() => DB.desfazerInicio(a.comanda_id))) fim('Início desfeito: o horário voltou para confirmado.'); });
    acao('comanda', () => { m.close(); Pages.caixa.recibo(a.comanda_id); });
    acao('remarcar', () => { m.close(); novo({ remarcar: id }); });
    acao('reativar', () => { if (UI.run(() => DB.mudarStatus(id, 'agendado'))) fim('Horário reativado.'); });
    acao('faltou', async () => {
      if (await UI.confirmar(`Marcar que <b>${e(c.nome)}</b> faltou ao horário das ${a.inicio}?`, { title: 'Registrar falta', ok: 'Marcar falta', danger: true })
        && UI.run(() => DB.mudarStatus(id, 'faltou'))) fim('Falta registrada.');
    });
    acao('cancelar', () => {
      const motivos = ['Cliente desmarcou pelo WhatsApp', 'Imprevisto do cliente', 'Profissional indisponível', 'Remarcou para outro dia', 'Outro'];
      UI.form({
        title: 'Cancelar horário', sub: `${c.nome} · ${DB.quando(a.data)} às ${a.inicio}`, submit: 'Cancelar horário', danger: true, cols: 1,
        fields: [{ name: 'motivo', label: 'Motivo', type: 'select', options: motivos }, { name: 'outro', label: 'Detalhe (opcional)', placeholder: 'Ex.: vai viajar' }],
        onSubmit: d => {
          const mot = d.motivo === 'Outro' ? d.outro : d.motivo + (d.outro ? ': ' + d.outro : '');
          const ok = UI.run(() => DB.mudarStatus(id, 'cancelado', mot));
          if (ok) fim('Horário cancelado e liberado na agenda.');
          return ok;
        }
      });
    });
  }

  // ------------------------------------------------------------ novo agendamento / remarcar
  function novo(pre) {
    pre = pre || {};
    const H = DB.hoje(), meu = DB.meuBarbeiroId();
    const rem = pre.remarcar ? DB.agendamento(pre.remarcar) : null;
    const st = {
      cliente: rem ? { id: rem.cliente_id } : pre.cliente_id ? { id: pre.cliente_id } : null,
      servicos: rem ? rem.servicos.slice() : (pre.servicos || []).slice(),
      barbeiro_id: meu || pre.barbeiro_id || (rem ? rem.barbeiro_id : ''),
      data: pre.data || (rem ? rem.data : H), inicio: pre.inicio || (rem ? rem.inicio : null)
    };
    if (st.data < H) st.data = H;
    const pedido = st.inicio;
    const m = UI.modal({
      title: rem ? 'Remarcar horário' : 'Novo agendamento',
      sub: rem ? `${e(DB.cliente(rem.cliente_id).nome)} · hoje marcado para ${DB.quando(rem.data)} às ${rem.inicio}` : 'Só aparecem os horários livres para os serviços escolhidos',
      size: 'wide',
      body: `<div class="col" style="gap:18px">
        <div><div class="section-label">Cliente</div><div id="nv-cli"></div></div>
        <div><div class="section-label">Serviços</div><div class="svc-grid" id="nv-svc"></div><div class="small mt-s" id="nv-tot"></div></div>
        ${meu ? '' : `<div><div class="section-label">Profissional</div><div class="chips" id="nv-bar"></div></div>`}
        <div><div class="section-label">Dia</div><div class="row" style="gap:8px;align-items:flex-start"><div class="days" id="nv-dias" style="flex:1;min-width:0"></div>
          <input type="date" class="input" id="nv-data" min="${H}" style="width:150px" aria-label="Outro dia"></div></div>
        <div><div class="section-label">Horário <span class="xs muted" id="nv-hint" style="text-transform:none;letter-spacing:0;font-weight:500"></span></div><div id="nv-slots"></div></div>
        ${rem ? '' : `<div class="form-grid">
          <div class="field"><label for="nv-origem">Como o cliente pediu</label><select class="select" id="nv-origem">${['whatsapp', 'telefone', 'balcao', 'link'].map(o => `<option value="${o}">${UI.ORIGENS[o]}</option>`).join('')}</select></div>
          <div class="field"><label for="nv-obs">Observação</label><input class="input" id="nv-obs" placeholder="Ex.: trazer foto da cor que quer"></div></div>`}
      </div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="nv-ok">${icon('check', 16)} ${rem ? 'Remarcar' : 'Agendar'}</button>`
    });
    const el = s => $(s, m.el);

    if (rem) el('#nv-cli').innerHTML = (() => { const c = DB.cliente(rem.cliente_id); return `<div class="cli-card"><span class="avatar">${F.iniciais(c.nome)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${F.whats(c.whatsapp)}</span></div></div>`; })();
    else UI.clientePicker(el('#nv-cli'), {
      id: st.cliente && st.cliente.id,
      onChange: v => {
        st.cliente = v;
        if (v && v.id && !st.servicos.length) {
          const ult = DB.historicoCliente(v.id).find(x => x.status === 'concluido');
          if (ult) st.servicos = ult.servicos.filter(id => DB.servico(id) && DB.servico(id).ativo !== false);
          const r = DB.recorrencia(v.id);
          if (!meu && !pre.barbeiro_id && r.barbeiro_pref && DB.faz(DB.barbeiro(r.barbeiro_pref), st.servicos)) st.barbeiro_id = r.barbeiro_pref;
        }
        desenharSvc(); desenharBar(); desenharSlots();
      }
    });

    function cobertura() {
      const cid = st.cliente && st.cliente.id;
      const ass = cid ? DB.assinaturaDe(cid) : null;
      return ass ? DB.plano(ass.plano_id) : null;
    }
    function desenharSvc() {
      const p = cobertura();
      const bSel = st.barbeiro_id && DB.barbeiro(st.barbeiro_id);
      el('#nv-svc').innerHTML = DB.servicosAtivos().map(s => {
        const off = bSel && !DB.faz(bSel, [s.id]);
        return `<button type="button" class="svc ${st.servicos.includes(s.id) ? 'on' : ''}" data-s="${s.id}" ${off ? `style="opacity:.45" title="${e(bSel.nome.split(' ')[0])} não faz este serviço"` : ''}>
        <b>${e(s.nome)}</b><span>${F.duracao(s.duracao)} · ${F.moeda(s.preco)}${p && p.categorias.includes(s.categoria) ? ' · <b style="color:var(--primary)">Clube</b>' : ''}</span></button>`;
      }).join('');
      $$('[data-s]', el('#nv-svc')).forEach(b => b.onclick = () => {
        const id = b.dataset.s;
        const lig = !st.servicos.includes(id);
        if (lig && meu && !DB.faz(DB.barbeiro(meu), [id])) return UI.toast('Você não faz este serviço. Peça para a recepção marcar com a profissional certa.', 'info');
        st.servicos = lig ? st.servicos.concat([id]) : st.servicos.filter(x => x !== id);
        // a profissional escolhida não faz o novo serviço: volta para "sem preferência"
        if (!meu && st.barbeiro_id && !DB.faz(DB.barbeiro(st.barbeiro_id), st.servicos)) st.barbeiro_id = '';
        desenharSvc(); desenharBar(); desenharSlots();
      });
      const dur = DB.duracaoServicos(st.servicos);
      el('#nv-tot').innerHTML = st.servicos.length
        ? `<b>${e(DB.nomesServicos(st.servicos))}</b> · ${F.duracao(dur)} · ${F.moeda(DB.precoServicos(st.servicos))}${p ? ` <span class="muted">(assinante do ${e(p.nome)}: o que o plano cobre sai por R$ 0 no caixa)</span>` : ''}`
        : '<span class="muted">Escolha um ou mais serviços.</span>';
    }
    function desenharBar() {
      const box = el('#nv-bar');
      if (!box) return;
      const ops = (rem ? [] : [['', 'Sem preferência']]).concat(DB.barbeirosAtivos().map(b => [b.id, b.nome.split(' ')[0]]));
      box.innerHTML = ops.map(([id, n]) => {
        const b = id && DB.barbeiro(id), nao = b && st.servicos.length && !DB.faz(b, st.servicos);
        return `<button type="button" class="chip ${st.barbeiro_id === id ? 'on' : ''}" data-b="${id}" ${nao ? `disabled style="opacity:.4;cursor:not-allowed" title="Não faz ${e(DB.nomesServicos(st.servicos).toLowerCase())}"` : b ? `title="${e(b.obs || '')}"` : ''}>${b ? `<span class="dot-c" style="background:${b.cor};margin-right:6px;vertical-align:-1px"></span>` : ''}${e(n)}</button>`;
      }).join('');
      $$('[data-b]', box).forEach(b => b.onclick = () => { st.barbeiro_id = b.dataset.b; desenharSvc(); desenharBar(); desenharSlots(); });
    }
    function desenharDias() {
      let html = '';
      for (let i = 0; i < 14; i++) {
        const d = F.addDias(H, i), fechado = !DB.horarioDia(d);
        html += `<button type="button" class="day ${d === st.data ? 'on' : ''}" data-d="${d}" ${fechado ? 'disabled title="Fechado"' : ''}><small>${i === 0 ? 'hoje' : F.diaSemanaCurto(d)}</small><b>${d.slice(8)}</b></button>`;
      }
      el('#nv-dias').innerHTML = html;
      el('#nv-data').value = st.data;
      $$('[data-d]', el('#nv-dias')).forEach(b => b.onclick = () => { st.data = b.dataset.d; desenharDias(); desenharSlots(); });
    }
    function desenharSlots() {
      const box = el('#nv-slots'), hint = el('#nv-hint');
      const dur = DB.duracaoServicos(st.servicos);
      if (!dur) { box.innerHTML = '<div class="muted small">Escolha os serviços para ver os horários livres.</div>'; hint.textContent = ''; return; }
      const b = st.barbeiro_id ? DB.barbeiro(st.barbeiro_id) : null;
      const aus = b ? DB.ausencia(b, st.data) : (!DB.horarioDia(st.data) ? 'salão fechado' : null);
      const lista = DB.horariosLivres(st.barbeiro_id || null, st.data, dur, { ignorarId: rem ? rem.id : null, servicos: st.servicos });
      hint.textContent = `· ${F.dataLonga(st.data)}, ${F.duracao(dur)}${b ? ' com ' + b.nome.split(' ')[0] : ''}`;
      if (!DB.quemFaz(st.servicos).length) {
        box.innerHTML = `<div class="alert warn">${icon('users', 16)}<div>Ninguém da equipe faz <b>${e(DB.nomesServicos(st.servicos).toLowerCase())}</b> junto. Marque um horário para cada serviço (por exemplo: cabelo com a cabeleireira e unhas com a manicure).</div></div>`;
        st.inicio = null;
        return;
      }
      if (st.inicio && !lista.some(x => x.hora === st.inicio)) st.inicio = null;
      if (!lista.length) { box.innerHTML = `<div class="alert warn">${icon('calendar', 16)}<div>${aus ? `${b ? e(b.nome) + ' não atende neste dia' : 'O salão não abre neste dia'} (${e(aus)}).` : 'Nenhum horário livre neste dia para essa duração.'} Escolha outro dia${b ? ' ou outra profissional' : ''}.</div></div>`; return; }
      const grupos = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]];
      const pedidoNaoCabe = pedido && st.data === (pre.data || (rem && rem.data)) && !lista.some(x => x.hora === pedido);
      box.innerHTML = (pedidoNaoCabe ? `<div class="alert info" style="margin-bottom:8px">${icon('info', 16)}<div>O horário ${pedido} não comporta ${F.duracao(dur)}${b ? ' com ' + e(b.nome.split(' ')[0]) : ''}. Escolha um dos livres abaixo.</div></div>` : '') +
        grupos.map(([n, a, z]) => {
          const g = lista.filter(x => x.mins >= a && x.mins < z);
          return g.length ? `<div class="slot-group">${n}</div><div class="slots">${g.map(x => `<button type="button" class="slot ${x.hora === st.inicio ? 'on' : ''}" data-h="${x.hora}" title="${e(x.barbeiros.map(id => DB.barbeiro(id).nome.split(' ')[0]).join(', '))} livre(s)">${x.hora}</button>`).join('')}</div>` : '';
        }).join('');
      $$('[data-h]', box).forEach(bt => bt.onclick = () => { st.inicio = bt.dataset.h; $$('.slot', box).forEach(x => x.classList.toggle('on', x === bt)); });
    }
    el('#nv-data').onchange = ev => { if (ev.target.value) { st.data = ev.target.value < H ? H : ev.target.value; desenharDias(); desenharSlots(); } };
    desenharSvc(); desenharBar(); desenharDias(); desenharSlots();

    el('#nv-ok').onclick = () => {
      let a;
      if (rem) {
        const livre = DB.horariosLivres(st.barbeiro_id || null, st.data, DB.duracaoServicos(st.servicos), { ignorarId: rem.id, servicos: st.servicos }).find(x => x.hora === st.inicio);
        a = UI.run(() => {
          if (!st.inicio) throw new DB.ErroNegocio('Escolha o novo horário.');
          return DB.remarcarAgendamento(rem.id, { barbeiro_id: st.barbeiro_id || (livre && livre.barbeiros[0]), data: st.data, inicio: st.inicio, servicos: st.servicos });
        });
      } else {
        a = UI.run(() => DB.criarAgendamento({ cliente: st.cliente, barbeiro_id: st.barbeiro_id || null, servicos: st.servicos, data: st.data, inicio: st.inicio,
          origem: el('#nv-origem').value, obs: el('#nv-obs').value }));
      }
      if (!a) return;
      m.close();
      App.go('agenda', { data: a.data });
      confirmado(a, rem ? 'Horário remarcado' : 'Agendado!');
    };
  }

  function confirmado(a, titulo) {
    const c = DB.cliente(a.cliente_id), b = DB.barbeiro(a.barbeiro_id);
    const link = UI.whatsLink(c.whatsapp, DB.msgAgendamento(a, 'confirmacao'));
    const m = UI.modal({
      title: titulo, size: '',
      body: `<div class="c"><div class="success-ring">${icon('check', 34)}</div>
        <div style="font-size:16px;font-weight:750">${e(c.nome)}</div>
        <div class="muted">${F.dataLonga(a.data)} · <b>${a.inicio}</b> às ${a.fim} com ${e(b.nome)}</div>
        <div class="small mt-s">${e(DB.nomesServicos(a.servicos))}</div></div>`,
      footer: `<button class="btn" data-close>Fechar</button>${link ? `<a class="btn primary" href="${link}" target="_blank" rel="noopener" id="cf-w">${icon('message', 16)} Enviar confirmação no WhatsApp</a>` : ''}`
    });
    const w = $('#cf-w', m.el);
    if (w) w.addEventListener('click', () => { DB.marcarLembrete(a.id); setTimeout(() => { m.close(); App.refresh(); }, 100); });
  }

  // ------------------------------------------------------------ encaixe
  function encaixe() {
    const H = DB.hoje(), meu = DB.meuBarbeiroId();
    if (!DB.horarioDia(H)) return UI.toast('O salão está fechado hoje.', 'err');
    const st = { cliente: null, servicos: [], barbeiro_id: meu || '' };
    const m = UI.modal({
      title: 'Encaixe: atender agora', sub: 'Cliente chegou sem horário. O sistema confere quem está livre agora.', size: 'wide',
      body: `<div class="col" style="gap:18px">
        <div><div class="section-label">Cliente</div><div id="en-cli"></div></div>
        <div><div class="section-label">Serviços</div><div class="svc-grid" id="en-svc"></div></div>
        <div><div class="section-label">Profissional</div><div class="list" id="en-bar" style="border:1px solid var(--border);border-radius:12px"></div></div></div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="en-ok">${icon('play', 16)} Começar atendimento</button>`
    });
    UI.clientePicker($('#en-cli', m.el), { onChange: v => { st.cliente = v; } });
    const desenhar = () => {
      $('#en-svc', m.el).innerHTML = DB.servicosAtivos().map(s => `<button type="button" class="svc ${st.servicos.includes(s.id) ? 'on' : ''}" data-s="${s.id}"><b>${e(s.nome)}</b><span>${F.duracao(s.duracao)} · ${F.moeda(s.preco)}</span></button>`).join('');
      $$('[data-s]', m.el).forEach(b => b.onclick = () => { const id = b.dataset.s; st.servicos = st.servicos.includes(id) ? st.servicos.filter(x => x !== id) : st.servicos.concat([id]); desenhar(); });
      const dur = DB.duracaoServicos(st.servicos) || 30;
      const agora = Math.floor(DB.agoraMin() / 5) * 5;
      const lista = meu ? [DB.barbeiro(meu)] : DB.barbeirosAtivos();
      const situ = b => {
        if (st.servicos.length && !DB.faz(b, st.servicos)) return [false, 'não faz esse serviço'];
        const aus = DB.ausencia(b, H);
        if (aus) return [false, aus];
        const ex = DB.expediente(b, H);
        if (agora < ex.abre || agora + dur > ex.fecha) return [false, 'fora do horário'];
        const p = ex.pausas.find(x => agora < x.fim && agora + dur > x.inicio);
        if (p) return [false, `${p.motivo} até ${F.hm(p.fim)}`];
        const oc = DB.agsDoDia(H).find(a => a.barbeiro_id === b.id && DB.OCUPA.includes(a.status) && agora < F.min(a.fim) && agora + dur > F.min(a.inicio));
        if (oc) return [false, `ocupado até ${oc.fim} (${DB.cliente(oc.cliente_id).nome.split(' ')[0]})`];
        return [true, `livre agora por ${F.duracao(dur)}`];
      };
      $('#en-bar', m.el).innerHTML = (meu ? '' : `<label class="li click"><input type="radio" name="en-b" value="" ${!st.barbeiro_id ? 'checked' : ''}><div class="li-main"><b>Primeiro que estiver livre</b><span>O sistema escolhe</span></div></label>`) +
        lista.map(b => { const [ok, txt] = situ(b); return `<label class="li click"><input type="radio" name="en-b" value="${b.id}" ${st.barbeiro_id === b.id ? 'checked' : ''}>${UI.avatarBarbeiro(b, 30)}<div class="li-main"><b>${e(b.nome)}</b><span>${e(txt)}</span></div>${UI.badge(ok ? 'confirmado' : 'cancelado', ok ? 'Livre' : 'Ocupado')}</label>`; }).join('');
      $$('[name="en-b"]', m.el).forEach(r => r.onchange = () => { st.barbeiro_id = r.value; });
    };
    desenhar();
    $('#en-ok', m.el).onclick = () => {
      const c = UI.run(() => DB.encaixe({ cliente: st.cliente, servicos: st.servicos, barbeiro_id: st.barbeiro_id || null }));
      if (!c) return;
      m.close();
      App.go('agenda', { data: H });
      UI.toast(`Atendimento iniciado com ${DB.barbeiro(c.barbeiro_id).nome.split(' ')[0]}. Feche a conta quando terminar.`);
    };
  }

  // ------------------------------------------------------------ lembretes
  function lembretes(data) {
    const meu = DB.meuBarbeiroId();
    const m = UI.modal({ title: `Lembretes de ${DB.quando(data)}`, sub: `${F.dataLonga(data)} · abra o WhatsApp com a mensagem pronta e marque quem confirmou`, size: 'wide', body: '', footer: '<button class="btn" data-close>Fechar</button>' });
    const desenhar = () => {
      const ags = DB.agsDoDia(data).filter(a => ['agendado', 'confirmado'].includes(a.status) && !DB.jaPassou(a) && (!meu || a.barbeiro_id === meu))
        .sort((x, y) => x.inicio.localeCompare(y.inicio));
      const pend = ags.filter(a => a.status === 'agendado').length;
      $('.modal-b', m.el).innerHTML = ags.length ? `<div class="small muted mb">${pend ? `<b style="color:var(--ink)">${pend}</b> sem confirmação · ` : ''}${ags.length - pend} confirmado(s)</div>
        <div class="list" style="border:1px solid var(--border);border-radius:12px">${ags.map(a => {
          const c = DB.cliente(a.cliente_id), b = DB.barbeiro(a.barbeiro_id);
          const link = UI.whatsLink(c.whatsapp, DB.msgAgendamento(a, 'lembrete'));
          return `<div class="li"><div class="strong" style="width:44px">${a.inicio}</div><span class="dot-c" style="background:${b.cor}"></span>
            <div class="li-main"><b>${e(c.nome)}</b><span>${e(DB.nomesServicos(a.servicos))} · ${e(b.nome.split(' ')[0])}${a.lembrete_em ? ' · lembrete enviado ' + F.hora(a.lembrete_em) : ''}</span></div>
            ${a.status === 'confirmado' ? UI.badge('confirmado') : `${link ? `<a class="btn sm" href="${link}" target="_blank" rel="noopener" data-w="${a.id}">${icon('message', 14)} WhatsApp</a>` : ''}<button class="btn sm primary" data-c="${a.id}">${icon('check', 14)} Confirmou</button>`}</div>`;
        }).join('')}</div>` : UI.empty('Nenhum horário em aberto nesse dia.', 'check');
      $$('[data-w]', m.el).forEach(x => x.addEventListener('click', () => { DB.marcarLembrete(x.dataset.w); setTimeout(desenhar, 100); }));
      $$('[data-c]', m.el).forEach(x => x.onclick = () => { if (UI.run(() => DB.mudarStatus(x.dataset.c, 'confirmado'))) desenhar(); });
    };
    desenhar();
    const fechar = m.close;
    m.close = v => { fechar(v); if (App.atual && App.atual.id === 'agenda') App.refresh(); };
  }

  // ------------------------------------------------------------ bloqueios
  function bloquear() {
    const meu = DB.meuBarbeiroId(), H = DB.hoje();
    const fields = [
      meu ? null : { name: 'barbeiro_id', label: 'Profissional', type: 'select', options: UI.opcoesBarbeiros() },
      { name: 'data', label: 'Dia', type: 'date', value: dia && dia >= H ? dia : H },
      { name: 'dia_todo', label: 'O dia todo (folga)', type: 'checkbox' },
      { name: 'inicio', label: 'Das', type: 'time', value: '14:00' },
      { name: 'fim', label: 'Até', type: 'time', value: '16:00' },
      { name: 'motivo', label: 'Motivo', placeholder: 'Médico, curso, folga...', span: true }
    ].filter(Boolean);
    UI.form({
      title: 'Bloquear horário', sub: 'O horário bloqueado some do link de agendamento e da agenda', fields, submit: 'Bloquear',
      onSubmit: d => {
        const ok = UI.run(() => DB.salvarBloqueio(Object.assign({ barbeiro_id: meu }, d)), 'Horário bloqueado.');
        if (ok) App.go('agenda', { data: d.data });
        return ok;
      }
    });
  }
  async function removerBloqueio(id) {
    const bl = DB.S.bloqueios.find(x => x.id === id);
    if (!bl) return;
    if (await UI.confirmar(`Remover o bloqueio "<b>${e(bl.motivo)}</b>" de ${e(DB.barbeiro(bl.barbeiro_id).nome)}? O horário volta a ficar livre.`, { title: 'Remover bloqueio', ok: 'Remover' })
      && UI.run(() => DB.excluirBloqueio(id), 'Bloqueio removido.')) App.refresh();
  }

  return { title: 'Agenda', render, novo, detalhe, encaixe, lembretes };
})();

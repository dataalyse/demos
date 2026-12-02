// Agenda: dia (linha do tempo) e semana, pedidos do link, novo horário, concluir e receber
window.Pages = window.Pages || {};
Pages.agenda = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const PX = 1.25; // pixels por minuto na linha do tempo
  let dia = null, vista = 'dia';

  const nomeCurto = c => c.nome.split(' ')[0];
  const quando = d => d === DB.hoje() ? 'hoje' : d === F.addDias(DB.hoje(), 1) ? 'amanhã' : F.dataLonga(d).toLowerCase();
  function msg(tipo, a) {
    const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id), E = DB.S.estudio;
    if (tipo === 'confirmar') return `Oi, ${nomeCurto(c)}! Seu horário está confirmado ✨\n\n${s.nome}\n${F.dataLonga(a.data)} às ${a.hora}\n${E.endereco}\n\nQualquer imprevisto, me avise por aqui. Até lá!\n${E.profissional}`;
    if (tipo === 'lembrete') return `Oi, ${nomeCurto(c)}! Passando para lembrar do seu horário de ${s.nome} ${quando(a.data)} às ${a.hora}. Posso confirmar?`;
    if (tipo === 'recusar') return `Oi, ${nomeCurto(c)}! Infelizmente não vou conseguir atender ${quando(a.data)} às ${a.hora}. Posso te oferecer outro horário?`;
    return '';
  }
  const abrirWhats = (a, tipo) => { const l = UI.whatsLink(DB.cliente(a.cliente_id).whatsapp, msg(tipo, a)); if (l) window.open(l, '_blank'); };

  // ------------------------------------------------------------ página
  function render(root, params) {
    if (params.d) dia = params.d;
    if (!dia) dia = DB.hoje();
    if (params.v) vista = params.v;
    const H = DB.hoje();
    const pend = DB.pedidosPendentes();
    const ini = F.addDias(dia, -((F.parseData(dia).getDay() + 6) % 7)); // segunda-feira
    root.innerHTML = `
      ${pend.length ? `<div class="alert warn ag-pedidos">${icon('link', 18)}<div style="flex:1"><b>${pend.length} pedido(s) de horário pelo link</b> esperando você aceitar.</div><button class="btn sm" id="ver-pedidos">Ver pedidos</button></div>` : ''}
      <div class="ag-top">
        <div class="row">
          <button class="icon-btn" id="ant" aria-label="Anterior">${icon('chevronLeft', 18)}</button>
          <button class="btn sm ${dia === H ? 'on-today' : ''}" id="hoje">Hoje</button>
          <button class="icon-btn" id="prox" aria-label="Próximo">${icon('chevronRight', 18)}</button>
          <div class="ag-title"><b>${vista === 'dia' ? F.dataLonga(dia) : 'Semana de ' + F.data(ini).slice(0, 5) + ' a ' + F.data(F.addDias(ini, 6)).slice(0, 5)}</b></div>
        </div>
        <div class="row">
          <input type="date" class="input ag-date" id="ir" value="${dia}" aria-label="Ir para a data">
          <div class="tabs"><button class="tab ${vista === 'dia' ? 'on' : ''}" data-v="dia">Dia</button><button class="tab ${vista === 'semana' ? 'on' : ''}" data-v="semana">Semana</button></div>
        </div>
      </div>
      <div class="ag-week">${[0, 1, 2, 3, 4, 5, 6].map(i => {
        const d = F.addDias(ini, i), hd = DB.horarioDia(d);
        const n = DB.doDia(d).filter(a => DB.ocupa(a)).length;
        return `<button class="ag-dchip ${d === dia ? 'on' : ''} ${d === H ? 'today' : ''} ${!hd ? 'off' : ''}" data-d="${d}">
          <span class="dw">${F.diaSemanaCurto(d)}</span><span class="dn">${F.parseData(d).getDate()}</span>
          <span class="dots">${!hd ? 'folga' : n ? '<i></i>'.repeat(Math.min(n, 5)) : 'livre'}</span></button>`;
      }).join('')}</div>
      <div id="ag-body"></div>`;
    $('#ant').onclick = () => { dia = F.addDias(dia, vista === 'dia' ? -1 : -7); App.refresh(); };
    $('#prox').onclick = () => { dia = F.addDias(dia, vista === 'dia' ? 1 : 7); App.refresh(); };
    $('#hoje').onclick = () => { dia = DB.hoje(); App.refresh(); };
    $('#ir').onchange = ev => { if (ev.target.value) { dia = ev.target.value; App.refresh(); } };
    $$('[data-v]', root).forEach(b => b.onclick = () => { vista = b.dataset.v; App.refresh(); });
    $$('.ag-dchip', root).forEach(b => b.onclick = () => { dia = b.dataset.d; if (vista === 'semana') vista = 'dia'; App.refresh(); });
    if ($('#ver-pedidos')) $('#ver-pedidos').onclick = pedidos;
    if (vista === 'dia') renderDia($('#ag-body')); else renderSemana($('#ag-body'), ini);
    if (params.pedidos && pend.length) { history.replaceState(null, '', '#/agenda'); setTimeout(pedidos, 50); }
    if (params.novo) { history.replaceState(null, '', '#/agenda'); setTimeout(() => novo({ cliente_id: params.cliente }), 50); }
  }

  function evHTML(a, compacto) {
    const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id);
    return `<div class="ag-ev st-${a.status}" data-id="${a.id}" style="--c:${s.cor}">
      <div class="ev-h"><b>${a.hora} – ${F.hm(DB.fim(a))}</b>${UI.badge(a.status)}</div>
      <div class="ev-n">${e(compacto ? nomeCurto(c) : c.nome)}</div>
      <div class="ev-s">${e(s.nome)} · ${F.moeda(a.status === 'concluido' ? a.total : a.preco)}</div></div>`;
  }

  function renderDia(el) {
    const hd = DB.horarioDia(dia);
    const ags = DB.doDia(dia).filter(a => !['recusado'].includes(a.status));
    const vivos = ags.filter(DB.ocupa);
    const previsto = vivos.reduce((s, a) => s + (a.status === 'concluido' ? a.total : a.preco), 0);
    const recebido = ags.filter(a => a.status === 'concluido').reduce((s, a) => s + a.total, 0);
    const livres = DB.horariosLivres(dia, 60);
    const bloq = DB.S.bloqueios.find(b => b.data === dia);
    let linha = '';
    if (hd) {
      const ini = Math.min(hd.abre, ...ags.map(a => F.min(a.hora))), fimDia = Math.max(hd.fecha, ...ags.map(DB.fim));
      const alt = (fimDia - ini) * PX;
      let horas = '', grade = '';
      for (let t = ini; t <= fimDia; t += 30) {
        const y = (t - ini) * PX;
        if (t % 60 === 0) horas += `<span style="top:${y}px">${F.hm(t)}</span>`;
        grade += `<i class="${t % 60 ? 'meia' : ''}" style="top:${y}px"></i>`;
      }
      const evs = ags.map(a => {
        const top = (F.min(a.hora) - ini) * PX, h = Math.max(34, a.duracao * PX - 3);
        // atendimentos cancelados/faltas ficam "apagados" e não ocupam a largura toda
        return `<div class="ag-pos ${DB.ocupa(a) ? '' : 'ghost'}" style="top:${top}px;height:${h}px">${evHTML(a)}</div>`;
      }).join('');
      const now = dia === DB.hoje() && DB.agoraMin() >= ini && DB.agoraMin() <= fimDia ? `<div class="ag-now" style="top:${(DB.agoraMin() - ini) * PX}px"><span>${F.hm(DB.agoraMin())}</span></div>` : '';
      linha = `<div class="ag-line" style="height:${alt + 10}px" data-ini="${ini}"><div class="ag-hours">${horas}</div><div class="ag-col" id="ag-col">${grade}${evs}${now}</div></div>`;
    }
    el.innerHTML = `<div class="ag-wrap">
      <div class="card ag-main">${hd ? linha : `<div class="empty">${icon('heart', 34)}<div><b>${bloq ? 'Dia bloqueado: ' + e(bloq.motivo) : 'Dia de folga'}</b></div><div class="small mt-s">${bloq ? '<button class="btn sm mt-s" id="desbloq">Liberar este dia</button>' : 'Para atender neste dia, ajuste os horários em Configurações.'}</div></div>`}</div>
      <div class="col ag-side">
        <div class="card pad">
          <div class="muted small">Resumo do dia</div>
          <div class="ag-sum"><div><span>Atendimentos</span><b>${vivos.length}</b></div><div><span>Previsto</span><b>${F.moeda(previsto)}</b></div><div><span>Recebido</span><b>${F.moeda(recebido)}</b></div></div>
        </div>
        ${hd ? `<div class="card pad ${livres.length ? '' : 'no-free'}">
          <div class="row between"><b>Horários livres</b><span class="xs muted">para 1 hora</span></div>
          <div class="ag-free">${livres.length ? livres.map(h => `<button class="chip" data-livre="${h}">${h}</button>`).join('') : '<span class="muted small">Dia cheio ou já encerrado.</span>'}</div>
          ${livres.length ? `<button class="btn sm block mt" id="copiar-livres">${icon('copy', 15)} Copiar para o WhatsApp / stories</button>` : ''}
        </div>` : ''}
      </div></div>`;
    $$('.ag-ev', el).forEach(x => x.onclick = ev => { ev.stopPropagation(); abrir(x.dataset.id); });
    $$('[data-livre]', el).forEach(b => b.onclick = () => novo({ data: dia, hora: b.dataset.livre }));
    if ($('#desbloq')) $('#desbloq').onclick = () => { DB.desbloquearDia(dia); UI.toast('Dia liberado na agenda.'); App.refresh(); };
    if ($('#copiar-livres')) $('#copiar-livres').onclick = () => UI.copiar(`Horários livres ${quando(dia)} (${F.data(dia).slice(0, 5)}) ✨\n${livres.filter((h, i) => i === 0 || F.min(h) - F.min(livres[i - 1]) >= 60).join(' · ')}\n\nAgende pelo link ou me chame aqui!`, 'Copiado! É só colar no WhatsApp ou nos stories.');
    const col = $('#ag-col');
    if (col) col.onclick = ev => {
      if (ev.target.closest('.ag-ev')) return;
      const ini = +$('.ag-line').dataset.ini;
      const t = ini + Math.floor((ev.offsetY / PX) / 30) * 30;
      novo({ data: dia, hora: F.hm(t) });
    };
  }

  function renderSemana(el, ini) {
    el.innerHTML = `<div class="ag-semana">${[0, 1, 2, 3, 4, 5, 6].map(i => {
      const d = F.addDias(ini, i), hd = DB.horarioDia(d);
      const ags = DB.doDia(d).filter(a => a.status !== 'recusado');
      const tot = ags.filter(DB.ocupa).reduce((s, a) => s + (a.status === 'concluido' ? a.total : a.preco), 0);
      return `<div class="card ag-sday ${d === DB.hoje() ? 'today' : ''}">
        <div class="ag-sday-h" data-d="${d}"><b>${F.diaSemanaCurto(d)} ${F.data(d).slice(0, 5)}</b><span>${hd ? F.moeda(tot) : 'folga'}</span></div>
        <div class="ag-sday-b">${ags.length ? ags.map(a => evHTML(a, true)).join('') : `<div class="muted xs" style="padding:8px 4px">${hd ? 'Nenhum horário' : 'Fechado'}</div>`}</div></div>`;
    }).join('')}</div>`;
    $$('.ag-ev', el).forEach(x => x.onclick = () => abrir(x.dataset.id));
    $$('.ag-sday-h', el).forEach(x => x.onclick = () => { dia = x.dataset.d; vista = 'dia'; App.refresh(); });
  }

  // ------------------------------------------------------------ detalhes do horário
  function abrir(id) {
    const a = DB.agendamento(id); if (!a) return;
    const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id), st = DB.statsCliente(c.id);
    const futuro = a.data > DB.hoje() || (a.data === DB.hoje() && DB.fim(a) > DB.agoraMin());
    const vivo = ['solicitado', 'agendado', 'confirmado'].includes(a.status);
    const m = UI.modal({
      title: c.nome, sub: `${F.dataLonga(a.data)} · ${a.hora} às ${F.hm(DB.fim(a))}`,
      body: `<div class="ag-det">
        <div class="row between"><div class="row"><span class="ag-cor" style="--c:${s.cor}"></span><b>${e(s.nome)}</b></div>${UI.badge(a.status)}</div>
        <div class="stat-row mt">
          <div class="stat"><div class="l">${a.status === 'concluido' ? 'Recebido' : 'Valor'}</div><div class="v">${F.moeda(a.status === 'concluido' ? a.total : a.preco)}</div></div>
          <div class="stat"><div class="l">Duração</div><div class="v">${F.duracao(a.duracao)}</div></div>
          <div class="stat"><div class="l">Visitas dela</div><div class="v">${st.visitas}</div></div>
        </div>
        ${a.status === 'concluido' ? `<div class="small muted mt">Pago no ${F.forma(a.forma)}${a.extra ? ` · adicional de ${F.moeda(a.extra)}` : ''}${a.desconto ? ` · desconto de ${F.moeda(a.desconto)}` : ''} · material usado ${F.moeda(a.custo)} · sobrou <b>${F.moeda(a.total - a.custo)}</b></div>` : ''}
        ${a.obs ? `<div class="alert info mt">${icon('message', 16)}<div>${e(a.obs)}</div></div>` : ''}
        ${c.obs ? `<div class="small mt"><span class="muted">Sobre ela:</span> ${e(c.obs)}</div>` : ''}
        <div class="small muted mt">${c.whatsapp ? F.whats(c.whatsapp) : 'sem WhatsApp'} · veio por ${{ link: 'link de agendamento', whatsapp: 'WhatsApp', instagram: 'Instagram', indicacao: 'indicação' }[a.origem] || a.origem}${st.faltas ? ` · <b class="txt-danger">${st.faltas} falta(s)</b>` : ''}</div>
        ${vivo && DB.precisaAnamnese(c.id, s.id) ? `<div class="alert err mt">${icon('doc', 16)}<div style="flex:1"><b>Ficha de anamnese ${c.anamnese ? 'vencida' : 'pendente'}.</b> Preencha antes de começar o ${e(s.nome.toLowerCase())}.</div><button class="btn sm" data-a="anam">Preencher</button></div>` : ''}
        ${a.status === 'solicitado' ? `<div class="alert warn mt">${icon('link', 16)}<div>Pedido feito pela cliente no link. Aceite para confirmar o horário.</div></div>` : ''}
      </div>`,
      footer: a.status === 'solicitado'
        ? `<button class="btn danger left" data-a="recusar">Recusar</button><button class="btn primary" data-a="aceitar">${icon('check', 16)} Aceitar e avisar</button>`
        : vivo ? `<div class="left row wrap" style="gap:6px"><button class="btn sm ghost" data-a="faltou">Faltou</button><button class="btn sm ghost danger" data-a="cancelar">Cancelar</button></div>
            <button class="btn" data-a="editar">${icon('edit', 15)} Remarcar</button>
            ${futuro ? `<button class="btn" data-a="whats">${icon('message', 15)} ${a.status === 'confirmado' ? 'Lembrete' : 'Confirmar'}</button>` : ''}
            <button class="btn primary" data-a="concluir">${icon('check', 16)} Concluir e receber</button>`
          : `<button class="btn" data-a="cliente">Ver cliente</button>${a.status !== 'concluido' ? '<button class="btn" data-a="reabrir">Voltar para agendado</button>' : ''}<button class="btn primary" data-close>Fechar</button>`
    });
    const act = (k, fn) => { const b = $(`[data-a="${k}"]`, m.el); if (b) b.onclick = fn; };
    act('aceitar', () => { if (UI.run(() => DB.mudarStatus(id, 'confirmado'), 'Horário confirmado.')) { abrirWhats(a, 'confirmar'); m.close(); App.refresh(); } });
    act('recusar', async () => { if (await UI.confirmar('Recusar esse pedido? O horário fica livre de novo.', { ok: 'Recusar', danger: true })) { DB.mudarStatus(id, 'recusado'); abrirWhats(a, 'recusar'); m.close(); App.refresh(); } });
    act('whats', () => {
      if (a.status === 'agendado') { DB.mudarStatus(id, 'confirmado'); abrirWhats(a, 'confirmar'); UI.toast('Marcado como confirmado.'); }
      else abrirWhats(a, 'lembrete');
      m.close(); App.refresh();
    });
    act('faltou', async () => { if (await UI.confirmar(`Marcar que ${nomeCurto(c)} faltou?`, { ok: 'Faltou' })) { DB.mudarStatus(id, 'faltou'); m.close(); App.refresh(); } });
    act('cancelar', async () => { if (await UI.confirmar('Cancelar esse horário? Ele fica livre na agenda.', { ok: 'Cancelar horário', danger: true })) { DB.mudarStatus(id, 'cancelado'); UI.toast('Horário cancelado.'); m.close(); App.refresh(); } });
    act('editar', () => { m.close(); novo({ id }); });
    act('concluir', () => { m.close(); concluir(id); });
    act('reabrir', () => { DB.mudarStatus(id, 'agendado'); m.close(); App.refresh(); });
    act('cliente', () => { m.close(); App.go('clientes', { id: c.id }); });
    act('anam', () => { m.close(); Pages.clientes.anamnese(c.id, () => { App.refresh(); abrir(id); }); });
  }

  // ------------------------------------------------------------ novo / remarcar
  function novo(pre = {}) {
    const ed = pre.id ? DB.agendamento(pre.id) : null;
    let cli = ed ? { id: ed.cliente_id } : pre.cliente_id ? { id: pre.cliente_id } : null;
    const servs = DB.servicosAtivos();
    let sid = ed ? ed.servico_id : servs[0].id;
    let data = ed ? ed.data : pre.data || (dia && dia >= DB.hoje() ? dia : DB.hoje());
    let hora = ed ? ed.hora : pre.hora || '';
    const m = UI.modal({
      title: ed ? 'Remarcar horário' : 'Novo horário', size: '',
      body: `<div class="col" style="gap:14px">
        ${ed ? `<div class="cli-card"><span class="avatar">${F.iniciais(DB.cliente(ed.cliente_id).nome)}</span><div class="li-main"><b>${e(DB.cliente(ed.cliente_id).nome)}</b></div></div>` : `<div class="field"><label>Cliente</label><div id="pk"></div></div>`}
        <div class="field"><label>Serviço</label><div class="serv-pick">${servs.map(s => `<button type="button" class="serv-opt ${s.id === sid ? 'on' : ''}" data-s="${s.id}" style="--c:${s.cor}"><b>${e(s.nome)}</b><span>${F.moeda(s.preco)} · ${F.duracao(s.duracao)}</span></button>`).join('')}</div></div>
        <div class="form-grid">
          <div class="field"><label for="n-data">Dia</label><input type="date" class="input" id="n-data" value="${data}"></div>
          <div class="field"><label for="n-preco">Valor (R$)</label><input class="input num" id="n-preco" inputmode="decimal"></div>
        </div>
        <div class="field"><label>Horário</label><div class="ag-free" id="n-horas"></div><div class="hint" id="n-hint"></div></div>
        <div class="field"><label for="n-obs">Observação (opcional)</label><input class="input" id="n-obs" placeholder="Ex.: quer fazer o buço junto" value="${e(ed ? ed.obs : '')}"></div>
      </div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="n-ok">${icon('check', 16)} ${ed ? 'Salvar' : 'Agendar'}</button>`
    });
    if (!ed) UI.clientePicker($('#pk', m.el), { id: cli && cli.id, onChange: v => { cli = v; } });
    const precoInp = $('#n-preco', m.el);
    const setPreco = () => { const s = DB.servico(sid); precoInp.value = F.num(ed && ed.servico_id === sid ? ed.preco : s.preco, 2); };
    const horas = () => {
      const s = DB.servico(sid);
      const livres = DB.horariosLivres(data, s.duracao, { ignorarId: ed && ed.id });
      if (ed && ed.data === data && !livres.includes(ed.hora)) livres.unshift(ed.hora);
      if (hora && !livres.includes(hora)) hora = '';
      if (!hora && pre.hora && livres.includes(pre.hora)) hora = pre.hora;
      const hd = DB.horarioDia(data);
      $('#n-horas', m.el).innerHTML = livres.length ? livres.map(h => `<button type="button" class="chip ${h === hora ? 'on' : ''}" data-h="${h}">${h}</button>`).join('')
        : `<span class="muted small">${!hd ? 'Agenda fechada nesse dia.' : data < DB.hoje() ? 'Essa data já passou.' : 'Sem horário livre para esse serviço nesse dia.'}</span>`;
      $('#n-hint', m.el).textContent = hd ? `Atendimento das ${F.hm(hd.abre)} às ${F.hm(hd.fecha)} · ${s.nome} leva ${F.duracao(s.duracao)}` : '';
      $$('[data-h]', m.el).forEach(b => b.onclick = () => { hora = b.dataset.h; horas(); });
    };
    $$('.serv-opt', m.el).forEach(b => b.onclick = () => { sid = b.dataset.s; $$('.serv-opt', m.el).forEach(x => x.classList.toggle('on', x === b)); setPreco(); horas(); });
    $('#n-data', m.el).onchange = ev => { data = ev.target.value; horas(); };
    setPreco(); horas();
    $('#n-ok', m.el).onclick = () => {
      if (!ed && !cli) return UI.toast('Escolha ou cadastre a cliente.', 'err');
      if (!hora) return UI.toast('Escolha um horário livre.', 'err');
      const r = UI.run(() => {
        let cid = ed ? ed.cliente_id : cli.id;
        const base = { servico_id: sid, data, hora, preco: F.parseNum(precoInp.value), obs: $('#n-obs', m.el).value.trim() };
        if (ed) return DB.editarAgendamento(ed.id, base);
        if (!cid) { if (!cli.novo || !String(cli.novo.nome || '').trim()) throw new DB.ErroNegocio('Digite o nome da cliente.'); cid = DB.salvarCliente({ nome: cli.novo.nome, whatsapp: cli.novo.whatsapp, origem: 'whatsapp' }).id; }
        return DB.criarAgendamento(Object.assign(base, { cliente_id: cid, status: 'agendado' }));
      }, ed ? 'Horário remarcado.' : 'Horário agendado!');
      if (r) { m.close(); dia = data; if (App.atual.id === 'agenda') App.refresh(); else App.go('agenda', { d: data }); setTimeout(() => abrir(r.id), 120); }
    };
  }

  // ------------------------------------------------------------ concluir e receber
  function concluir(id) {
    const a = DB.agendamento(id), c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id);
    let forma = 'pix';
    const m = UI.modal({
      title: 'Concluir e receber', sub: `${e(c.nome)} · ${e(s.nome)}`,
      body: `<div class="form-grid g3">
          <div class="field"><label>Serviço</label><input class="input num" id="c-base" value="${F.num(a.preco, 2)}" inputmode="decimal"></div>
          <div class="field"><label>Adicional (buço...)</label><input class="input num" id="c-extra" placeholder="0,00" inputmode="decimal"></div>
          <div class="field"><label>Desconto</label><input class="input num" id="c-desc" placeholder="0,00" inputmode="decimal"></div>
        </div>
        <div class="field mt"><label>Como ela pagou?</label><div class="pay-forms f4">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<button type="button" class="pay-btn ${f === forma ? 'on' : ''}" data-f="${f}">${icon(UI.FORMA_ICON[f], 20)}${F.forma(f)}</button>`).join('')}</div></div>
        <div class="conc-tot mt"><div><span class="muted small">Total</span><b id="c-tot"></b></div><div class="r"><span class="muted small">Material usado</span><div id="c-custo">${F.moeda(DB.custoServico(s))}</div><span class="muted small">Sobra pra você</span><div id="c-sobra" class="strong"></div></div></div>`,
      footer: `<button class="btn" data-close>Voltar</button><button class="btn primary" id="c-ok">${icon('check', 16)} Concluir</button>`
    });
    const v = sel => { const x = F.parseNum($(sel, m.el).value); return isNaN(x) ? 0 : x; };
    const tot = () => v('#c-base') + v('#c-extra') - v('#c-desc');
    const upd = () => { $('#c-tot', m.el).textContent = F.moeda(tot()); $('#c-sobra', m.el).textContent = F.moeda(tot() - DB.custoServico(s)); };
    $$('input', m.el).forEach(i => i.oninput = upd); upd();
    $$('[data-f]', m.el).forEach(b => b.onclick = () => { forma = b.dataset.f; $$('[data-f]', m.el).forEach(x => x.classList.toggle('on', x === b)); });
    $('#c-ok', m.el).onclick = () => {
      if (UI.run(() => { a.preco = F.r2(v('#c-base')); return DB.concluir(id, { forma, extra: v('#c-extra'), desconto: v('#c-desc') }); }, `Atendimento concluído · ${F.moeda(tot())} no ${F.forma(forma)}.`)) { m.close(); App.refresh(); }
    };
  }

  // ------------------------------------------------------------ pedidos do link
  function pedidos() {
    const lista = DB.pedidosPendentes();
    const m = UI.modal({
      title: 'Pedidos pelo link', sub: 'Clientes que escolheram um horário sozinhas',
      body: lista.length ? `<div class="list">${lista.map(a => {
        const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id);
        return `<div class="li" style="padding:12px 0"><span class="avatar">${F.iniciais(c.nome)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${e(s.nome)} · ${F.dataLonga(a.data)} às ${a.hora}${a.obs ? ' · “' + e(a.obs) + '”' : ''}</span></div>
          <button class="btn sm ghost danger" data-r="${a.id}">Recusar</button><button class="btn sm primary" data-ok="${a.id}">Aceitar</button></div>`;
      }).join('')}</div>` : UI.empty('Nenhum pedido esperando.', 'check'),
      footer: '<button class="btn" data-close>Fechar</button>'
    });
    $$('[data-ok]', m.el).forEach(b => b.onclick = () => { const a = DB.agendamento(b.dataset.ok); DB.mudarStatus(a.id, 'confirmado'); abrirWhats(a, 'confirmar'); UI.toast('Confirmado! A mensagem abriu no WhatsApp.'); m.close(); App.refresh(); if (DB.pedidosPendentes().length) setTimeout(pedidos, 100); });
    $$('[data-r]', m.el).forEach(b => b.onclick = () => { const a = DB.agendamento(b.dataset.r); DB.mudarStatus(a.id, 'recusado'); abrirWhats(a, 'recusar'); m.close(); App.refresh(); });
  }

  return { title: 'Agenda', render, novo, abrir, concluir, pedidos, msg };
})();

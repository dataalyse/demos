// Painel: resumo do mês (com filtro e comparação), meta, hoje, serviços, clientes que pedem atenção
window.Pages = window.Pages || {};
Pages.painel = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let mes = null, vista = 'hoje';
  // No painel, os gráficos usam as cores da Datalyse
  const DLC = ['#4f3ef7', '#d92484', '#a43fd0', '#2c4bd8', '#8f84f9', '#f0a6cf', '#6b5cff'];
  const corServ = id => DLC[DB.S.servicos.findIndex(s => s.id === id) % DLC.length];

  function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
  function delta(a, b, inverso) {
    if (!b) return '<span class="muted">sem comparação</span>';
    const p = (a - b) / b * 100, up = p >= 0;
    return `<span class="${up !== !!inverso ? 'trend-up' : 'trend-down'}">${up ? '▲' : '▼'} ${F.num(Math.abs(p), 0)}%</span> <span class="muted">vs ${F.mesAno(F.addMeses(mes + '-01', -1).slice(0, 7)).split(' ')[0].toLowerCase()}</span>`;
  }

  function renderMes(root) {
    const H = DB.hoje(), mesAtual = DB.mesDe(H);
    if (!mes) mes = mesAtual;
    const meses = [5, 4, 3, 2, 1, 0].map(k => F.addMeses(mesAtual + '-01', -k).slice(0, 7));
    const r = DB.resumoMes(mes);
    // mês anterior no mesmo período (se for o mês atual, compara até o mesmo dia)
    const antMes = F.addMeses(mes + '-01', -1).slice(0, 7);
    const { de: ad, ate: aa } = DB.limitesMes(antMes);
    const ant = mes === mesAtual ? DB.resumo(ad, F.addDias(ad, F.diasEntre(mes + '-01', H))) : DB.resumo(ad, aa);
    // começo do mês: poucos dias para comparar, então não compara
    if (mes === mesAtual && F.diasEntre(mes + '-01', H) < 7) { ant.fat = 0; ant.atend = 0; ant.ticket = 0; ant.clientes = 0; }
    const mt = DB.meta(mes);
    const atual = mes === mesAtual;
    const E = DB.S.estudio;
    const hojeAg = DB.doDia(H).filter(a => DB.ocupa(a) && a.status !== 'solicitado');
    const prox = hojeAg.find(a => a.status !== 'concluido' && DB.fim(a) > DB.agoraMin());
    const manut = DB.manutencoes(4);
    const pend = DB.pedidosPendentes();

    // serviços do mês
    const servs = Object.entries(r.porServ).map(([id, v]) => ({ s: DB.servico(id), ...v })).sort((a, b) => b.fat - a.fat);
    // melhores clientes (últimos 6 meses)
    const r6 = DB.resumo(meses[0] + '-01', H);
    const porCli = {}; r6.feitos.forEach(a => { const p = porCli[a.cliente_id] || (porCli[a.cliente_id] = { tot: 0, n: 0 }); p.tot += a.total; p.n++; });
    const top = Object.entries(porCli).map(([id, v]) => ({ c: DB.cliente(id), ...v })).sort((a, b) => b.tot - a.tot).slice(0, 5);
    const aniv = DB.aniversariantes();

    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        <div class="row between wrap" style="gap:12px;align-items:flex-start">
          <div class="dl-top"><img class="ic" src="assets/dl-icon.png" alt=""><img class="wd wd-l" src="assets/dl-word-dark.png" alt="Datalyse"><img class="wd wd-d" src="assets/dl-word.png" alt=""><span class="tag">Painel do mês</span></div>
          <div class="chips pn-meses">${meses.map(m => `<button class="chip ${m === mes ? 'on' : ''}" data-m="${m}">${F.mesAno(m).split(' ')[0].slice(0, 3)}${m === mesAtual ? ' · atual' : ''}</button>`).join('')}</div>
        </div>
        <div class="dl-tit">${titulo(r, ant, mt, atual)}</div>
        <div class="dl-sub">${saudacao()}, ${e(E.profissional)}. ${DB.horarioDia(H) ? (hojeAg.length ? `Hoje são <b>${hojeAg.length} atendimento(s)</b>${prox ? `, a próxima é <b>${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])}</b> às <b>${prox.hora}</b>` : ', todos já concluídos'}.` : 'Hoje a agenda está livre.') : 'Hoje é dia de folga.'}
          ${pend.length ? ` <a href="#/agenda?pedidos=1" class="pn-pill">${pend.length} pedido(s) pelo link</a>` : ''}</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Meta do mês</small><b>${F.num(mt.pct, 0)}%</b><em class="o">${mt.pct >= 100 ? 'meta batida' : 'faltam ' + F.moeda(mt.falta)}</em></div>
          <div class="dl-st"><small>Clientes atendidas</small><b>${r.clientes}</b><em class="${r.clientes >= ant.clientes ? 'up' : 'down'}">${ant.clientes ? (r.clientes >= ant.clientes ? '▲ ' : '▼ ') + F.num(Math.abs((r.clientes - ant.clientes) / ant.clientes * 100), 0) + '% vs mês anterior' : ''}</em></div>
          <div class="dl-st"><small>Serviço que mais rendeu</small><b class="ellipsis" style="display:block">${servs[0] ? e(servs[0].s.nome.replace(' do alongamento', '')) : '—'}</b><em class="o">${servs[0] ? F.moeda(servs[0].fat - servs[0].custo) + ' de sobra' : ''}</em></div>
        </div>
      </div>

      <div class="grid pn-kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('wallet', 16)}</span>Faturamento</div><div class="kpi-value">${F.moeda(r.fat)}</div><div class="kpi-foot">${delta(r.fat, ant.fat)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('brow', 16)}</span>Atendimentos</div><div class="kpi-value">${r.atend}</div><div class="kpi-foot">${delta(r.atend, ant.atend)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('user', 16)}</span>Valor médio por cliente</div><div class="kpi-value">${F.moeda(r.ticket)}</div><div class="kpi-foot">${delta(r.ticket, ant.ticket)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('heart', 16)}</span>Sobrou no mês</div><div class="kpi-value">${F.moeda(r.sobra)}</div><div class="kpi-foot"><span class="muted">depois de ${F.moeda(r.saidas)} em gastos</span></div></div>
      </div>

      <div class="grid pn-row mt">
        <div class="card pad pn-meta">
          <div class="row between"><div><b>Meta de ${F.mesAno(mes).split(' ')[0].toLowerCase()}</b><div class="muted small">${atual ? `${mt.rest} dia(s) de atendimento até o fim do mês` : 'Mês encerrado'}</div></div><button class="btn sm" id="meta-ed">${icon('edit', 14)} Definir meta</button></div>
          <div class="pn-meta-val"><b>${F.moeda(r.fat)}</b> <span class="muted">de ${F.moeda(mt.meta)}</span></div>
          <div class="pn-prog"><i style="width:${mt.pct}%"></i></div>
          <div class="row between small mt-s"><span><b>${F.num(mt.pct, 0)}%</b> da meta</span><span class="muted">${mt.pct >= 100 ? 'Meta batida! 🎉' : atual ? `Faltam <b>${F.moeda(mt.falta)}</b>` : `Ficaram faltando ${F.moeda(mt.falta)}`}</span></div>
          ${atual && mt.falta > 0 ? `<div class="pn-meta-dia">${icon('target', 18)}<div>Para bater, fature cerca de <b>${F.moeda(mt.porDia)}</b> por dia, mais ou menos <b>${Math.max(1, Math.ceil(mt.porDia / (r.ticket || 100)))} cliente(s)</b> por dia.</div></div>` : ''}
        </div>
        <div class="card">
          <div class="card-h"><h3>Melhores dias da semana</h3><span class="sub" style="margin-left:auto">faturamento no mês</span></div>
          <div class="card-b flush">${diasSemanaHTML(r)}</div>
        </div>
      </div>

      <div class="grid pn-row2 mt">
        <div class="card"><div class="card-h"><h3>Faturamento dia a dia</h3><span class="sub" style="margin-left:auto">${F.mesAno(mes)}</span></div><div class="card-b"><div id="pn-dias"></div></div></div>
        <div class="card"><div class="card-h"><h3>O que mais saiu</h3><span class="sub" style="margin-left:auto">e quanto sobra de cada</span></div>
          <div class="card-b">${servs.length ? `<div class="pn-donut">${UI.donut(servs.map(x => ({ label: x.s.nome, value: x.fat, color: corServ(x.s.id) })), { size: 132, thick: 18, center: r.atend + ' atend.' })}
            <div class="pn-leg">${servs.map(x => `<div><i style="background:${corServ(x.s.id)}"></i><span class="ellipsis">${e(x.s.nome)}</span><b>${x.qtd}×</b></div>`).join('')}</div></div>
            <div class="pn-sobra">${servs.map(x => `<div><span class="ellipsis">${e(x.s.nome)}</span><span class="muted">${F.moeda(x.fat)} − ${F.moeda(x.custo)} material</span><b>${F.moeda(x.fat - x.custo)}</b></div>`).join('')}</div>` : UI.empty('Nenhum atendimento concluído nesse mês.')}</div>
        </div>
      </div>

      <div class="grid pn-row3 mt">
        <div class="card"><div class="card-h"><h3>Manutenção e retoque</h3><span class="sub" style="margin-left:auto">sem horário marcado</span></div>
          <div class="card-b flush">${manutHTML(manut)}</div></div>
        <div class="card"><div class="card-h"><h3>Clientes que mais valem</h3><span class="sub" style="margin-left:auto">últimos 6 meses</span></div>
          <div class="card-b flush"><div class="list">${top.map((x, i) => `<div class="li click" data-c="${x.c.id}"><span class="pn-rank">${i + 1}</span><div class="li-main"><b>${e(x.c.nome)}</b><span>${x.n} visitas · média ${F.moeda(x.tot / x.n)}</span></div><b>${F.moeda(x.tot)}</b></div>`).join('')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Aniversariantes do mês</h3></div>
          <div class="card-b flush">${aniv.length ? `<div class="list">${aniv.slice(0, 6).map(c => `<div class="li"><span class="li-ico tone-warn">${icon('gift', 16)}</span><div class="li-main"><b>${e(c.nome)}</b><span>dia ${c.aniversario.slice(8)}</span></div><button class="btn sm" data-wa="${c.id}" title="Mandar parabéns">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Nenhuma aniversariante este mês.', 'gift')}</div></div>
      </div>
      <div class="dl-sign">Painel inteligente por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>`;

    // gráfico dia a dia
    const { de, ate } = DB.limitesMes(mes);
    const dados = [];
    for (let d = de; d <= ate; d = F.addDias(d, 1)) {
      const v = r.feitos.filter(a => a.data === d).reduce((s, a) => s + a.total, 0);
      dados.push({ label: String(F.parseData(d).getDate()), value: d > H ? 0 : v, highlight: d === H, sub: F.diaSemanaCurto(d) + ' ' + F.data(d).slice(0, 5) });
    }
    UI.barChart($('#pn-dias'), dados, { height: 220 });

    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = b.dataset.m; App.refresh(); });
    $('#meta-ed').onclick = () => UI.form({ title: 'Meta do mês', sub: 'Quanto você quer faturar por mês?', fields: [{ name: 'v', label: 'Meta (R$)', type: 'money', value: E.meta, autofocus: true }], cols: 1,
      onSubmit: d => UI.run(() => DB.definirMeta(d.v), 'Meta atualizada.') && (App.refresh(), true) });
    $$('[data-wm]', root).forEach(b => b.onclick = () => {
      const c = DB.cliente(b.dataset.wm), n = c.nome.split(' ')[0];
      const txt = b.dataset.tipo === 'retoque' ? `Oi, ${n}! Passando para lembrar do retoque da sua micropigmentação ✨ Ele é importante para o resultado ficar perfeito e deve ser feito entre 30 e 45 dias depois. Quer que eu reserve um horário pra você?`
        : `Oi, ${n}! Já está chegando a hora da manutenção da sua sobrancelha ✨ Quer que eu reserve um horário pra você?`;
      window.open(UI.whatsLink(c.whatsapp, txt), '_blank');
    });
    $$('[data-wa]', root).forEach(b => b.onclick = () => {
      const c = DB.cliente(b.dataset.wa);
      window.open(UI.whatsLink(c.whatsapp, `Feliz aniversário, ${c.nome.split(' ')[0]}! 🎉 Que seu dia seja lindo. Tenho um mimo para você no seu próximo horário, é só me chamar!`), '_blank');
    });
    $$('[data-c]', root).forEach(x => x.onclick = () => App.go('clientes', { id: x.dataset.c }));
    $$('[data-ag]', root).forEach(x => x.onclick = () => Pages.agenda.abrir(x.dataset.ag));
  }

  const assinatura = '<div class="dl-sign">Painel inteligente por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>';
  function cabecalho() {
    return `<div class="pn-head">
      <div class="pn-seg" role="tablist" aria-label="Período do painel">
        <button role="tab" class="${vista === 'hoje' ? 'on' : ''}" data-v="hoje">${icon('clock', 16)} Hoje</button>
        <button role="tab" class="${vista === 'mes' ? 'on' : ''}" data-v="mes">${icon('calendar', 16)} Mês</button>
      </div>
      <span class="pn-live"><i></i>Dados em tempo real</span></div>`;
  }
  function render(root) {
    if (vista === 'hoje') renderHoje(root); else renderMes(root);
    $$('[data-v]', root).forEach(b => b.onclick = () => { vista = b.dataset.v; App.refresh(); });
  }
  const dlTop = tag => `<div class="dl-top"><img class="ic" src="assets/dl-icon.png" alt=""><img class="wd wd-l" src="assets/dl-word-dark.png" alt="Datalyse"><img class="wd wd-d" src="assets/dl-word.png" alt=""><span class="tag">${tag}</span></div>`;

  // ============================================================ HOJE
  function renderHoje(root) {
    const H = DB.hoje(), E = DB.S.estudio, hd = DB.horarioDia(H);
    const ags = DB.doDia(H).filter(a => DB.ocupa(a) && a.status !== 'solicitado');
    const feitos = ags.filter(a => a.status === 'concluido');
    const previsto = ags.reduce((t, a) => t + (a.status === 'concluido' ? a.total : a.preco), 0);
    const recebido = feitos.reduce((t, a) => t + a.total, 0);
    const prox = ags.find(a => a.status !== 'concluido' && DB.fim(a) > DB.agoraMin());
    const livres = hd ? DB.horariosLivres(H, 60) : [];
    // meta de hoje = o que falta da meta do mês (antes de hoje) dividido pelos dias de atendimento que restam, contando hoje
    const rm = DB.resumoMes(DB.mesDe(H));
    const { ate } = DB.limitesMes(DB.mesDe(H));
    let dias = 0; for (let d = H; d <= ate; d = F.addDias(d, 1)) if (DB.horarioDia(d)) dias++;
    const metaDia = hd && dias ? Math.max(0, (E.meta - (rm.fat - recebido)) / dias) : 0;
    const pctDia = metaDia ? Math.min(100, recebido / metaDia * 100) : 100;
    let amanha = F.addDias(H, 1); for (let k = 0; k < 7 && !DB.horarioDia(amanha); k++) amanha = F.addDias(amanha, 1);
    const agsAm = DB.doDia(amanha).filter(a => DB.ocupa(a) && a.status !== 'solicitado');
    const pend = DB.pedidosPendentes();
    const manut = DB.manutencoes(4);
    const mm = H.slice(5, 7), dd = +H.slice(8);
    const anivSemana = DB.aniversariantes().filter(c => { const x = +c.aniversario.slice(8); return x >= dd && x <= dd + 7; });

    const tit = !hd ? 'Hoje é dia de <span class="g">folga</span>. Bom descanso!'
      : ags.length ? `Hoje são <span class="g">${ags.length} atendimento(s)</span> e <span class="g">${F.moeda(previsto)}</span> previstos.`
      : 'Hoje a agenda está <span class="g">livre</span>.';
    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        ${dlTop('Painel do dia')}
        <div class="dl-tit">${tit}</div>
        <div class="dl-sub">${saudacao()}, ${e(E.profissional)}. ${prox ? `A próxima é <b>${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])}</b> às <b>${prox.hora}</b>.` : ags.length ? 'Todos os atendimentos de hoje já foram concluídos.' : ''}
          ${pend.length ? ` <a href="#/agenda?pedidos=1" class="pn-pill">${pend.length} pedido(s) pelo link</a>` : ''}</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Recebido hoje</small><b>${F.moeda(recebido)}</b><em class="o">${feitos.length} de ${ags.length} concluído(s)</em></div>
          <div class="dl-st"><small>Meta de hoje</small><b>${hd ? F.num(pctDia, 0) + '%' : '—'}</b><em class="o">${hd ? (pctDia >= 100 ? 'meta do dia batida' : 'de ' + F.moeda(metaDia)) : 'dia de folga'}</em></div>
          <div class="dl-st"><small>Horários livres</small><b>${livres.length}</b><em class="o">${livres.length ? 'a partir das ' + livres[0] : hd ? 'dia cheio' : '—'}</em></div>
        </div>
      </div>

      <div class="grid pn-row">
        <div class="card">
          <div class="card-h"><h3>Agenda de hoje</h3><span class="sub" style="margin-left:auto"><a href="#/agenda">Abrir agenda ›</a></span></div>
          <div class="card-b flush">${hojeHTML(ags)}</div>
        </div>
        <div class="col" style="gap:16px">
          <div class="card pad pn-meta">
            <div class="row between"><div><b>Meta de hoje</b><div class="muted small">Para a meta do mês de ${F.moeda(E.meta)}</div></div><b class="pn-big">${hd ? F.num(pctDia, 0) + '%' : '—'}</b></div>
            <div class="pn-prog mt"><i style="width:${hd ? pctDia : 0}%"></i></div>
            <div class="row between small mt-s"><span>Recebido <b>${F.moeda(recebido)}</b></span><span class="muted">${hd ? (pctDia >= 100 ? 'Meta do dia batida! 🎉' : `Faltam <b>${F.moeda(Math.max(0, metaDia - recebido))}</b>`) : 'Dia de folga'}</span></div>
          </div>
          <div class="card pad">
            <div class="row between"><b>Horários livres hoje</b><span class="xs muted">para 1 hora</span></div>
            <div class="ag-free">${livres.length ? livres.map(h => `<button class="chip" data-livre="${h}">${h}</button>`).join('') : `<span class="muted small">${hd ? 'Dia cheio ou já encerrado.' : 'Agenda fechada hoje.'}</span>`}</div>
            ${livres.length ? `<button class="btn sm block mt" id="copiar-livres">${icon('copy', 15)} Copiar para o WhatsApp / stories</button>` : ''}
          </div>
        </div>
      </div>

      <div class="grid pn-row3 mt">
        <div class="card"><div class="card-h"><h3>${amanha === F.addDias(H, 1) ? 'Amanhã' : F.dataLonga(amanha).split(',')[0]}</h3><span class="sub" style="margin-left:auto">${agsAm.length} horário(s)</span></div>
          <div class="card-b flush">${agsAm.length ? `<div class="list">${agsAm.map(a => { const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id);
            return `<div class="li"><span class="pn-hora">${a.hora}</span><div class="li-main click" data-ag="${a.id}"><b>${e(c.nome)}</b><span>${e(s.nome)} · ${a.status === 'confirmado' ? 'confirmada' : 'falta confirmar'}</span></div><button class="btn sm" data-lembrar="${a.id}" title="Mandar lembrete">${icon('message', 15)}</button></div>`; }).join('')}</div>` : UI.empty('Nenhum horário marcado.', 'calendar')}</div></div>
        <div class="card"><div class="card-h"><h3>Manutenção e retoque</h3><span class="sub" style="margin-left:auto">sem horário marcado</span></div>
          <div class="card-b flush">${manutHTML(manut)}</div></div>
        <div class="card"><div class="card-h"><h3>Aniversários da semana</h3></div>
          <div class="card-b flush">${anivSemana.length ? `<div class="list">${anivSemana.map(c => `<div class="li"><span class="li-ico tone-warn">${icon('gift', 16)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${+c.aniversario.slice(8) === dd ? 'é hoje! 🎉' : 'dia ' + c.aniversario.slice(8)}</span></div><button class="btn sm" data-wa="${c.id}" title="Mandar parabéns">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Nenhum aniversário nos próximos dias.', 'gift')}</div></div>
      </div>
      ${assinatura}`;
    acoes(root);
    $$('[data-livre]', root).forEach(b => b.onclick = () => Pages.agenda.novo({ data: H, hora: b.dataset.livre }));
    if ($('#copiar-livres')) $('#copiar-livres').onclick = () => UI.copiar(`Horários livres hoje (${F.data(H).slice(0, 5)}) ✨\n${livres.filter((h, i) => i === 0 || F.min(h) - F.min(livres[i - 1]) >= 60).join(' · ')}\n\nAgende pelo link ou me chame aqui!`, 'Copiado! É só colar no WhatsApp ou nos stories.');
    $$('[data-lembrar]', root).forEach(b => b.onclick = () => { const a = DB.agendamento(b.dataset.lembrar); window.open(UI.whatsLink(DB.cliente(a.cliente_id).whatsapp, Pages.agenda.msg('lembrete', a)), '_blank'); });
  }
  function manutHTML(manut) {
    const H = DB.hoje();
    return manut.length ? `<div class="list">${manut.slice(0, 5).map(({ c, st, tipo, data }) => `<div class="li"><span class="avatar">${F.iniciais(c.nome)}</span><div class="li-main"><b>${e(c.nome)}</b>
      <span>${tipo === 'retoque' ? `<span class="tag-ret">Retoque da micro</span> ${data < H ? 'atrasado desde ' : 'até '}${F.data(data).slice(0, 5)}` : `${data < H ? 'venceu em ' : 'vence em '}${F.data(data).slice(0, 5)} · ${e(DB.servico(st.ultima.servico_id).nome)}`}</span></div>
      <button class="btn sm" data-wm="${c.id}" data-tipo="${tipo}" title="Chamar no WhatsApp">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Ninguém com manutenção ou retoque pendente. ✨', 'heart');
  }
  // botões comuns às duas visões
  function acoes(root) {
    $$('[data-wm]', root).forEach(b => b.onclick = () => {
      const c = DB.cliente(b.dataset.wm), n = c.nome.split(' ')[0];
      const txt = b.dataset.tipo === 'retoque' ? `Oi, ${n}! Passando para lembrar do retoque da sua micropigmentação ✨ Ele é importante para o resultado ficar perfeito e deve ser feito entre 30 e 45 dias depois. Quer que eu reserve um horário pra você?`
        : `Oi, ${n}! Já está chegando a hora da manutenção da sua sobrancelha ✨ Quer que eu reserve um horário pra você?`;
      window.open(UI.whatsLink(c.whatsapp, txt), '_blank');
    });
    $$('[data-wa]', root).forEach(b => b.onclick = () => {
      const c = DB.cliente(b.dataset.wa);
      window.open(UI.whatsLink(c.whatsapp, `Feliz aniversário, ${c.nome.split(' ')[0]}! 🎉 Que seu dia seja lindo. Tenho um mimo para você no seu próximo horário, é só me chamar!`), '_blank');
    });
    $$('[data-c]', root).forEach(x => x.onclick = () => App.go('clientes', { id: x.dataset.c }));
    $$('[data-ag]', root).forEach(x => x.onclick = () => Pages.agenda.abrir(x.dataset.ag));
  }

  function titulo(r, ant, mt, atual) {
    const nm = F.mesAno(mes).split(' ')[0];
    if (!ant.fat) return atual && mt.falta > 0 ? `${nm}: <span class="g">${F.moeda(r.fat)}</span> faturados. Faltam <span class="g">${F.moeda(mt.falta)}</span> para a meta.` : `${nm}: <span class="g">${F.moeda(r.fat)}</span> faturados.`;
    const p = (r.fat - ant.fat) / ant.fat * 100;
    const comp = `${nm} está <span class="g">${F.num(Math.abs(p), 0)}% ${p >= 0 ? 'acima' : 'abaixo'}</span> do mês anterior`;
    if (mt.pct >= 100) return comp + '. <span class="g">Meta batida!</span>';
    return atual ? comp + `. Faltam <span class="g">${F.moeda(mt.falta)}</span> para a meta.` : comp + '.';
  }
  function hojeHTML(ags) {
    if (!DB.horarioDia(DB.hoje())) return UI.empty('Dia de folga. Descanse!', 'heart');
    if (!ags.length) return `<div class="empty">${icon('calendar', 32)}<div>Nenhum horário hoje.</div><button class="btn sm mt" onclick="Pages.agenda.novo()">${icon('plus', 14)} Agendar</button></div>`;
    return `<div class="list">${ags.map(a => { const c = DB.cliente(a.cliente_id), s = DB.servico(a.servico_id);
      return `<div class="li click" data-ag="${a.id}"><span class="pn-hora">${a.hora}</span><div class="li-main"><b>${e(c.nome)}</b><span>${e(s.nome)} · ${F.moeda(a.status === 'concluido' ? a.total : a.preco)}</span></div>${UI.badge(a.status)}</div>`; }).join('')}</div>`;
  }
  function diasSemanaHTML(r) {
    const tot = [0, 0, 0, 0, 0, 0, 0]; r.feitos.forEach(a => { tot[F.parseData(a.data).getDay()] += a.total; });
    const max = Math.max(...tot, 1);
    return `<div class="pn-dsem">${[1, 2, 3, 4, 5, 6].map(d => `<div><span>${F.DIAS_LONGOS[d].slice(0, 3)}</span><div class="pn-prog sm"><i style="width:${tot[d] / max * 100}%"></i></div><b>${F.moedaCurta(tot[d])}</b></div>`).join('')}</div>`;
  }

  return { title: 'Painel', render };
})();

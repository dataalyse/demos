// Painel do salão: visões Hoje e Mês, com a identidade da Datalyse (igual aos sistemas de nail designer e sobrancelha)
window.Pages = window.Pages || {};
Pages.painel = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let mes = null, vista = 'hoje';
  const DLC = ['#4f3ef7', '#d92484', '#a43fd0', '#2c4bd8', '#8f84f9', '#f0a6cf', '#6b5cff'];
  const FCOR = { pix: '#4f3ef7', cartao_debito: '#2c4bd8', dinheiro: '#8b5cf6', cartao_credito: '#d92484', fiado: '#f0a6cf', clube: '#a43fd0' };

  function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
  const meta = () => DB.S.loja.meta || 42000;
  const assinatura = '<div class="dl-sign">Painel inteligente por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>';
  const dlTop = tag => `<div class="dl-top"><img class="ic" src="assets/dl-icon.png" alt=""><img class="wd wd-l" src="assets/dl-word-dark.png" alt="Datalyse"><img class="wd wd-d" src="assets/dl-word.png" alt=""><span class="tag">${tag}</span></div>`;
  function cabecalho() {
    return `<div class="pn-head">
      <div class="pn-seg" role="tablist" aria-label="Período do painel">
        <button role="tab" class="${vista === 'hoje' ? 'on' : ''}" data-v="hoje">${icon('clock', 16)} Hoje</button>
        <button role="tab" class="${vista === 'mes' ? 'on' : ''}" data-v="mes">${icon('calendar', 16)} Mês</button>
      </div>
      <div class="row wrap" style="gap:8px"><span class="pn-live"><i></i>Dados em tempo real</span>
        <button class="btn sm" data-act="novo">${icon('calendar', 15)} Novo agendamento</button><button class="btn sm" data-act="encaixe">${icon('bolt', 15)} Encaixe</button></div></div>`;
  }
  function delta(a, b, txt) {
    if (!b) return '<span class="muted">sem comparação</span>';
    const p = (a - b) / b * 100, up = p >= 0;
    return `<span class="${up ? 'trend-up' : 'trend-down'}">${up ? '▲' : '▼'} ${F.num(Math.abs(p), 0)}%</span> <span class="muted">${txt}</span>`;
  }
  function clientesAtendidas(de, ate) { return new Set(DB.S.comandas.filter(c => c.status === 'finalizada' && c.data >= de && c.data <= ate).map(c => c.cliente_id)).size; }
  const totalMes = (de, ate) => { const r = DB.faturamento(de, ate); return r.total + r.clube; };
  const limites = m => ({ de: m + '-01', ate: F.addDias(F.addMeses(m + '-01', 1), -1) });

  function render(root, params) {
    const u = DB.usuario();
    if (params && params.foco === 'heat') vista = 'mes';
    // Valores em R$ (faturamento, meta, ticket, recebido) só para o administrador
    if (u.perfil !== 'admin') { if (vista === 'hoje') renderHojeEquipe(root, u); else renderMesEquipe(root, u, params); }
    else if (vista === 'hoje') renderHoje(root); else renderMes(root, params);
    $$('[data-v]', root).forEach(b => b.onclick = () => { vista = b.dataset.v; App.refresh(); });
    ligar(root);
  }

  function heatHtml(hm) {
    return `<div class="heat" style="--h:${hm.horas.length}"><div></div>${hm.horas.map(h => `<div class="hh">${h}h</div>`).join('')}
      ${hm.linhas.map(l => `<div class="hl">${l.label}</div>` + l.cells.map(c => c
        ? `<div class="c ${c.pct >= 55 ? 'hi' : ''}" style="background:color-mix(in srgb, #4f3ef7 ${Math.round(6 + c.pct * 0.94)}%, var(--surface-3))" title="${l.label}, ${c.h}h: ${F.num(c.pct, 0)}% da agenda ocupada">${F.num(c.pct, 0)}</div>`
        : '<div class="c closed" title="Fechado"></div>').join('')).join('')}</div>
      <div class="row between mt-s xs muted"><span>Últimas 4 semanas · % de ocupação por hora (toda a equipe)</span><span>Mais escuro = mais cheio</span></div>`;
  }

  function linhaAgenda(a) {
    const c = DB.cliente(a.cliente_id), b = DB.barbeiro(a.barbeiro_id);
    return `<div class="li click" data-go="agenda?data=${a.data}&ag=${a.id}">
      <div style="width:46px" class="strong">${a.inicio}</div>
      <span class="dot-c" style="background:${b.cor}" title="${e(b.nome)}"></span>
      <div class="li-main"><b>${e(c.nome)}</b><span>${e(DB.nomesServicos(a.servicos))} · ${e(b.nome.split(' ')[0])}</span></div>
      ${UI.badge(a.status)}</div>`;
  }


  // ============================================================ HOJE
  function renderHoje(root) {
    const H = DB.hoje(), L = DB.S.loja, aberto = !!DB.horarioDia(H);
    const ags = DB.agsDoDia(H).filter(a => a.status !== 'cancelado').sort((x, y) => x.inicio.localeCompare(y.inicio));
    const vivos = ags.filter(a => a.status !== 'faltou');
    const fh = DB.faturamento(H, H), recebido = fh.total;
    const previsto = recebido + vivos.filter(a => a.status !== 'concluido').reduce((s, a) => s + DB.precoServicos(a.servicos), 0);
    const pend = vivos.filter(a => !['concluido'].includes(a.status));
    const prox = vivos.find(a => ['agendado', 'confirmado'].includes(a.status) && !DB.jaPassou(a));
    const rp = DB.resumoPainel();
    const mes1 = H.slice(0, 8) + '01', { ate } = limites(H.slice(0, 7));
    const mesTotal = totalMes(mes1, H);
    let dias = 0; for (let d = H; d <= ate; d = F.addDias(d, 1)) if (DB.horarioDia(d)) dias++;
    const metaDia = aberto && dias ? Math.max(0, (meta() - (mesTotal - recebido)) / dias) : 0;
    const pctDia = metaDia ? Math.min(100, recebido / metaDia * 100) : 100;
    const ocup = DB.ocupacao(H, H).pct;
    let amanha = F.addDias(H, 1); for (let k = 0; k < 7 && !DB.horarioDia(amanha); k++) amanha = F.addDias(amanha, 1);
    const agsAm = DB.agsDoDia(amanha).filter(a => ['agendado', 'confirmado'].includes(a.status)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    const sumindo = DB.vwClientes().filter(c => ['em_risco', 'sumido'].includes(c.status) && c.visitas >= 2).sort((x, y) => x.dias_sem_vir - y.dias_sem_vir).slice(0, 5);
    const md = H.slice(5);
    const aniv = DB.S.clientes.filter(c => { if (!c.nascimento) return false; const n = H.slice(0, 4) + c.nascimento.slice(4); const dd = F.diasEntre(H, n); return dd >= 0 && dd <= 7; })
      .sort((a, b) => a.nascimento.slice(5).localeCompare(b.nascimento.slice(5))).slice(0, 5);
    const equipe = DB.barbeirosAtivos().map((b, i) => ({ b, n: vivos.filter(a => a.barbeiro_id === b.id).length, fat: DB.faturamento(H, H, b.id).total, cor: DLC[i % DLC.length] }));
    const maxEq = Math.max(1, ...equipe.map(x => x.n));

    const tit = !aberto ? 'Hoje o salão está <span class="g">fechado</span>. Bom descanso!'
      : vivos.length ? `Hoje são <span class="g">${vivos.length} atendimento(s)</span> e <span class="g">${F.moeda(previsto)}</span> previstos.`
      : 'Hoje a agenda está <span class="g">livre</span>.';
    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        ${dlTop('Painel do dia')}
        <div class="dl-tit">${tit}</div>
        <div class="dl-sub">${saudacao()}, ${e(DB.usuario().nome.split(' ')[0])}. ${prox ? `A próxima é <b>${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])}</b> às <b>${prox.inicio}</b> com ${e(DB.barbeiro(prox.barbeiro_id).nome.split(' ')[0])}.` : vivos.length ? 'Todos os atendimentos de hoje já foram concluídos.' : ''}</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Recebido hoje</small><b>${F.moeda(recebido)}</b><em class="${recebido >= rp.semana_passada.total ? 'up' : 'down'}">${rp.semana_passada.total ? (recebido >= rp.semana_passada.total ? '▲ ' : '▼ ') + F.num(Math.abs((recebido - rp.semana_passada.total) / rp.semana_passada.total * 100), 0) + '% vs semana passada' : fh.atendimentos + ' atendimento(s)'}</em></div>
          <div class="dl-st"><small>Meta de hoje</small><b>${aberto ? F.num(pctDia, 0) + '%' : '—'}</b><em class="o">${aberto ? (pctDia >= 100 ? 'meta do dia batida' : 'de ' + F.moeda(metaDia)) : 'salão fechado'}</em></div>
          <div class="dl-st"><small>Agenda ocupada</small><b>${aberto ? F.num(ocup, 0) + '%' : '—'}</b><em class="o">próximos 7 dias: ${F.num(rp.ocup_prox7.pct, 0)}%</em></div>
        </div>
      </div>

      <div class="grid pn-row">
        <div class="card">
          <div class="card-h"><h3>Próximos de hoje</h3><span class="sub" style="margin-left:auto">${ags.filter(a => a.status === 'concluido').length} concluído(s) · <a href="#/agenda">Abrir agenda ›</a></span></div>
          <div class="card-b flush list">${pend.length ? pend.slice(0, 8).map(linhaAgenda).join('') + (pend.length > 8 ? `<div class="li click" data-go="agenda"><div class="li-main"><span>+ ${pend.length - 8} horário(s) · abrir a agenda completa</span></div></div>` : '') : UI.empty(!aberto ? 'O salão não abre hoje.' : ags.length ? 'Todos os atendimentos de hoje foram concluídos.' : 'Nenhum horário hoje.', 'check')}</div>
        </div>
        <div class="col" style="gap:16px">
          <div class="card pad pn-meta">
            <div class="row between"><div><b>Meta de hoje</b><div class="muted small">Para a meta do mês de ${F.moeda(meta())}</div></div><b class="pn-big">${aberto ? F.num(pctDia, 0) + '%' : '—'}</b></div>
            <div class="pn-prog mt"><i style="width:${aberto ? pctDia : 0}%"></i></div>
            <div class="row between small mt-s"><span>Recebido <b>${F.moeda(recebido)}</b></span><span class="muted">${aberto ? (pctDia >= 100 ? 'Meta do dia batida! 🎉' : `Faltam <b>${F.moeda(Math.max(0, metaDia - recebido))}</b>`) : 'Salão fechado'}</span></div>
          </div>
          <div class="card pad">
            <div class="row between"><b>Equipe hoje</b><span class="xs muted">atendimentos · recebido</span></div>
            <div class="pn-eq">${equipe.map(x => `<div><div class="row between small" style="margin-bottom:5px"><span class="row" style="gap:8px">${UI.avatarBarbeiro(x.b, 24)}<b>${e(x.b.nome.split(' ')[0])}</b></span><span>${x.n} · <b>${F.moeda(x.fat)}</b></span></div><div class="bar"><i style="width:${x.n / maxEq * 100}%;background:${x.cor}"></i></div></div>`).join('')}</div>
          </div>
        </div>
      </div>

      <div class="grid pn-row3 mt">
        <div class="card"><div class="card-h"><h3>${amanha === F.addDias(H, 1) ? 'Amanhã' : F.dataLonga(amanha).split(',')[0]}</h3><span class="sub" style="margin-left:auto">${agsAm.length} horário(s)</span></div>
          <div class="card-b flush">${agsAm.length ? `<div class="list">${agsAm.slice(0, 7).map(a => { const c = DB.cliente(a.cliente_id);
            return `<div class="li"><span class="pn-hora">${a.inicio}</span><div class="li-main click" data-go="agenda?data=${a.data}&ag=${a.id}"><b>${e(c.nome)}</b><span>${e(DB.nomesServicos(a.servicos))} · ${a.status === 'confirmado' ? 'confirmada' : 'falta confirmar'}</span></div><button class="btn sm" data-lembrar="${a.id}" title="Mandar lembrete">${icon('message', 15)}</button></div>`; }).join('')}</div>` : UI.empty('Nenhum horário marcado.', 'calendar')}</div></div>
        <div class="card"><div class="card-h"><h3>Clientes sumindo</h3><span class="sub" style="margin-left:auto"><a href="#/clientes?f=sumido">Ver todas ›</a></span></div>
          <div class="card-b flush">${sumindo.length ? `<div class="list">${sumindo.map(x => `<div class="li"><span class="avatar">${F.iniciais(x.cliente.nome)}</span><div class="li-main click" data-go="clientes?id=${x.cliente.id}"><b>${e(x.cliente.nome)}</b><span>vinha a cada ${F.num(x.intervalo, 0)} dias · sem vir há ${x.dias_sem_vir}</span></div><button class="btn sm" data-volta="${x.cliente.id}" title="Chamar de volta">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Todas as clientes estão em dia. ✨', 'heart')}</div></div>
        <div class="card"><div class="card-h"><h3>Aniversários da semana</h3></div>
          <div class="card-b flush">${aniv.length ? `<div class="list">${aniv.map(c => `<div class="li"><span class="li-ico tone-warn">${icon('gift', 16)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${c.nascimento.slice(5) === md ? 'é hoje! 🎉' : 'dia ' + c.nascimento.slice(8)}</span></div><button class="btn sm" data-aniv="${c.id}" title="Mandar parabéns">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Nenhum aniversário nos próximos dias.', 'gift')}</div></div>
      </div>
      ${assinatura}`;
    const abrir = (fone, txt) => { const l = UI.whatsLink(fone, txt); if (l) window.open(l, '_blank'); };
    $$('[data-lembrar]', root).forEach(b => b.onclick = () => { const a = DB.agendamento(b.dataset.lembrar); abrir(DB.cliente(a.cliente_id).whatsapp, DB.msgAgendamento(a, 'lembrete')); });
    $$('[data-volta]', root).forEach(b => b.onclick = () => { const c = DB.cliente(b.dataset.volta); abrir(c.whatsapp, DB.msgCliente(c, 'sumido')); });
    $$('[data-aniv]', root).forEach(b => b.onclick = () => { const c = DB.cliente(b.dataset.aniv); abrir(c.whatsapp, DB.msgCliente(c, 'aniversario')); });
  }

  // ============================================================ MÊS
  function renderMes(root, params) {
    const H = DB.hoje(), mesAtual = H.slice(0, 7);
    if (!mes) mes = mesAtual;
    const primeiro = DB.S.comandas.reduce((m, c) => c.data < m ? c.data : m, H).slice(0, 7);
    const meses = [4, 3, 2, 1, 0].map(k => F.addMeses(mesAtual + '-01', -k).slice(0, 7)).filter(m => m >= primeiro);
    const atual = mes === mesAtual;
    const { de, ate: fimMes } = limites(mes), ate = atual ? H : fimMes;
    const r = DB.faturamento(de, ate), total = r.total + r.clube;
    const antMes = F.addMeses(de, -1).slice(0, 7), la = limites(antMes);
    const antAte = atual ? F.addDias(la.de, F.diasEntre(de, H)) : la.ate;
    const ra = DB.faturamento(la.de, antAte), totalAnt = ra.total + ra.clube;
    const cedo = atual && F.diasEntre(de, H) < 7; // começo do mês: poucos dias para comparar
    const temAnt = antMes >= primeiro && !cedo;
    const ocup = DB.ocupacao(de, ate).pct, ocupAnt = temAnt ? DB.ocupacao(la.de, antAte).pct : 0;
    const cli = clientesAtendidas(de, ate), cliAnt = temAnt ? clientesAtendidas(la.de, antAte) : 0;
    const pct = Math.min(100, total / meta() * 100), falta = Math.max(0, meta() - total);
    let rest = 0; if (atual) for (let d = H; d <= fimMes; d = F.addDias(d, 1)) if (DB.horarioDia(d)) rest++;
    const prod = DB.producaoBarbeiros(de, ate).sort((a, b) => b.fat.total - a.fat.total);
    const maxP = Math.max(1, ...prod.map(p => p.fat.total));
    const formas = Object.entries(r.por_forma).sort((a, b) => b[1] - a[1]);
    const nm = F.mesAno(mes).split(' ')[0];
    const comp = cedo ? `${nm} começou com <span class="g">${F.moeda(total)}</span> em ${F.diasEntre(de, H) + 1} dia(s)` : temAnt && totalAnt ? `${nm} está <span class="g">${F.num(Math.abs((total - totalAnt) / totalAnt * 100), 0)}% ${total >= totalAnt ? 'acima' : 'abaixo'}</span> do mês anterior` : `${nm}: <span class="g">${F.moeda(total)}</span> faturados`;
    const titulo = pct >= 100 ? comp + '. <span class="g">Meta batida!</span>' : atual ? comp + `. Faltam <span class="g">${F.moeda(falta)}</span> para a meta.` : comp + '.';
    const recos = atual ? DB.recomendacoes().slice(0, 3) : [];
    const porCli = {}; DB.S.comandas.forEach(c => { if (c.status === 'finalizada' && c.data >= de && c.data <= ate) { const p = porCli[c.cliente_id] || (porCli[c.cliente_id] = { tot: 0, n: 0 }); p.tot += c.total; p.n++; } });
    const top = Object.entries(porCli).map(([id, v]) => ({ c: DB.cliente(id), ...v })).filter(x => x.c).sort((a, b) => b.tot - a.tot).slice(0, 5);
    const sem = [0, 0, 0, 0, 0, 0, 0]; DB.S.comandas.forEach(c => { if (c.status === 'finalizada' && c.data >= de && c.data <= ate) sem[F.parseData(c.data).getDay()] += c.total; });
    const maxS = Math.max(1, ...sem);

    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        <div class="row between wrap" style="gap:12px;align-items:flex-start">${dlTop('Painel do mês')}
          <div class="chips pn-meses">${meses.map(m => `<button class="chip ${m === mes ? 'on' : ''}" data-m="${m}">${F.mesAno(m).split(' ')[0].slice(0, 3)}${m === mesAtual ? ' · atual' : ''}</button>`).join('')}</div></div>
        <div class="dl-tit">${titulo}</div>
        <div class="dl-sub">${atual ? `Faltam ${rest} dia(s) de atendimento no mês.` : 'Mês encerrado.'} ${r.atendimentos} atendimentos e ${F.moeda(r.clube)} em mensalidades do clube.</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Meta do mês</small><b>${F.num(pct, 0)}%</b><em class="o">${pct >= 100 ? 'meta batida' : 'faltam ' + F.moeda(falta)}</em></div>
          <div class="dl-st"><small>Clientes atendidas</small><b>${cli}</b><em class="${cli >= cliAnt ? 'up' : 'down'}">${cliAnt ? (cli >= cliAnt ? '▲ ' : '▼ ') + F.num(Math.abs((cli - cliAnt) / cliAnt * 100), 0) + '% vs mês anterior' : ''}</em></div>
          <div class="dl-st"><small>Destaque da equipe</small><b class="ellipsis" style="display:block">${prod[0] ? e(prod[0].b.nome.split(' ')[0]) : '—'}</b><em class="o">${prod[0] ? F.moeda(prod[0].fat.total) + ' no mês' : ''}</em></div>
        </div>
      </div>

      <div class="grid pn-kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon">${icon('wallet', 16)}</span>Faturamento</div><div class="kpi-value">${F.moeda(total)}</div><div class="kpi-foot">${temAnt ? delta(total, totalAnt, 'vs mês anterior') : ''}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon">${icon('scissors', 16)}</span>Atendimentos</div><div class="kpi-value">${r.atendimentos}</div><div class="kpi-foot">${temAnt ? delta(r.atendimentos, ra.atendimentos, 'vs mês anterior') : ''}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon">${icon('user', 16)}</span>Valor médio por cliente</div><div class="kpi-value">${F.moeda(r.ticket)}</div><div class="kpi-foot">${temAnt ? delta(r.ticket, ra.ticket, 'vs mês anterior') : ''}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon">${icon('calendar', 16)}</span>Agenda ocupada</div><div class="kpi-value">${F.num(ocup, 0)}%</div><div class="kpi-foot">${temAnt && ocupAnt ? delta(ocup, ocupAnt, 'vs mês anterior') : ''}</div></div>
      </div>

      <div class="grid pn-row mt">
        <div class="card pad pn-meta">
          <div class="row between"><div><b>Meta de ${nm.toLowerCase()}</b><div class="muted small">${atual ? `${rest} dia(s) de atendimento até o fim do mês` : 'Mês encerrado'}</div></div><button class="btn sm" id="meta-ed">${icon('edit', 14)} Definir meta</button></div>
          <div class="pn-meta-val"><b>${F.moeda(total)}</b> <span class="muted">de ${F.moeda(meta())}</span></div>
          <div class="pn-prog"><i style="width:${pct}%"></i></div>
          <div class="row between small mt-s"><span><b>${F.num(pct, 0)}%</b> da meta</span><span class="muted">${pct >= 100 ? 'Meta batida! 🎉' : atual ? `Faltam <b>${F.moeda(falta)}</b>` : `Ficaram faltando ${F.moeda(falta)}`}</span></div>
          ${atual && falta > 0 && rest ? `<div class="pn-meta-dia">${icon('target', 18)}<div>Para bater, fature cerca de <b>${F.moeda(falta / rest)}</b> por dia, mais ou menos <b>${Math.max(1, Math.ceil(falta / rest / (r.ticket || 80)))} atendimento(s)</b> por dia.</div></div>` : ''}
        </div>
        <div class="card"><div class="card-h"><h3>Produção da equipe</h3><span class="sub" style="margin-left:auto"><a href="#/equipe">Detalhes ›</a></span></div>
          <div class="card-b"><div class="pn-eq">${prod.map((p, i) => `<div><div class="row between small" style="margin-bottom:5px"><span class="row" style="gap:8px">${UI.avatarBarbeiro(p.b, 24)}<b>${e(p.b.nome)}</b></span><b>${F.moeda(p.fat.total)}</b></div>
            <div class="bar"><i style="width:${p.fat.total / maxP * 100}%;background:${DLC[i % DLC.length]}"></i></div><div class="xs muted" style="margin-top:3px">${p.fat.atendimentos} atendimentos · ticket ${F.moeda(p.fat.ticket)} · ocupação ${F.num(p.ocup.pct, 0)}%</div></div>`).join('')}</div></div></div>
      </div>

      <div class="grid pn-row2 mt">
        <div class="card"><div class="card-h"><h3>Faturamento dia a dia</h3><span class="sub" style="margin-left:auto">${F.mesAno(mes)}</span></div><div class="card-b"><div id="pn-dias"></div></div></div>
        <div class="card"><div class="card-h"><h3>Como as clientes pagaram</h3></div>
          <div class="card-b">${formas.length ? `<div class="pn-donut">${UI.donut(formas.map(([f, v]) => ({ label: F.forma(f), value: v, color: FCOR[f] || '#8f84f9' })), { size: 132, thick: 18, center: F.moedaCurta(r.total) })}
            <div class="pn-leg">${formas.map(([f, v]) => `<div><i style="background:${FCOR[f] || '#8f84f9'}"></i><span>${F.forma(f)}</span><b>${F.moeda(v)}</b></div>`).join('')}</div></div>
            <div class="pn-sobra">${[['Serviços', r.servicos], ['Produtos', r.produtos], ['Mensalidades do clube', r.clube]].map(([l, v]) => `<div><span>${l}</span><span class="muted">${total ? F.num(v / total * 100, 0) : 0}% do faturamento</span><b>${F.moeda(v)}</b></div>`).join('')}</div>` : UI.empty('Sem recebimentos no mês.')}</div></div>
      </div>

      <div class="grid pn-row3 mt">
        <div class="card"><div class="card-h"><h3>Melhores dias da semana</h3></div>
          <div class="card-b flush"><div class="pn-dsem">${[2, 3, 4, 5, 6, 0, 1].filter(d => DB.S.loja.horarios[d]).map(d => `<div><span>${F.DIAS_LONGOS[d].slice(0, 3)}</span><div class="pn-prog sm"><i style="width:${sem[d] / maxS * 100}%"></i></div><b>${F.moedaCurta(sem[d])}</b></div>`).join('')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Clientes que mais gastaram</h3></div>
          <div class="card-b flush"><div class="list">${top.map((x, i) => `<div class="li click" data-go="clientes?id=${x.c.id}"><span class="pn-rank">${i + 1}</span><div class="li-main"><b>${e(x.c.nome)}</b><span>${x.n} visita(s) · média ${F.moeda(x.tot / x.n)}</span></div><b>${F.moeda(x.tot)}</b></div>`).join('') || UI.empty('Sem atendimentos no mês.')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Decisão recomendada</h3></div>
          <div class="card-b flush">${recos.length ? `<div class="list">${recos.map(x => `<div class="li click" data-go="${x.acao.go}"><span class="li-ico">${icon(x.icon, 16)}</span><div class="li-main"><b>${e(x.titulo)}</b><span>${e(x.impacto)}</span></div></div>`).join('')}</div>` : UI.empty(atual ? 'Nada urgente agora. ✨' : 'Disponível no mês atual.', 'sparkles')}</div></div>
      </div>

      <div class="card mt" id="card-heat"><div class="card-h"><h3>Mapa de ocupação</h3><span class="sub" style="margin-left:auto">onde a agenda enche e onde sobra horário</span></div>
        <div class="card-b">${heatHtml(DB.heatmap(28))}</div></div>
      ${assinatura}`;

    const dados = [];
    const vend = {}; DB.S.comandas.forEach(c => { if (c.status === 'finalizada' && c.data >= de && c.data <= fimMes) vend[c.data] = (vend[c.data] || 0) + c.total; });
    for (let d = de; d <= fimMes; d = F.addDias(d, 1)) dados.push({ label: String(F.parseData(d).getDate()), value: d > H ? 0 : (vend[d] || 0), highlight: d === H, sub: F.diaSemanaCurto(d) + ' ' + F.data(d).slice(0, 5) });
    UI.barChart($('#pn-dias', root), dados, { height: 220 });
    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = b.dataset.m; App.refresh(); });
    $('#meta-ed', root).onclick = () => UI.form({ title: 'Meta do mês', sub: 'Quanto o salão quer faturar por mês?', cols: 1,
      fields: [{ name: 'v', label: 'Meta (R$)', type: 'money', value: meta(), autofocus: true }],
      onSubmit: d => { if (!(d.v > 0)) { UI.toast('Informe um valor de meta.', 'err'); return false; } DB.S.loja.meta = F.r2(d.v); DB.S.alterado = true; DB.salvar(); UI.toast('Meta atualizada.'); App.refresh(); return true; } });
    if (params && params.foco === 'heat') { vista = 'mes'; setTimeout(() => $('#card-heat', root).scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); }
  }

  // ============================================================ PAINEL DA EQUIPE (recepção e profissionais): sem valores em R$
  function escopo(u) {
    const meu = u.perfil === 'barbeiro' ? DB.meuBarbeiroId() : null;
    return { meu, filtra: a => !meu || a.barbeiro_id === meu, eu: meu ? DB.barbeiro(meu) : null };
  }
  function renderHojeEquipe(root, u) {
    const H = DB.hoje(), aberto = !!DB.horarioDia(H), { meu, filtra } = escopo(u);
    const ags = DB.agsDoDia(H).filter(a => a.status !== 'cancelado' && filtra(a)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    const vivos = ags.filter(a => a.status !== 'faltou');
    const feitos = vivos.filter(a => a.status === 'concluido').length;
    const pend = vivos.filter(a => a.status !== 'concluido');
    const prox = vivos.find(a => ['agendado', 'confirmado'].includes(a.status) && !DB.jaPassou(a));
    const aConfirmar = vivos.filter(a => a.status === 'agendado' && !DB.jaPassou(a)).length;
    const ocup = DB.ocupacao(H, H, meu || undefined).pct, ocup7 = DB.ocupacao(F.addDias(H, 1), F.addDias(H, 7), meu || undefined).pct;
    const faltas30 = DB.S.agendamentos.filter(a => a.status === 'faltou' && a.data >= F.addDias(H, -29) && a.data <= H && filtra(a)).length;
    let amanha = F.addDias(H, 1); for (let k = 0; k < 7 && !DB.horarioDia(amanha); k++) amanha = F.addDias(amanha, 1);
    const agsAm = DB.agsDoDia(amanha).filter(a => ['agendado', 'confirmado'].includes(a.status) && filtra(a)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    const sumindo = DB.vwClientes().filter(c => ['em_risco', 'sumido'].includes(c.status) && c.visitas >= 2 && (!meu || c.barbeiro_pref === meu)).sort((x, y) => x.dias_sem_vir - y.dias_sem_vir).slice(0, 5);
    const md = H.slice(5);
    const aniv = DB.S.clientes.filter(c => { if (!c.nascimento) return false; const dd = F.diasEntre(H, H.slice(0, 4) + c.nascimento.slice(4)); return dd >= 0 && dd <= 7; })
      .sort((a, b) => a.nascimento.slice(5).localeCompare(b.nascimento.slice(5))).slice(0, 5);
    const todosHoje = DB.agsDoDia(H).filter(a => !['cancelado', 'faltou'].includes(a.status));
    const equipe = DB.barbeirosAtivos().map((b, i) => ({ b, n: todosHoje.filter(a => a.barbeiro_id === b.id).length, ok: todosHoje.filter(a => a.barbeiro_id === b.id && a.status === 'concluido').length, cor: DLC[i % DLC.length] }));
    const maxEq = Math.max(1, ...equipe.map(x => x.n));
    const nome = u.nome.split(' ')[0];
    const tit = !aberto ? 'Hoje o salão está <span class="g">fechado</span>. Bom descanso!'
      : vivos.length ? (meu ? `Você tem <span class="g">${vivos.length} atendimento(s)</span> hoje.` : `Hoje são <span class="g">${vivos.length} atendimento(s)</span> na agenda.`)
      : 'Hoje a agenda está <span class="g">livre</span>.';
    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        ${dlTop('Painel do dia')}
        <div class="dl-tit">${tit}</div>
        <div class="dl-sub">${saudacao()}, ${e(nome)}. ${prox ? `A próxima é <b>${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])}</b> às <b>${prox.inicio}</b>${meu ? '' : ` com ${e(DB.barbeiro(prox.barbeiro_id).nome.split(' ')[0])}`}.` : vivos.length ? 'Todos os atendimentos de hoje já foram concluídos.' : ''}</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Concluídos hoje</small><b>${feitos} de ${vivos.length}</b><em class="o">${pend.length} pela frente</em></div>
          <div class="dl-st"><small>Agenda ocupada</small><b>${aberto ? F.num(ocup, 0) + '%' : '—'}</b><em class="o">próximos 7 dias: ${F.num(ocup7, 0)}%</em></div>
          <div class="dl-st"><small>A confirmar hoje</small><b>${aConfirmar}</b><em class="o">${faltas30} falta(s) nos últimos 30 dias</em></div>
        </div>
      </div>

      <div class="grid pn-row">
        <div class="card">
          <div class="card-h"><h3>${meu ? 'Sua agenda de hoje' : 'Próximos de hoje'}</h3><span class="sub" style="margin-left:auto">${feitos} concluído(s) · <a href="#/agenda">Abrir agenda ›</a></span></div>
          <div class="card-b flush list">${pend.length ? pend.slice(0, 8).map(linhaAgenda).join('') + (pend.length > 8 ? `<div class="li click" data-go="agenda"><div class="li-main"><span>+ ${pend.length - 8} horário(s) · abrir a agenda completa</span></div></div>` : '') : UI.empty(!aberto ? 'O salão não abre hoje.' : ags.length ? 'Todos os atendimentos de hoje foram concluídos.' : 'Nenhum horário hoje.', 'check')}</div>
        </div>
        <div class="col" style="gap:16px">
          <div class="card pad">
            <div class="row between"><b>${meu ? 'Seu dia' : 'Equipe hoje'}</b><span class="xs muted">concluídos de marcados</span></div>
            <div class="pn-eq">${(meu ? equipe.filter(x => x.b.id === meu) : equipe).map(x => `<div><div class="row between small" style="margin-bottom:5px"><span class="row" style="gap:8px">${UI.avatarBarbeiro(x.b, 24)}<b>${e(x.b.nome.split(' ')[0])}</b></span><span><b>${x.ok}</b> de ${x.n}</span></div><div class="bar"><i style="width:${(meu ? (x.n ? x.ok / x.n : 0) : x.n / maxEq) * 100}%;background:${x.cor}"></i></div></div>`).join('')}</div>
          </div>
          <div class="card pad">
            <div class="row between"><b>Ocupação de hoje</b><b class="pn-big">${aberto ? F.num(ocup, 0) + '%' : '—'}</b></div>
            <div class="pn-prog mt"><i style="width:${aberto ? ocup : 0}%"></i></div>
            <div class="small muted mt-s">Quanto da ${meu ? 'sua agenda' : 'agenda do salão'} já está preenchida hoje.</div>
          </div>
        </div>
      </div>

      <div class="grid pn-row3 mt">
        <div class="card"><div class="card-h"><h3>${amanha === F.addDias(H, 1) ? 'Amanhã' : F.dataLonga(amanha).split(',')[0]}</h3><span class="sub" style="margin-left:auto">${agsAm.length} horário(s)</span></div>
          <div class="card-b flush">${agsAm.length ? `<div class="list">${agsAm.slice(0, 7).map(a => { const c = DB.cliente(a.cliente_id);
            return `<div class="li"><span class="pn-hora">${a.inicio}</span><div class="li-main click" data-go="agenda?data=${a.data}&ag=${a.id}"><b>${e(c.nome)}</b><span>${e(DB.nomesServicos(a.servicos))} · ${a.status === 'confirmado' ? 'confirmada' : 'falta confirmar'}</span></div><button class="btn sm" data-lembrar="${a.id}" title="Mandar lembrete">${icon('message', 15)}</button></div>`; }).join('')}</div>` : UI.empty('Nenhum horário marcado.', 'calendar')}</div></div>
        <div class="card"><div class="card-h"><h3>${meu ? 'Suas clientes sumindo' : 'Clientes sumindo'}</h3></div>
          <div class="card-b flush">${sumindo.length ? `<div class="list">${sumindo.map(x => `<div class="li"><span class="avatar">${F.iniciais(x.cliente.nome)}</span><div class="li-main click" data-go="clientes?id=${x.cliente.id}"><b>${e(x.cliente.nome)}</b><span>vinha a cada ${F.num(x.intervalo, 0)} dias · sem vir há ${x.dias_sem_vir}</span></div><button class="btn sm" data-volta="${x.cliente.id}" title="Chamar de volta">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Todas as clientes estão em dia. ✨', 'heart')}</div></div>
        <div class="card"><div class="card-h"><h3>Aniversários da semana</h3></div>
          <div class="card-b flush">${aniv.length ? `<div class="list">${aniv.map(c => `<div class="li"><span class="li-ico tone-warn">${icon('gift', 16)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${c.nascimento.slice(5) === md ? 'é hoje! 🎉' : 'dia ' + c.nascimento.slice(8)}</span></div><button class="btn sm" data-aniv="${c.id}" title="Mandar parabéns">${icon('message', 15)}</button></div>`).join('')}</div>` : UI.empty('Nenhum aniversário nos próximos dias.', 'gift')}</div></div>
      </div>
      ${assinatura}`;
    const abrir = (fone, txt) => { const l = UI.whatsLink(fone, txt); if (l) window.open(l, '_blank'); };
    $$('[data-lembrar]', root).forEach(b => b.onclick = () => { const a = DB.agendamento(b.dataset.lembrar); abrir(DB.cliente(a.cliente_id).whatsapp, DB.msgAgendamento(a, 'lembrete')); });
    $$('[data-volta]', root).forEach(b => b.onclick = () => { const c = DB.cliente(b.dataset.volta); abrir(c.whatsapp, DB.msgCliente(c, 'sumido')); });
    $$('[data-aniv]', root).forEach(b => b.onclick = () => { const c = DB.cliente(b.dataset.aniv); abrir(c.whatsapp, DB.msgCliente(c, 'aniversario')); });
  }

  function renderMesEquipe(root, u, params) {
    const H = DB.hoje(), mesAtual = H.slice(0, 7), { meu, filtra } = escopo(u);
    if (!mes) mes = mesAtual;
    const primeiro = DB.S.comandas.reduce((m, c) => c.data < m ? c.data : m, H).slice(0, 7);
    const meses = [4, 3, 2, 1, 0].map(k => F.addMeses(mesAtual + '-01', -k).slice(0, 7)).filter(m => m >= primeiro);
    const atual = mes === mesAtual;
    const { de, ate: fimMes } = limites(mes), ate = atual ? H : fimMes;
    const doMes = DB.S.agendamentos.filter(a => a.data >= de && a.data <= ate && filtra(a));
    const concl = doMes.filter(a => a.status === 'concluido');
    const faltas = doMes.filter(a => a.status === 'faltou').length;
    const cli = new Set(concl.map(a => a.cliente_id)).size;
    const ocup = DB.ocupacao(de, ate, meu || undefined).pct;
    const equipe = DB.barbeirosAtivos().filter(b => !meu || b.id === meu).map((b, i) => {
      const n = DB.S.agendamentos.filter(a => a.barbeiro_id === b.id && a.status === 'concluido' && a.data >= de && a.data <= ate).length;
      return { b, n, ocup: DB.ocupacao(de, ate, b.id).pct, cor: DLC[i % DLC.length] };
    }).sort((a, b) => b.n - a.n);
    const maxN = Math.max(1, ...equipe.map(x => x.n));
    const sem = [0, 0, 0, 0, 0, 0, 0]; concl.forEach(a => { sem[F.parseData(a.data).getDay()]++; });
    const maxS = Math.max(1, ...sem);
    const porServ = {}; concl.forEach(a => a.servicos.forEach(sid => { porServ[sid] = (porServ[sid] || 0) + 1; }));
    const servs = Object.entries(porServ).map(([id, n]) => ({ s: DB.servico(id), n })).filter(x => x.s).sort((a, b) => b.n - a.n).slice(0, 6);
    const nm = F.mesAno(mes).split(' ')[0];
    root.innerHTML = `${cabecalho()}
      <div class="dl-head">
        <div class="row between wrap" style="gap:12px;align-items:flex-start">${dlTop('Painel do mês')}
          <div class="chips pn-meses">${meses.map(m => `<button class="chip ${m === mes ? 'on' : ''}" data-m="${m}">${F.mesAno(m).split(' ')[0].slice(0, 3)}${m === mesAtual ? ' · atual' : ''}</button>`).join('')}</div></div>
        <div class="dl-tit">${meu ? `Em ${nm.toLowerCase()} você fez <span class="g">${concl.length} atendimento(s)</span>.` : `Em ${nm.toLowerCase()} o salão fez <span class="g">${concl.length} atendimento(s)</span>.`}</div>
        <div class="dl-sub">${cli} cliente(s) atendida(s) e agenda ${F.num(ocup, 0)}% ocupada${atual ? ' até hoje' : ''}.</div>
        <div class="dl-stats">
          <div class="dl-st"><small>Clientes atendidas</small><b>${cli}</b><em class="o">no mês</em></div>
          <div class="dl-st"><small>Agenda ocupada</small><b>${F.num(ocup, 0)}%</b><em class="o">${meu ? 'da sua agenda' : 'de toda a equipe'}</em></div>
          <div class="dl-st"><small>Faltas</small><b>${faltas}</b><em class="o">clientes que não vieram</em></div>
        </div>
      </div>
      <div class="grid pn-row">
        <div class="card"><div class="card-h"><h3>${meu ? 'Sua produção' : 'Atendimentos por profissional'}</h3><span class="sub" style="margin-left:auto">${F.mesAno(mes)}</span></div>
          <div class="card-b"><div class="pn-eq">${equipe.map(x => `<div><div class="row between small" style="margin-bottom:5px"><span class="row" style="gap:8px">${UI.avatarBarbeiro(x.b, 24)}<b>${e(x.b.nome)}</b></span><b>${x.n} atend.</b></div>
            <div class="bar"><i style="width:${(meu ? x.ocup : x.n / maxN * 100)}%;background:${x.cor}"></i></div><div class="xs muted" style="margin-top:3px">ocupação ${F.num(x.ocup, 0)}%</div></div>`).join('')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Serviços mais feitos</h3></div>
          <div class="card-b flush"><div class="list">${servs.map((x, i) => `<div class="li"><span class="pn-rank">${i + 1}</span><div class="li-main"><b>${e(x.s.nome)}</b></div><b>${x.n}×</b></div>`).join('') || UI.empty('Sem atendimentos no mês.')}</div></div></div>
      </div>
      <div class="grid pn-row mt">
        <div class="card"><div class="card-h"><h3>Dias mais movimentados</h3><span class="sub" style="margin-left:auto">atendimentos</span></div>
          <div class="card-b flush"><div class="pn-dsem">${[2, 3, 4, 5, 6, 0, 1].filter(d => DB.S.loja.horarios[d]).map(d => `<div><span>${F.DIAS_LONGOS[d].slice(0, 3)}</span><div class="pn-prog sm"><i style="width:${sem[d] / maxS * 100}%"></i></div><b>${sem[d]}</b></div>`).join('')}</div></div></div>
        <div class="card" id="card-heat"><div class="card-h"><h3>Mapa de ocupação</h3></div><div class="card-b">${heatHtml(DB.heatmap(28))}</div></div>
      </div>
      ${assinatura}`;
    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = b.dataset.m; App.refresh(); });
  }

  function ligar(root) {
    $$('[data-go]', root).forEach(el => {
      const ir = () => App.goStr(el.dataset.go);
      el.addEventListener('click', ir);
      el.addEventListener('keydown', ev => { if (ev.key === 'Enter') ir(); });
    });
    $$('[data-act="novo"]', root).forEach(b => b.onclick = () => { App.go('agenda'); setTimeout(() => Pages.agenda.novo({}), 60); });
    $$('[data-act="encaixe"]', root).forEach(b => b.onclick = () => { App.go('agenda'); setTimeout(() => Pages.agenda.encaixe(), 60); });
  }

  function ligar(root) {
    $$('[data-go]', root).forEach(el => {
      const ir = () => App.goStr(el.dataset.go);
      el.addEventListener('click', ir);
      el.addEventListener('keydown', ev => { if (ev.key === 'Enter') ir(); });
    });
    $$('[data-act="novo"]', root).forEach(b => b.onclick = () => { App.go('agenda'); setTimeout(() => Pages.agenda.novo({}), 60); });
    $$('[data-act="encaixe"]', root).forEach(b => b.onclick = () => { App.go('agenda'); setTimeout(() => Pages.agenda.encaixe(), 60); });
  }

  return { title: 'Painel', render };
})();

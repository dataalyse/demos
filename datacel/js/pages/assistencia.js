// Assistência técnica: kanban / lista de OS, nova OS (F2), ficha, orçamento, aprovação, reparo e entrega
window.Pages = window.Pages || {};
Pages.assistencia = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const COLS = [
    { id: 'analise', label: 'Aguardando análise', st: ['analise'], c: '#f59e0b' },
    { id: 'orcamento', label: 'Aguardando aprovação', st: ['orcamento'], c: '#2563eb' },
    { id: 'aguardando_peca', label: 'Aguardando peça', st: ['aguardando_peca'], c: '#7c3aed' },
    { id: 'em_reparo', label: 'Em reparo', st: ['aprovado', 'em_reparo'], c: '#06b6d4' },
    { id: 'pronto', label: 'Pronto p/ retirada', st: ['pronto'], c: '#16a34a' }
  ];
  let vista = 'kanban';
  const filtro = { q: '', status: '', tecnico: '', periodo: '60', prioridade: '', garantia: '', minhas: null };

  // ------------------------------------------------------------ cartão (usado também no painel)
  function cardOS(o, { compacto = false, colId } = {}) {
    const H = DB.hoje(), tec = DB.usuario(o.tecnicoId), cfg = DB.S.cfg.alertas;
    const semValor = DB.U.perfil === 'tecnico', fala = DB.pode('mensagemCliente');
    const col = colId || (COLS.find(c => c.st.includes(o.status)) || {}).id;
    const late = o.status === 'analise' && F.horasDesde(o.dt) > cfg.analiseHoras;
    const desde = DB.desdeStatus(o);
    const diasPronto = o.status === 'pronto' ? F.diasEntre(F.diaLocal(DB.ultimaEntrada(o, 'pronto') || o.dt), H) : 0;
    let ext = '';
    if (col === 'orcamento') ext = `${!semValor ? `<div class="ext">Orçamento de <b>${F.moeda(DB.valorOS(o))}</b> · enviado ${o.orcamento && o.orcamento.enviadoEm ? F.haQuanto(o.orcamento.enviadoEm) : '—'}</div>` : ''}${fala ? `<div class="acts"><button class="btn sm wa" data-reenviar="${o.id}">${icon('message', 13)} Reenviar no WhatsApp</button></div>` : ''}`;
    else if (col === 'aguardando_peca') ext = `<div class="ext peca">${icon('package', 12)} ${e((o.pecasAguardando[0] || {}).desc || 'Peça')}${o.pecasAguardando.length > 1 ? ' +' + (o.pecasAguardando.length - 1) : ''}<br>Chega ${o.pecasAguardando[0] ? F.dataCurta(o.pecasAguardando[0].previsao) : '—'}</div>`;
    else if (col === 'pronto') {
      const ha = diasPronto === 0 ? 'desde hoje' : `há ${diasPronto} ${diasPronto === 1 ? 'dia' : 'dias'}`;
      ext = semValor ? `<div class="ext">Pronto ${ha}</div>` : `<div class="ext money">${o.semReparo ? 'Devolução' : 'A receber'}: ${F.moeda(DB.valorOS(o))} · ${diasPronto === 0 ? 'pronto hoje' : 'parado ' + ha}</div>`;
    }
    else if (col === 'em_reparo' && o.status === 'aprovado') ext = `<div class="ext">Aprovado · na fila da bancada</div>`;
    return `<div class="kb-card ${late ? 'late' : ''}" data-os="${o.id}" draggable="${compacto ? 'false' : 'true'}" style="--c:${(COLS.find(c => c.id === col) || {}).c || 'var(--border)'}">
      <div class="t1"><b>#${o.num}</b>${o.prioridade === 'urgente' ? '<span class="tag-u">Urgente</span>' : ''}${o.garantiaDe ? '<span class="tag-g">Garantia</span>' : ''}${o.interna ? '<span class="tag-i">Interna</span>' : ''}${o.termoRisco ? `<span class="tag-r${o.termoRisco.assinadoEm ? '' : ' pend'}" title="${o.termoRisco.assinadoEm ? 'Termo de risco assinado' : 'Termo de risco sem assinatura'}">${icon('doc', 11)}${o.termoRisco.assinadoEm ? '' : ' assinar'}</span>` : ''}<span class="tm" title="Tempo nesta etapa">${late ? '⚠ ' : ''}${F.haQuanto(desde)}</span></div>
      <div class="nm">${e(o.clienteId ? DB.nomeCliente(o.clienteId) : 'Revisão de seminovo')}</div>
      <div class="ds">${e(DB.descOS(o))} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)}</div>
      ${compacto ? '' : `<div class="ft"><span class="pill">${icon('user', 11)} ${e(tec ? tec.nome : '—')}</span><span class="pill ${o.previsao < H && !['pronto', 'entregue'].includes(o.status) ? 'txt-danger' : ''}">${icon('calendar', 11)} ${F.dataCurta(o.previsao)}</span></div>`}
      ${ext}
    </div>`;
  }
  function ligarCards(root) {
    $$('.kb-card', root).forEach(c => c.addEventListener('click', ev => { if (ev.target.closest('button')) return; ficha(c.dataset.os); }));
    $$('[data-reenviar]', root).forEach(b => b.onclick = ev => { ev.stopPropagation(); UI.abrirWhats(DB.whatsOS('orcamento', DB.os(b.dataset.reenviar))); });
  }

  // ------------------------------------------------------------ tela
  function lista() {
    const de = filtro.periodo ? F.addDias(DB.hoje(), -Number(filtro.periodo)) : '';
    const q = F.semAcento(filtro.q.trim()), dg = filtro.q.replace(/\D/g, '');
    return DB.S.os.filter(o => {
      if (filtro.minhas && o.tecnicoId !== DB.U.id) return false;
      if (filtro.tecnico && o.tecnicoId !== filtro.tecnico) return false;
      if (filtro.prioridade && o.prioridade !== filtro.prioridade) return false;
      if (filtro.garantia === 'sim' && !o.garantiaDe) return false;
      if (filtro.garantia === 'interna' && !o.interna) return false;
      if (q && !(F.semAcento([o.num, DB.descOS(o), o.clienteId ? DB.nomeCliente(o.clienteId) : '', o.defeitoRelatado].join(' ')).includes(q) || (dg.length >= 4 && o.aparelho.imei.includes(dg)))) return false;
      return true;
    }).filter(o => vista === 'kanban' ? DB.OS_ABERTAS.includes(o.status) : ((!filtro.status || (filtro.status === 'abertas' ? DB.OS_ABERTAS.includes(o.status) : o.status === filtro.status)) && (!de || F.diaLocal(o.dt) >= de)))
      .sort((a, b) => (b.prioridade === 'urgente') - (a.prioridade === 'urgente') || a.dt.localeCompare(b.dt));
  }

  function render(root, params) {
    if (filtro.minhas === null) filtro.minhas = DB.U.perfil === 'tecnico';
    if (params.st) { vista = 'kanban'; }
    const H = DB.hoje(), mes = H.slice(0, 7), adm = DB.pode('custo'), tec = DB.U.perfil === 'tecnico';
    const abertas = DB.osAbertas().filter(o => !o.interna);
    const prontas = abertas.filter(o => o.status === 'pronto');
    const aguard = abertas.filter(o => o.status === 'orcamento');
    const entreguesMes = DB.S.os.filter(o => o.status === 'entregue' && !o.interna && o.entregueEm && o.entregueEm.slice(0, 7) === mes);
    const fatMes = adm ? DB.metricas(mes + '-01', H).area.assistencia.fat : 0;
    root.innerHTML = `
      <div class="kpis ${adm ? 'k5' : ''}">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('tool', 16)}</span>Em aberto</div><div class="kpi-value">${abertas.length}</div><div class="kpi-foot">${abertas.filter(o => o.prioridade === 'urgente').length} urgente(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('check', 16)}</span>Prontas</div><div class="kpi-value">${prontas.length}</div><div class="kpi-foot">${tec ? 'aguardando retirada' : F.moeda(prontas.reduce((s, o) => s + DB.valorOS(o), 0)) + ' a receber'}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('message', 16)}</span>Aguardando aprovação</div><div class="kpi-value">${aguard.length}</div><div class="kpi-foot">${tec ? 'orçamentos enviados' : F.moeda(aguard.reduce((s, o) => s + DB.valorOS(o), 0)) + ' em orçamentos'}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-cyan">${icon('box', 16)}</span>Entregues no mês</div><div class="kpi-value">${entreguesMes.length}</div><div class="kpi-foot">${F.mesAno(mes)}</div></div>
        ${adm ? `<div class="card kpi adm-only"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('wallet', 16)}</span>Faturamento do mês</div><div class="kpi-value">${F.moeda(fatMes)}</div><div class="kpi-foot">assistência (só o ADM vê)</div></div>` : ''}
      </div>
      <div class="page-h">
        <div class="seg" role="tablist"><button class="${vista === 'kanban' ? 'on' : ''}" data-v="kanban">${icon('kanban', 15)} Kanban</button><button class="${vista === 'lista' ? 'on' : ''}" data-v="lista">${icon('list', 15)} Lista</button></div>
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="os-q" placeholder="Buscar por nº, cliente, modelo ou IMEI" value="${e(filtro.q)}"></div>
        ${tec ? `<label class="check"><input type="checkbox" id="os-minhas" ${filtro.minhas ? 'checked' : ''}> Só as minhas</label>` : `<select class="select" id="os-tec" style="width:auto"><option value="">Todos os técnicos</option>${DB.tecnicos().map(t => `<option value="${t.id}" ${filtro.tecnico === t.id ? 'selected' : ''}>${e(t.nome)}</option>`).join('')}</select>`}
        <button class="btn primary" id="os-nova">${icon('plus', 16)} Nova OS <span class="kbd-in">F2</span></button>
      </div>
      ${vista === 'lista' ? `<div class="row wrap mb">
        <select class="select" id="f-st" style="width:auto"><option value="">Todos os status</option><option value="abertas" ${filtro.status === 'abertas' ? 'selected' : ''}>Em aberto</option>${Object.entries(DB.OS_ST).map(([k, l]) => `<option value="${k}" ${filtro.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" id="f-per" style="width:auto">${[['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['60', 'Últimos 60 dias'], ['', 'Todo o período']].map(([v, l]) => `<option value="${v}" ${filtro.periodo === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" id="f-pri" style="width:auto"><option value="">Qualquer prioridade</option><option value="urgente" ${filtro.prioridade === 'urgente' ? 'selected' : ''}>Só urgentes</option><option value="normal" ${filtro.prioridade === 'normal' ? 'selected' : ''}>Normais</option></select>
        <select class="select" id="f-gar" style="width:auto"><option value="">Todas as OS</option><option value="sim" ${filtro.garantia === 'sim' ? 'selected' : ''}>Só retornos em garantia</option><option value="interna" ${filtro.garantia === 'interna' ? 'selected' : ''}>Só OS internas</option></select>
        <button class="btn sm ghost" id="f-csv">${icon('download', 14)} Exportar</button>
      </div>` : ''}
      <div id="os-area"></div>`;
    const area = $('#os-area');
    const desenhar = () => { if (vista === 'kanban') kanban(area, params.st); else tabela(area); };
    desenhar();
    $$('[data-v]', root).forEach(b => b.onclick = () => { vista = b.dataset.v; App.refresh(); });
    $('#os-q').oninput = UI.debounce(ev => { filtro.q = ev.target.value; desenhar(); }, 120);
    if ($('#os-tec')) $('#os-tec').onchange = ev => { filtro.tecnico = ev.target.value; desenhar(); };
    if ($('#os-minhas')) $('#os-minhas').onchange = ev => { filtro.minhas = ev.target.checked; desenhar(); };
    $('#os-nova').onclick = () => nova();
    if (vista === 'lista') {
      $('#f-st').onchange = ev => { filtro.status = ev.target.value; desenhar(); };
      $('#f-per').onchange = ev => { filtro.periodo = ev.target.value; desenhar(); };
      $('#f-pri').onchange = ev => { filtro.prioridade = ev.target.value; desenhar(); };
      $('#f-gar').onchange = ev => { filtro.garantia = ev.target.value; desenhar(); };
      $('#f-csv').onclick = () => UI.exportCSV('ordens-de-servico', [
        { label: 'OS', get: o => o.num }, { label: 'Entrada', get: o => F.dataHora(o.dt) }, { label: 'Cliente', get: o => o.clienteId ? DB.nomeCliente(o.clienteId) : 'Interna' },
        { label: 'Aparelho', get: o => DB.descOS(o) }, { label: 'IMEI', get: o => o.aparelho.imei }, { label: 'Defeito', get: o => o.defeitos.join(', ') || o.defeitoRelatado },
        { label: 'Técnico', get: o => DB.nomeUsuario(o.tecnicoId) }, { label: 'Status', get: o => DB.OS_ST[o.status] }].concat(tec ? [] : [{ label: 'Valor', get: o => DB.valorOS(o) }]), lista());
    }
    if (params.os) { history.replaceState(null, '', '#/assistencia'); setTimeout(() => ficha(params.os), 30); }
  }

  function kanban(area, destaque) {
    const os = lista();
    area.innerHTML = `<div class="kb">${COLS.map(c => {
      const l = os.filter(o => c.st.includes(o.status));
      return `<div class="kb-col" data-col="${c.id}" ${destaque === c.id ? 'style="box-shadow:inset 0 0 0 2px ' + c.c + '"' : ''}><div class="kb-h" style="--c:${c.c}"><i></i>${c.label}<span class="n">${l.length}</span></div>
        <div class="kb-list">${l.length ? l.map(o => cardOS(o, { colId: c.id })).join('') : '<div class="kb-empty">Nenhuma OS aqui</div>'}</div></div>`;
    }).join('')}</div>
    <div class="xs muted mt-s hide-touch">Arraste os cartões entre as colunas para mover a OS. Entregues ficam na visualização em lista.</div>`;
    ligarCards(area);
    let arrastando = null;
    $$('.kb-card', area).forEach(c => {
      c.addEventListener('dragstart', ev => { arrastando = c.dataset.os; c.classList.add('dragging'); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arrastando); });
      c.addEventListener('dragend', () => { c.classList.remove('dragging'); $$('.kb-col', area).forEach(k => k.classList.remove('drop')); });
    });
    $$('.kb-col', area).forEach(k => {
      k.addEventListener('dragover', ev => { if (!arrastando) return; ev.preventDefault(); k.classList.add('drop'); });
      k.addEventListener('dragleave', ev => { if (!k.contains(ev.relatedTarget)) k.classList.remove('drop'); });
      k.addEventListener('drop', ev => { ev.preventDefault(); k.classList.remove('drop'); const id = arrastando; arrastando = null; if (id) moverPara(DB.os(id), k.dataset.col); });
    });
  }
  function tabela(area) {
    const l = lista().sort((a, b) => b.dt.localeCompare(a.dt)), tec = DB.U.perfil === 'tecnico';
    area.innerHTML = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>OS</th><th>Cliente</th><th class="hide-sm">Aparelho / defeito</th><th class="hide-sm">Técnico</th><th class="hide-sm">Previsão</th>${tec ? '' : '<th class="r">Valor</th>'}<th>Status</th></tr></thead>
      <tbody>${l.length ? l.map(o => `<tr class="click" data-os="${o.id}"><td><b>#${o.num}</b><div class="sub">${F.dataCurta(o.dt)}</div></td>
        <td>${e(o.clienteId ? DB.nomeCliente(o.clienteId) : 'Revisão interna')} ${o.garantiaDe ? '<span class="tag-g">Garantia</span>' : ''}${o.prioridade === 'urgente' ? ' <span class="tag-u">Urgente</span>' : ''}<div class="sub show-sm">${e(DB.descOS(o))}</div></td>
        <td class="hide-sm">${e(DB.descOS(o))}<div class="sub">${e(o.defeitos.join(', ') || o.defeitoRelatado)}</div></td>
        <td class="hide-sm">${e(DB.nomeUsuario(o.tecnicoId))}</td><td class="hide-sm">${F.data(o.previsao)}</td>
        ${tec ? '' : `<td class="r strong">${F.moeda(DB.valorOS(o))}</td>`}<td>${UI.badge(o.status)}${o.semReparo ? ' <span class="pill">sem reparo</span>' : ''}</td></tr>`).join('')
        : `<tr><td colspan="7">${UI.empty('Nenhuma OS com esses filtros.', 'tool')}</td></tr>`}</tbody></table></div></div>`;
    $$('tr[data-os]', area).forEach(tr => tr.onclick = () => ficha(tr.dataset.os));
  }

  // ------------------------------------------------------------ mover (arrastar ou botões)
  async function moverPara(o, col) {
    if (!o) return;
    const atualCol = (COLS.find(c => c.st.includes(o.status)) || {}).id;
    if (col === atualCol && !(col === 'em_reparo' && o.status === 'aprovado')) return;
    if (col === 'orcamento') {
      if (o.status === 'analise') return orcamento(o.id);
      return UI.toast('Essa OS já passou da aprovação.', 'err');
    }
    if (col === 'em_reparo' && o.status === 'orcamento') {
      if (!(await UI.confirmar(`O cliente aprovou o orçamento da OS #${o.num} (${F.moeda(DB.valorOS(o))}) no balcão?`, { ok: 'Registrar aprovação' }))) return;
      const r = UI.run(() => DB.aprovar(o.id, 'balcao'));
      if (r) { UI.toast(r.status === 'aguardando_peca' ? 'Aprovado. Falta peça no estoque: OS em "Aguardando peça".' : 'Aprovado. OS na fila da bancada.', 'info'); App.refresh(); }
      return;
    }
    if (col === 'em_reparo' && o.status === 'analise' && !o.garantiaDe && !o.interna) return UI.toast('Primeiro faça o orçamento e espere a aprovação do cliente.', 'err');
    if (col === 'pronto' && o.status !== 'em_reparo') return UI.toast('Só OS em reparo podem ir para "Pronto".', 'err');
    if (col === 'pronto') return concluir(o);
    if (col === 'analise' && o.status !== 'orcamento') return UI.toast('Essa OS não pode voltar para análise.', 'err');
    const r = UI.run(() => DB.moverOS(o.id, col));
    if (r) { UI.toast(`OS #${o.num}: ${DB.OS_ST[r.status]}.`); App.refresh(); }
  }
  async function concluir(o) {
    if (!(await UI.confirmar(`Concluir o reparo da OS #${o.num}? As peças reservadas saem do estoque.`, { ok: 'Concluir reparo' }))) return;
    const r = UI.run(() => DB.moverOS(o.id, 'pronto'));
    if (!r) return;
    App.refresh();
    if (r.interna) { UI.toast('Revisão concluída: o custo das peças foi somado ao aparelho.'); return; }
    if (!DB.pode('mensagemCliente')) { UI.toast(`OS #${r.num} pronta para retirada. A loja avisa o cliente.`); return; }
    const m = UI.modal({ title: `OS #${r.num} pronta para retirada`, size: 'sm', body: `<div class="sucesso"><div class="success-ring">${icon('check', 34)}</div><p>Avise o cliente que o aparelho está pronto.</p></div>`,
      footer: `<button class="btn" data-close>Depois</button><button class="btn wa" data-ok>${icon('message', 15)} Avisar no WhatsApp</button>` });
    $('[data-ok]', m.el).onclick = () => { UI.abrirWhats(DB.whatsOS('pronto', r)); m.close(); };
  }

  // ------------------------------------------------------------ nova OS (F2)
  function nova(pre = {}) {
    if (!DB.pode('abrirOS')) return;
    const orig = pre.garantiaDe ? DB.os(pre.garantiaDe) : null;
    const apInt = pre.aparelhoId ? DB.aparelho(pre.aparelhoId) : null;
    const interna = !!apInt;
    const dlm = UI.datalistModelos();
    let defeitos = orig ? orig.defeitos.slice() : [], padraoV = '', fotosV = [], clienteV = orig ? { id: orig.clienteId } : pre.clienteId ? { id: pre.clienteId } : null;
    const apIm = pre.imei ? DB.buscarAparelhoIMEI(pre.imei) : null;
    if (apIm && apIm.vendaId && !clienteV) clienteV = { id: (DB.venda(apIm.vendaId) || {}).clienteId };
    const apSrc = apInt || apIm;
    const apBase = orig ? orig.aparelho : apSrc ? { marca: apSrc.marca, modelo: apSrc.modelo, cor: apSrc.cor, imei: apSrc.imei } : { marca: '', modelo: '', cor: '', imei: '' };
    const tecPadrao = orig ? orig.tecnicoId : DB.U.perfil === 'tecnico' ? DB.U.id : (DB.tecnicos().find(t => t.perfil === 'tecnico') || {}).id;
    const m = UI.modal({
      title: orig ? `Retorno em garantia da OS #${orig.num}` : interna ? 'OS interna de revisão' : 'Nova OS', size: 'xwide',
      sub: orig ? `Garantia até ${F.data(orig.garantiaAte)} · valor R$ 0,00` : interna ? `${e(DB.descAparelho(apInt))} · o custo das peças soma ao aparelho` : 'Preencha na frente do cliente. <span class="hide-touch">Ctrl+Enter salva.</span>',
      body: `
        ${interna ? '' : `<div class="form-sec"><h4>${icon('user', 16)} Cliente</h4><div id="no-cli"></div></div>`}
        <div class="form-sec"><h4>${icon('phone2', 16)} Aparelho</h4>
          <div class="form-grid g3 no-ap" style="grid-template-columns:1fr 1.4fr 1fr 1.4fr">
            <div class="field"><label>Marca</label><input class="input" name="marca" value="${e(apBase.marca)}" list="dl-marcas" placeholder="Apple, Samsung…"></div>
            <div class="field"><label>Modelo</label><input class="input" name="modelo" value="${e(apBase.modelo)}" list="${dlm}" placeholder="Ex.: iPhone 11" autocomplete="off"></div>
            <div class="field"><label>Cor</label><input class="input" name="cor" value="${e(apBase.cor)}"></div>
            <div class="field"><label>IMEI</label><input class="input mono" name="imei" inputmode="numeric" maxlength="17" value="${e(apBase.imei)}" placeholder="*#06#"></div>
          </div>
          <datalist id="dl-marcas"><option>Apple</option><option>Samsung</option><option>Motorola</option><option>Xiaomi</option><option>Outra</option></datalist>
          <div id="no-imei" class="imei-hist"></div>
        </div>
        <div class="grid g-2" style="gap:12px">
          <div class="form-sec" style="margin:0"><h4>${icon('lock', 16)} Senha / padrão de desbloqueio</h4>
            <div class="row wrap" style="align-items:flex-start;gap:16px"><div class="field" style="flex:1;min-width:150px"><label>Senha (PIN ou texto)</label><input class="input" name="senha" autocomplete="off" placeholder="Opcional"><div class="hint">Ou desenhe o padrão ao lado.</div></div><div id="no-pad"></div></div>
          </div>
          <div class="form-sec" style="margin:0"><h4>${icon('alert', 16)} Defeito relatado</h4>
            <div class="chips" id="no-def">${DB.DEFEITOS.map(d => `<button type="button" class="chip ${defeitos.includes(d) ? 'on' : ''}" data-d="${e(d)}">${e(d)}</button>`).join('')}</div>
            <textarea class="input mt-s" name="defeito" rows="3" placeholder="Conte o que o cliente relatou">${orig ? 'Retorno: ' : ''}</textarea>
          </div>
        </div>
        <div class="form-sec mt"><h4>${icon('check', 16)} Checklist de entrada</h4>${UI.checklist3(DB.CHECK_ENTRADA, {}, 'ce')}</div>
        <div class="grid g-2" style="gap:12px">
          <div class="form-sec" style="margin:0"><h4>${icon('box', 16)} Acessórios deixados</h4><div class="chips">${DB.ACESS_DEIXADOS.map(a => `<label class="ck-chip"><input type="checkbox" value="${e(a)}">${e(a)}</label>`).join('')}</div></div>
          <div class="form-sec" style="margin:0"><h4>${icon('camera', 16)} Fotos de entrada <span class="muted xs">(até 4)</span></h4><div id="no-fotos"></div></div>
        </div>
        ${orig || interna ? '' : `<div class="form-sec mt tr-sec" id="tr-sec"><h4>${icon('doc', 16)} Termo de responsabilidade</h4>
          <label class="check"><input type="checkbox" id="tr-on"> Este reparo tem risco: o cliente assina o termo agora, antes de deixar o aparelho</label>
          <div id="tr-box" class="hide">
            <div class="chips mt-s" id="tr-riscos">${DB.RISCOS.map(r => `<button type="button" class="chip" data-r="${e(r)}">${e(r)}</button>`).join('')}</div>
            <input class="input mt-s" name="tr-obs" placeholder="Outro risco ou observação (opcional)">
            <div class="tr-forma mt-s" role="radiogroup" aria-label="Como o cliente assina">
              <label class="ck-chip on"><input type="radio" name="tr-forma" value="papel" checked>${icon('printer', 14)} Assinar no papel <span class="tr-rec">recomendado</span></label>
              <label class="ck-chip"><input type="radio" name="tr-forma" value="tela">${icon('edit', 14)} Assinar na tela</label>
            </div>
            <div class="hint mt-s" id="tr-hint">Ao salvar, o sistema abre o termo para imprimir. O cliente assina no balcão e você confirma.</div>
            <div id="tr-ass" class="hide mt-s"></div>
          </div></div>`}
        <div class="form-sec mt"><h4>${icon('tool', 16)} Bancada</h4>
          <div class="form-grid no-banc" style="grid-template-columns:repeat(4,minmax(0,1fr))">
            <div class="field"><label>Técnico responsável</label><select class="select" name="tecnico">${DB.tecnicos().map(t => `<option value="${t.id}" ${t.id === tecPadrao ? 'selected' : ''}>${e(t.nome)}</option>`).join('')}</select></div>
            <div class="field"><label>Prioridade</label><select class="select" name="prioridade"><option value="normal">Normal</option><option value="urgente">Urgente</option></select></div>
            <div class="field"><label>Previsão de entrega</label><input class="input" type="date" name="previsao" value="${F.addDias(DB.hoje(), orig ? 1 : 2)}" min="${DB.hoje()}"></div>
            <div class="field"><label>Taxa de diagnóstico</label><input class="input num" name="taxa" inputmode="decimal" placeholder="0,00" ${orig || interna ? 'disabled' : ''}><div class="hint">Cobrada se recusar</div></div>
          </div>
        </div>`,
      footer: `<span class="left xs muted hide-touch">Esc fecha · Ctrl+Enter salva</span><button class="btn" data-close>Cancelar</button><button class="btn primary" data-submit>${icon('check', 16)} Salvar OS</button>`
    });
    if (!interna) UI.clientePicker($('#no-cli', m.el), { id: clienteV && clienteV.id, onChange: v => { clienteV = v; } });
    UI.padrao($('#no-pad', m.el), { onChange: v => { padraoV = v; } });
    UI.fotos($('#no-fotos', m.el), { onChange: v => { fotosV = v; } });
    UI.ligarChecklist3(m.el);
    // termo de responsabilidade
    let trRiscos = [], trAss = '';
    const SUGESTAO = { Molhou: ['Aparelho chegou molhado ou oxidado', 'Risco de perder os dados do aparelho'], 'Não liga': ['Aparelho não liga: funções não testadas na entrada', 'Risco de perder os dados do aparelho'], 'Tela quebrada': ['Tela pode trincar ou soltar ao desmontar'] };
    const trOn = $('#tr-on', m.el);
    const marcarRiscos = () => $$('#tr-riscos .chip', m.el).forEach(b => b.classList.toggle('on', trRiscos.includes(b.dataset.r)));
    if (trOn) {
      trOn.onchange = () => {
        $('#tr-box', m.el).classList.toggle('hide', !trOn.checked);
        if (trOn.checked && !trRiscos.length) { defeitos.forEach(d => (SUGESTAO[d] || []).forEach(r => { if (!trRiscos.includes(r)) trRiscos.push(r); })); marcarRiscos(); }
      };
      $$('#tr-riscos .chip', m.el).forEach(b => b.onclick = () => { const r = b.dataset.r; trRiscos = trRiscos.includes(r) ? trRiscos.filter(x => x !== r) : trRiscos.concat(r); marcarRiscos(); });
      UI.assinatura($('#tr-ass', m.el), { onChange: v => { trAss = v; } });
      $$('[name="tr-forma"]', m.el).forEach(i => i.addEventListener('change', () => {
        $$('.tr-forma .ck-chip', m.el).forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
        const tela = i.value === 'tela' && i.checked;
        $('#tr-ass', m.el).classList.toggle('hide', !tela);
        $('#tr-hint', m.el).textContent = tela ? 'Entregue o aparelho da loja para o cliente assinar abaixo.' : 'Ao salvar, o sistema abre o termo para imprimir. O cliente assina no balcão e você confirma.';
      }));
    }
    $$('#no-def .chip', m.el).forEach(b => b.onclick = () => { const d = b.dataset.d; defeitos = defeitos.includes(d) ? defeitos.filter(x => x !== d) : defeitos.concat(d); b.classList.toggle('on'); });
    $$('.ck-chip input', m.el).forEach(i => i.onchange = () => i.parentElement.classList.toggle('on', i.checked));
    const f = n => $(`[name="${n}"]`, m.el);
    f('modelo').addEventListener('change', () => { if (!f('marca').value) f('marca').value = DB.marcaDoModelo(f('modelo').value); });
    const mostrarIMEI = () => {
      const im = f('imei').value.replace(/\D/g, ''), box = $('#no-imei', m.el);
      if (im.length < 6) { box.innerHTML = ''; return; }
      const hist = DB.historicoIMEI(im).filter(o => !orig || o.id !== orig.id), ap = DB.buscarAparelhoIMEI(im);
      if (!hist.length && !ap) { box.innerHTML = im.length === 15 ? `<div class="xs muted">${icon('info', 12)} Aparelho novo por aqui: nenhum histórico com esse IMEI.</div>` : ''; return; }
      box.innerHTML = `<div class="alert info">${icon('info', 16)}<div><b>Esse IMEI já passou pela loja.</b>
        ${ap ? `<div>${e(DB.descAparelho(ap))} · ${DB.AP_ST[ap.status]}${ap.vendaId ? ` · vendido em ${F.data(DB.venda(ap.vendaId).dt)} · garantia até ${F.data(ap.garantiaAte)}` : ''} <a href="#" data-ap="${ap.id}">ver ficha</a></div>` : ''}
        ${hist.slice(0, 4).map(o => `<div>OS #${o.num} · ${F.data(o.dt)} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)} · ${DB.OS_ST[o.status]}${o.garantiaAte && o.garantiaAte >= DB.hoje() ? ` · <b>garantia até ${F.data(o.garantiaAte)}</b>` : ''} <a href="#" data-hos="${o.id}">abrir</a></div>`).join('')}</div></div>`;
      if (hist[0] && !f('modelo').value) { f('modelo').value = hist[0].aparelho.modelo; f('marca').value = hist[0].aparelho.marca; f('cor').value = hist[0].aparelho.cor; }
      if (ap && !f('modelo').value) { f('modelo').value = ap.modelo; f('marca').value = ap.marca; f('cor').value = ap.cor; }
      $$('[data-hos]', box).forEach(a => a.onclick = ev => { ev.preventDefault(); ficha(a.dataset.hos); });
      $$('[data-ap]', box).forEach(a => a.onclick = ev => { ev.preventDefault(); Pages.seminovos.ficha(a.dataset.ap); });
    };
    f('imei').addEventListener('input', UI.debounce(mostrarIMEI, 200));
    if (apBase.imei) mostrarIMEI();
    $('[data-submit]', m.el).onclick = () => {
      const d = {
        clienteId: clienteV && clienteV.id, clienteNovo: clienteV && clienteV.novo,
        aparelho: { marca: f('marca').value, modelo: f('modelo').value, cor: f('cor').value, imei: f('imei').value },
        senha: f('senha').value, padraoDesenho: padraoV, defeitoRelatado: f('defeito').value.replace(/^Retorno: $/, '').trim(), defeitos,
        checklistEntrada: UI.lerChecklist3(m.el), acessoriosDeixados: $$('.ck-chip input:checked', m.el).map(i => i.value), fotosEntrada: fotosV,
        tecnicoId: f('tecnico').value, prioridade: f('prioridade').value, previsao: f('previsao').value, taxaDiagnostico: F.parseNum(f('taxa').value) || 0,
        garantiaDe: orig ? orig.id : null, interna, aparelhoId: apInt ? apInt.id : null,
        termoRisco: trOn && trOn.checked ? { riscos: trRiscos, obs: f('tr-obs').value, forma: ($('[name="tr-forma"]:checked', m.el) || {}).value, assinatura: trAss } : null
      };
      if (orig && !d.defeitoRelatado) d.defeitoRelatado = 'Retorno em garantia';
      const o = UI.run(() => DB.abrirOS(d));
      if (!o) return;
      m.close();
      if (App.atual && ['assistencia', 'painel', 'seminovos'].includes(App.atual.id)) App.refresh(); else App.go('assistencia');
      if (interna) { UI.toast(`OS interna #${o.num} aberta para ${DB.nomeUsuario(o.tecnicoId)}.`); return; }
      const termoBox = () => !o.termoRisco ? '' : o.termoRisco.assinadoEm
        ? `<div class="alert ok tr-ok">${icon('check', 16)}<div>Termo de responsabilidade assinado ${o.termoRisco.forma === 'tela' ? 'na tela' : 'no papel'} às ${F.dataHora(o.termoRisco.assinadoEm).split(' ').pop()}.</div></div>`
        : `<div class="alert warn tr-pend">${icon('doc', 16)}<div><b>Agora: imprima o termo e peça a assinatura do cliente.</b><div class="row wrap mt-s"><button class="btn sm primary" data-tr-print>${icon('printer', 14)} Imprimir termo</button><button class="btn sm ok" data-tr-ok>${icon('check', 14)} Cliente assinou</button></div></div></div>`;
      const s = UI.modal({ title: `OS #${o.num} aberta`, size: 'sm', body: `<div class="sucesso"><div class="success-ring">${icon('check', 34)}</div><h3>OS nº ${o.num}</h3><p class="muted">${e(DB.nomeCliente(o.clienteId))} · ${e(DB.descOS(o))}<br>Técnico: ${e(DB.nomeUsuario(o.tecnicoId))} · previsão ${F.data(o.previsao)}</p></div><div id="tr-suc">${termoBox()}</div>`,
        footer: `<button class="btn" data-abrir>Abrir OS</button><button class="btn" data-print>${icon('printer', 15)} Imprimir via do cliente</button>${DB.pode('mensagemCliente') ? `<button class="btn wa" data-wa>${icon('message', 15)} Avisar no WhatsApp</button>` : ''}` });
      const ligarTermo = () => {
        const pr = $('[data-tr-print]', s.el), okb = $('[data-tr-ok]', s.el);
        if (pr) pr.onclick = () => Print.abrir(`Termo de responsabilidade · OS #${o.num}`, Print.termoRisco(o));
        if (okb) okb.onclick = () => { if (UI.run(() => DB.confirmarTermoPapel(o.id), 'Assinatura do termo registrada.')) { $('#tr-suc', s.el).innerHTML = termoBox(); App.refresh(); } };
      };
      ligarTermo();
      if (o.termoRisco && !o.termoRisco.assinadoEm) Print.abrir(`Termo de responsabilidade · OS #${o.num}`, Print.termoRisco(o));
      $('[data-print]', s.el).onclick = () => Print.abrir(`Via do cliente · OS #${o.num}`, Print.viaOS(o));
      if ($('[data-wa]', s.el)) $('[data-wa]', s.el).onclick = () => UI.abrirWhats(DB.whatsOS('recebido', o));
      $('[data-abrir]', s.el).onclick = () => { s.close(); ficha(o.id); };
    };
  }

  // ------------------------------------------------------------ ficha da OS
  function ficha(id) {
    const o = DB.os(id); if (!o) return;
    UI.fecharTodos();
    const c = DB.cliente(o.clienteId), tec = DB.U.perfil === 'tecnico', adm = DB.pode('custo'), fala = DB.pode('mensagemCliente');
    const meu = !tec || o.tecnicoId === DB.U.id;
    const orc = o.orcamento;
    const H = DB.hoje();
    const acoes = [];
    const B = (k, txt, cls = '', ic) => acoes.push(`<button class="btn ${cls}" data-a="${k}">${ic ? icon(ic, 15) : ''}${txt}</button>`);
    if (o.status === 'analise') { if (o.garantiaDe || o.interna) { if (meu) B('reparo', 'Iniciar reparo', 'primary', 'tool'); } else B('orc', orc ? 'Editar orçamento' : 'Fazer orçamento', 'primary', 'edit'); }
    if (o.status === 'orcamento') { if (fala) B('wa_orc', 'Reenviar orçamento', 'wa', 'message'); B('link', 'Abrir link de aprovação', '', 'link'); if (!tec) { B('aprovar', 'Aprovar no balcão', 'ok', 'check'); B('recusar', 'Recusar', 'danger', 'x'); } B('orc', 'Editar orçamento', 'ghost', 'edit'); }
    if (o.status === 'aprovado' && meu) { B('reparo', 'Iniciar reparo', 'primary', 'tool'); B('peca', 'Aguardar peça', '', 'package'); }
    if (o.status === 'aguardando_peca') { B('reparo', 'Peça chegou: iniciar reparo', 'primary', 'tool'); if (fala) B('wa_peca', 'Avisar previsão', 'wa', 'message'); }
    if (o.status === 'em_reparo' && meu) { B('pronto', 'Concluir reparo', 'primary', 'check'); B('peca', 'Aguardar peça', '', 'package'); }
    if (o.status === 'pronto' && !o.interna) { if (DB.pode('entregar')) B('entregar', 'Entregar e receber', 'primary', 'cart'); if (fala) B('wa_pronto', 'Avisar no WhatsApp', 'wa', 'message'); }
    if (o.status === 'entregue' && !o.interna && !o.semReparo && o.garantiaAte && o.garantiaAte >= H) B('garantia', `Retorno em garantia (até ${F.dataCurta(o.garantiaAte)})`, '', 'shield');
    if (o.status === 'entregue' && o.vendaId && !o.semReparo && !tec) B('termo', 'Termo de garantia', 'ghost', 'doc');
    const pecasOS = orc ? orc.itens.filter(i => i.tipo === 'peca') : [];
    if (pecasOS.length && ['em_reparo', 'pronto', 'entregue'].includes(o.status)) B('rma', 'Peça com defeito (RMA)', 'ghost', 'undo');

    const T = o.termoRisco;
    const extrasTL = !T ? [] : [T.assinadoEm ? { dt: T.assinadoEm, tit: 'Termo de risco assinado', cls: 'ok', quem: `Cliente · ${T.forma === 'tela' ? 'na tela' : 'no papel'}`, obs: T.riscos.join('; ') } : null,
      T.ocorrido ? { dt: T.ocorrido.em, tit: 'O risco avisado aconteceu', cls: 'red', quem: DB.nomeUsuario(T.ocorrido.usuarioId), obs: T.ocorrido.obs } : null].filter(Boolean);
    const tl = o.historico.map(h => ({ dt: h.dt, tit: DB.OS_ST[h.para] || h.para, cls: h.para === 'pronto' || h.para === 'entregue' ? 'ok' : '', quem: h.cliente ? 'Cliente' : DB.nomeUsuario(h.usuarioId), obs: h.obs }))
      .concat(extrasTL).sort((a, b) => b.dt.localeCompare(a.dt))
      .map(h => `<div class="tl-i ${h.cls}"><b>${e(h.tit)}</b><span>${F.dataHora(h.dt)} · ${e(h.quem)}</span>${h.obs ? `<div class="obs">${e(h.obs)}</div>` : ''}</div>`).join('');
    const cardTermo = !T ? '' : `<div class="card pad tr-card ${T.assinadoEm ? '' : 'pend'}"><div class="sec-t">${icon('doc', 14)} Termo de responsabilidade</div>
        <ul class="tr-lista">${T.riscos.concat(T.obs ? [T.obs] : []).map(r => `<li>${e(r)}</li>`).join('')}</ul>
        ${T.assinadoEm ? `<div class="tr-st ok">${icon('check', 14)} Assinado pelo cliente ${T.forma === 'tela' ? 'na tela' : 'no papel'} em ${F.dataHora(T.assinadoEm)}${T.assinadoPor ? ` · conferido por ${e(DB.nomeUsuario(T.assinadoPor))}` : ''}</div>${T.forma === 'tela' ? `<div class="tr-ass">${UI.assinaturaSVG(T.assinatura, 190)}</div>` : ''}`
          : `<div class="tr-st pend">${icon('alert', 14)} Falta a assinatura do cliente no termo impresso.</div>`}
        ${T.ocorrido ? `<div class="alert warn mt-s">${icon('alert', 15)}<div><b>O risco aconteceu</b> · ${F.dataHora(T.ocorrido.em)}<br>${e(T.ocorrido.obs)}</div></div>` : ''}
        <div class="row wrap mt-s"><button class="btn sm" data-tr="print">${icon('printer', 14)} Imprimir termo</button>${!T.assinadoEm && !tec ? `<button class="btn sm ok" data-tr="ok">${icon('check', 14)} Cliente assinou</button>` : ''}${!T.ocorrido && o.status !== 'entregue' ? `<button class="btn sm ghost" data-tr="ocorreu">${icon('alert', 14)} O risco aconteceu</button>` : ''}</div></div>`;
    const ck = Object.entries(o.checklistEntrada || {});
    const custo = DB.custoPecasOS(o);
    const msgs = Object.keys(DB.MSG_NOMES).filter(k => k !== 'orcamento' || o.orcamento);
    const m = UI.modal({
      title: `OS #${o.num} · ${DB.descOS(o)}`, size: 'xwide',
      sub: `${UI.badge(o.status)} ${o.prioridade === 'urgente' ? '<span class="tag-u">Urgente</span>' : ''} ${o.garantiaDe ? `<span class="tag-g">Garantia da OS #${(DB.os(o.garantiaDe) || {}).num}</span>` : ''} ${o.interna ? '<span class="tag-i">OS interna</span>' : ''} ${o.semReparo ? '<span class="pill">devolução sem reparo</span>' : ''} ${T ? (T.assinadoEm ? '<span class="tag-r">Termo de risco assinado</span>' : '<span class="tag-u">Termo sem assinatura</span>') : ''} · aberta ${F.dataHora(o.dt)}`,
      body: `
        <div class="os-acts mb">${acoes.join('')}</div>
        <div class="grid g-main">
          <div class="col" style="gap:14px">
            <div class="card pad">
              <dl class="kv">
                <dt>Cliente</dt><dd>${c ? `<a href="#" data-cli="${c.id}">${e(c.nome)}</a> · ${F.fone(c.telefone)}` : 'Loja (revisão de seminovo)'}</dd>
                <dt>Aparelho</dt><dd>${e(DB.descOS(o))} ${e(o.aparelho.cor)}</dd>
                <dt>IMEI</dt><dd class="mono">${o.aparelho.imei ? `<a href="#" data-imei="${o.aparelho.imei}">${F.imei(o.aparelho.imei)}</a>` : '—'}</dd>
                <dt>Defeito relatado</dt><dd>${e([o.defeitos.join(', '), o.defeitoRelatado].filter(Boolean).join(' · '))}</dd>
                ${o.diagnostico ? `<dt>Diagnóstico</dt><dd>${e(o.diagnostico)}</dd>` : ''}
                <dt>Senha / padrão</dt><dd>${o.senha ? e(o.senha) : '—'} ${o.padraoDesenho ? `<span class="pill">padrão ${o.padraoDesenho.replace(/-/g, '→')}</span>` : ''}</dd>
                <dt>Acessórios deixados</dt><dd>${o.acessoriosDeixados.length ? e(o.acessoriosDeixados.join(', ')) : 'Nenhum'}</dd>
                ${o.taxaDiagnostico && !tec ? `<dt>Taxa de diagnóstico</dt><dd>${F.moeda(o.taxaDiagnostico)}</dd>` : ''}
                ${o.garantiaAte ? `<dt>Garantia</dt><dd>até ${F.data(o.garantiaAte)} ${o.garantiaAte >= H ? UI.badge('a_venda', 'ativa') : UI.badge('vendido', 'vencida')}</dd>` : ''}
              </dl>
            </div>
            <div class="card">
              <div class="card-h"><h3>Orçamento</h3>${orc && orc.enviadoEm ? `<span class="sub">enviado ${F.dataHora(orc.enviadoEm)}</span>` : ''}${o.aprovacao && o.aprovacao.status !== 'pendente' ? `<span style="margin-left:auto">${UI.badge(o.aprovacao.status === 'aprovado' ? 'aceita' : 'recusada', o.aprovacao.status === 'aprovado' ? 'Aprovado' : 'Recusado')} <span class="xs muted">${DB.CANAIS[o.aprovacao.canal] || ''}</span></span>` : ''}</div>
              <div class="card-b">${orc && orc.itens.length ? `<table class="t"><thead><tr><th>Item</th><th class="r">Qtd</th>${tec ? '' : '<th class="r">Valor</th>'}${adm ? '<th class="r">Custo</th>' : ''}</tr></thead><tbody>
                ${orc.itens.map(i => `<tr><td>${e(i.desc)}${i.tipo === 'peca' ? `<div class="sub">${e((DB.peca(i.pecaId) || {}).qualidade || '')} · ${DB.disponivel(i.pecaId)} livre(s) no estoque</div>` : '<div class="sub">mão de obra</div>'}</td><td class="r">${i.qtd}</td>${tec ? '' : `<td class="r">${F.moeda(i.valor * i.qtd)}</td>`}${adm ? `<td class="r muted">${F.moeda((i.custo || 0) * i.qtd)}</td>` : ''}</tr>`).join('')}
                </tbody>${tec ? '' : `<tfoot><tr><td>Total${o.semReparo ? ' (não aprovado)' : ''}</td><td></td><td class="r">${F.moeda(orc.total)}</td>${adm ? `<td class="r">${F.moeda(custo)}</td>` : ''}</tr></tfoot>`}</table>
                ${adm && orc.total ? `<div class="xs muted mt-s adm-only">Margem bruta (só o ADM vê): <b>${F.moeda(orc.total - custo)}</b> · ${F.pct((orc.total - custo) / orc.total * 100)}</div>` : ''}
                ${o.aprovacao && o.aprovacao.motivoRecusa ? `<div class="alert err mt-s">${icon('x', 15)} Motivo da recusa: ${e(o.aprovacao.motivoRecusa)}</div>` : ''}
                ${o.pecasAguardando.length ? `<div class="alert warn mt-s">${icon('package', 15)}<div>Aguardando: ${o.pecasAguardando.map(p => `${e(p.desc)} (pedido ${F.dataCurta(p.pedidoEm)}, previsão ${F.dataCurta(p.previsao)})`).join('; ')}</div></div>` : ''}`
                : UI.empty('Orçamento ainda não feito.', 'edit')}</div>
            </div>
            ${cardTermo}
            ${ck.length || o.fotosEntrada.length ? `<div class="card pad"><div class="sec-t">Checklist de entrada</div>
              <div class="ck-grid">${ck.map(([k, v]) => `<span class="small">${v === 'ok' ? `<span class="txt-ok">${icon('check', 12)}</span>` : v === 'defeito' ? `<span class="txt-danger">${icon('x', 12)}</span>` : '<span class="muted">–</span>'} ${e(k)}${v === 'nt' ? ' <span class="muted">(não testado)</span>' : ''}</span>`).join('')}</div>
              ${o.fotosEntrada.length ? `<div class="sec-t">Fotos de entrada</div><div class="fotos-view">${o.fotosEntrada.map(src => `<img src="${src}" alt="Foto de entrada">`).join('')}</div>` : ''}</div>` : ''}
          </div>
          <div class="col" style="gap:14px">
            <div class="card pad"><div class="sec-t">Bancada</div>
              <div class="form-grid" style="grid-template-columns:1fr 1fr">
                <div class="field"><label>Técnico</label><select class="select" data-ed="tecnicoId" ${tec || o.status === 'entregue' ? 'disabled' : ''}>${DB.tecnicos().map(t => `<option value="${t.id}" ${t.id === o.tecnicoId ? 'selected' : ''}>${e(t.nome)}</option>`).join('')}</select></div>
                <div class="field"><label>Prioridade</label><select class="select" data-ed="prioridade" ${o.status === 'entregue' ? 'disabled' : ''}><option value="normal">Normal</option><option value="urgente" ${o.prioridade === 'urgente' ? 'selected' : ''}>Urgente</option></select></div>
                <div class="field span2"><label>Previsão de entrega</label><input type="date" class="input" data-ed="previsao" value="${o.previsao}" ${o.status === 'entregue' ? 'disabled' : ''}></div>
              </div>
            </div>
            <div class="card pad"><div class="sec-t">Linha do tempo</div><div class="timeline">${tl}</div></div>
            ${DB.osAcompanhavel(o) ? `<div class="card pad"><div class="sec-t">Área do cliente</div><p class="xs muted" style="margin:0 0 8px">Página pública para o cliente acompanhar o conserto, sem senha. Vai no QR code da via impressa.</p>
              <div class="row wrap">${fala ? `<button class="btn sm" data-ac="copiar">${icon('copy', 14)} Link do cliente</button>` : ''}<button class="btn sm" data-ac="abrir">${icon('link', 14)} Abrir página do cliente</button></div></div>` : ''}
            ${c && fala ? `<div class="card pad"><div class="sec-t">Mensagens de WhatsApp</div><div class="col" style="gap:6px">${msgs.map(k => `<button class="btn sm ghost" style="justify-content:flex-start" data-msg="${k}">${icon('message', 14)} ${DB.MSG_NOMES[k]}</button>`).join('')}</div></div>` : ''}
            <div class="card pad"><div class="sec-t">Impressão</div><div class="row wrap"><button class="btn sm" data-p="via">${icon('printer', 14)} Via da OS</button>${orc && !tec ? `<button class="btn sm" data-p="orc">${icon('printer', 14)} Orçamento</button>` : ''}</div></div>
          </div>
        </div>`
    });
    const reabrir = () => { App.refresh(); ficha(o.id); };
    $$('[data-ed]', m.el).forEach(inp => inp.onchange = () => { if (UI.run(() => DB.editarOS(o.id, { [inp.dataset.ed]: inp.value }), 'OS atualizada.')) App.refresh(); });
    $$('[data-msg]', m.el).forEach(b => b.onclick = () => UI.abrirWhats(DB.whatsOS(b.dataset.msg, o)));
    $$('[data-ac]', m.el).forEach(b => b.onclick = () => b.dataset.ac === 'copiar' ? UI.copiar(DB.linkAcompanhar(o), 'Link do cliente copiado! Cole no WhatsApp do cliente.') : window.open(DB.linkAcompanhar(o), '_blank'));
    $$('[data-p]', m.el).forEach(b => b.onclick = () => b.dataset.p === 'via' ? Print.abrir(`Via da OS #${o.num}`, Print.viaOS(o)) : Print.abrir(`Orçamento · OS #${o.num}`, Print.orcamento(o)));
    $$('[data-tr]', m.el).forEach(b => b.onclick = () => {
      const a = b.dataset.tr;
      if (a === 'print') return Print.abrir(`Termo de responsabilidade · OS #${o.num}`, Print.termoRisco(o));
      if (a === 'ok') { if (UI.run(() => DB.confirmarTermoPapel(o.id), 'Assinatura do termo registrada.')) reabrir(); return; }
      UI.form({ title: `O risco aconteceu · OS #${o.num}`, sub: 'Fica registrado na OS e o dono é avisado no painel. O cliente já estava ciente pelo termo.', cols: 1, submit: 'Registrar',
        fields: [{ name: 'obs', label: 'O que aconteceu?', type: 'textarea', placeholder: 'Ex.: a tela soltou ao abrir e trincou no canto; cliente avisado por WhatsApp' }],
        onSubmit: d => { const r = UI.run(() => DB.registrarRiscoOcorrido(o.id, d.obs), 'Registrado na OS.'); if (r) reabrir(); return r; } });
    });
    const cl = $('[data-cli]', m.el); if (cl) cl.onclick = ev => { ev.preventDefault(); Pages.clientes.ficha(cl.dataset.cli); };
    const im = $('[data-imei]', m.el); if (im) im.onclick = ev => { ev.preventDefault(); historicoAparelho(o.aparelho.imei); };
    $$('[data-a]', m.el).forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'orc') return orcamento(o.id);
      if (a === 'wa_orc') return UI.abrirWhats(DB.whatsOS('orcamento', o));
      if (a === 'wa_peca') return UI.abrirWhats(DB.whatsOS('aguardando_peca', o));
      if (a === 'wa_pronto') return UI.abrirWhats(DB.whatsOS(F.diasEntre(F.diaLocal(DB.ultimaEntrada(o, 'pronto') || o.dt), H) > DB.S.cfg.alertas.prontoDias ? 'lembrete' : 'pronto', o));
      if (a === 'link') return window.open(DB.linkAprovacao(o), '_blank');
      if (a === 'aprovar') { const r = UI.run(() => DB.aprovar(o.id, 'balcao')); if (r) { UI.toast(r.status === 'aguardando_peca' ? 'Aprovado. Falta peça: OS em "Aguardando peça" e na lista de cotação.' : 'Orçamento aprovado. OS na fila da bancada.', 'info'); reabrir(); } return; }
      if (a === 'recusar') return recusar(o);
      if (a === 'reparo') { const r = UI.run(() => DB.moverOS(o.id, 'em_reparo')); if (r) { UI.toast('OS em reparo. Peças reservadas.'); reabrir(); } return; }
      if (a === 'peca') { const r = UI.run(() => DB.moverOS(o.id, 'aguardando_peca')); if (r) reabrir(); return; }
      if (a === 'pronto') { m.close(); return concluir(o); }
      if (a === 'entregar') { m.close(); return App.go('vender', { os: o.id }); }
      if (a === 'garantia') { m.close(); return nova({ garantiaDe: o.id }); }
      if (a === 'termo') { const v = DB.venda(o.vendaId); return Print.abrir('Termo de garantia', Print.termoGarantia(v)); }
      if (a === 'rma') return Pages.estoque.novaRMA({ osId: o.id, pecaId: pecasOS[0].pecaId });
    });
  }
  function recusar(o) {
    UI.form({ title: `Recusar orçamento da OS #${o.num}`, sub: 'O aparelho volta para retirada sem reparo' + (o.taxaDiagnostico ? `, com taxa de diagnóstico de ${F.moeda(o.taxaDiagnostico)}.` : '.'), cols: 1, danger: true, submit: 'Registrar recusa',
      fields: [{ name: 'motivo', label: 'Motivo', type: 'textarea', placeholder: 'Ex.: achou caro, vai comprar um aparelho novo' }],
      onSubmit: d => { const r = UI.run(() => DB.recusar(o.id, d.motivo, 'balcao')); if (r) { UI.toast('Recusa registrada. OS em "Pronto p/ retirada" (devolução).'); App.refresh(); ficha(o.id); } return r; } });
  }
  function historicoAparelho(imei) {
    const ap = DB.buscarAparelhoIMEI(imei);
    if (ap) return Pages.seminovos.ficha(ap.id);
    const hist = DB.historicoIMEI(imei);
    UI.modal({ title: 'Histórico do aparelho', sub: 'IMEI ' + F.imei(imei), body: `<div class="timeline">${hist.map(o => `<div class="tl-i"><b>OS #${o.num} · ${e(DB.descOS(o))}</b><span>${F.data(o.dt)} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)} · ${DB.OS_ST[o.status]}</span></div>`).join('')}</div>` });
  }

  // ------------------------------------------------------------ orçamento
  function orcamento(id) {
    const o = DB.os(id); if (!o) return;
    const adm = DB.pode('custo'), atendente = DB.U.perfil === 'atendente', zero = o.garantiaDe || o.interna, envia = zero || DB.pode('mensagemCliente');
    const compat = DB.pecasCompativeis(o.aparelho.modelo);
    const outras = DB.S.pecas.filter(p => !compat.includes(p));
    let itens = o.orcamento ? o.orcamento.itens.map(i => Object.assign({}, i)) : [];
    if (!itens.length) {
      const cat = { 'Tela quebrada': 'Tela', 'Bateria viciada': 'Bateria', 'Não carrega': 'Conector', 'Câmera': 'Câmera', 'Botão': 'Flex' }[o.defeitos[0]];
      const p = cat && compat.filter(x => x.categoria === cat).sort((a, b) => DB.disponivel(b.id) - DB.disponivel(a.id))[0];
      if (p) itens.push({ tipo: 'peca', pecaId: p.id, desc: p.nome, qtd: 1, valor: zero ? 0 : p.precoSugerido, custo: p.custo });
      itens.push({ tipo: 'mao_obra', pecaId: null, desc: 'Mão de obra', qtd: 1, valor: zero ? 0 : 100, custo: 0 });
    }
    const optPeca = sel => `<option value="">Escolha a peça…</option><optgroup label="Compatíveis com ${e(o.aparelho.modelo)}">${compat.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.nome)} · ${p.qualidade} · ${DB.disponivel(p.id)} disp.</option>`).join('')}</optgroup>
      <optgroup label="Outras peças">${outras.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.nome)} · ${p.qualidade} · ${DB.disponivel(p.id)} disp.</option>`).join('')}</optgroup>`;
    const m = UI.modal({
      title: `Orçamento · OS #${o.num}`, sub: `${e(DB.descOS(o))} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)}${zero ? ' · <b>sem custo para o cliente</b>' : ''}`, size: 'wide',
      body: `<div class="field"><label>Diagnóstico técnico</label><textarea class="input" name="diag" rows="2" ${atendente ? 'readonly placeholder="Preenchido pelo técnico"' : 'placeholder="O que o técnico encontrou"'}>${e(o.diagnostico || '')}</textarea>${atendente ? '<div class="hint">A atendente ajusta só os valores.</div>' : ''}</div>
        <div class="sec-t mt">Itens</div><div id="orc-itens"></div>
        <div class="row wrap mt-s"><button class="btn sm" data-add="peca">${icon('package', 14)} Peça do estoque</button><button class="btn sm" data-add="mao_obra">${icon('tool', 14)} Mão de obra</button>
          <div class="field" style="margin-left:auto;flex-direction:row;align-items:center;gap:8px"><label for="orc-val">Validade</label><select class="select" id="orc-val" style="width:auto">${[3, 5, 7, 10, 15].map(d => `<option value="${d}" ${(o.orcamento ? o.orcamento.validadeDias : 7) === d ? 'selected' : ''}>${d} dias</option>`).join('')}</select></div></div>
        <div class="orc-tot"><div><div class="xs muted">Total para o cliente</div><b id="orc-total"></b></div>${adm ? '<div class="r small adm-only" id="orc-marg"></div>' : ''}</div>`,
      footer: `${envia ? '' : '<span class="xs muted" style="margin-right:auto">O dono ou a atendente envia ao cliente.</span>'}<button class="btn" data-close>Cancelar</button><button class="btn ${envia ? '' : 'primary'}" data-salvar>${envia ? 'Salvar' : 'Salvar orçamento'}</button>${envia ? `<button class="btn primary" data-enviar>${icon('message', 15)} ${zero ? 'Salvar e aprovar' : 'Enviar orçamento'}</button>` : ''}`
    });
    const box = $('#orc-itens', m.el);
    const desenhar = () => {
      box.innerHTML = itens.map((i, k) => {
        const p = i.pecaId && DB.peca(i.pecaId);
        const disp = p ? DB.disponivel(p.id) : null;
        return `<div class="orc-row" data-k="${k}">
          ${i.tipo === 'peca' ? `<select class="select" data-f="pecaId">${optPeca(i.pecaId)}</select>` : `<input class="input" data-f="desc" value="${e(i.desc)}" placeholder="Descrição da mão de obra">`}
          <input class="input num" data-f="qtd" value="${i.qtd}" inputmode="numeric" aria-label="Quantidade">
          <input class="input num" data-f="valor" value="${F.num(i.valor, 2)}" inputmode="decimal" aria-label="Valor unitário" ${zero ? 'disabled' : ''}>
          <button class="icon-btn" data-rm="${k}" aria-label="Remover">${icon('trash', 15)}</button>
          ${p ? `<div class="meta">${p.qualidade} · ${disp > 0 ? `${disp} disponível(is)` : '<span class="txt-danger">sem estoque: a OS vai para "Aguardando peça" ao aprovar</span>'} · sugerido ${F.moeda(p.precoSugerido)}${adm ? ` · <span class="adm-only">custo ${F.moeda(p.custo)} · margem ${F.pct(i.valor ? (i.valor - p.custo) / i.valor * 100 : 0)}</span>` : ''}</div>` : ''}
        </div>`;
      }).join('') || '<div class="muted small">Nenhum item.</div>';
      $$('[data-f]', box).forEach(inp => inp.onchange = () => {
        const k = +inp.closest('.orc-row').dataset.k, f = inp.dataset.f, it = itens[k];
        if (f === 'pecaId') { const p = DB.peca(inp.value); if (p) Object.assign(it, { pecaId: p.id, desc: p.nome, valor: zero ? 0 : p.precoSugerido, custo: p.custo }); }
        else if (f === 'qtd') it.qtd = Math.max(1, Math.round(F.parseNum(inp.value) || 1));
        else if (f === 'valor') it.valor = Math.max(0, F.parseNum(inp.value) || 0);
        else it.desc = inp.value;
        desenhar();
      });
      $$('[data-rm]', box).forEach(b => b.onclick = () => { itens.splice(+b.dataset.rm, 1); desenhar(); });
      const tot = itens.reduce((s, i) => s + (i.valor || 0) * i.qtd, 0), cus = itens.reduce((s, i) => s + (i.tipo === 'peca' ? (DB.peca(i.pecaId) || {}).custo || 0 : 0) * i.qtd, 0);
      $('#orc-total', m.el).textContent = F.moeda(tot);
      if (adm) $('#orc-marg', m.el).innerHTML = `Custo das peças ${F.moeda(cus)}<br>Margem <b>${F.moeda(tot - cus)}</b> (${F.pct(tot ? (tot - cus) / tot * 100 : 0)})`;
    };
    desenhar();
    $$('[data-add]', m.el).forEach(b => b.onclick = () => { itens.push(b.dataset.add === 'peca' ? { tipo: 'peca', pecaId: null, desc: '', qtd: 1, valor: 0, custo: 0 } : { tipo: 'mao_obra', pecaId: null, desc: 'Mão de obra', qtd: 1, valor: zero ? 0 : 80, custo: 0 }); desenhar(); });
    const salvar = () => UI.run(() => DB.salvarOrcamento(o.id, { itens, validadeDias: +$('#orc-val', m.el).value, diagnostico: atendente ? undefined : $('[name=diag]', m.el).value }));
    $('[data-salvar]', m.el).onclick = () => { if (salvar()) { UI.toast('Orçamento salvo.'); m.close(); App.refresh(); ficha(o.id); } };
    if (envia) $('[data-enviar]', m.el).onclick = () => {
      if (!salvar()) return;
      const r = UI.run(() => DB.enviarOrcamento(o.id));
      if (!r) return;
      m.close(); App.refresh();
      if (zero) { UI.toast(r.status === 'aguardando_peca' ? 'Aprovado. Falta peça: OS em "Aguardando peça".' : 'Aprovado. OS na fila da bancada.', 'info'); ficha(o.id); return; }
      UI.abrirWhats(DB.whatsOS('orcamento', r));
      UI.toast('Orçamento enviado. O link de aprovação foi junto na mensagem.', 'info');
      ficha(o.id);
    };
  }

  return { title: 'Assistência técnica', render, nova, ficha, orcamento, cardOS, ligarCards, moverPara, COLS, historicoAparelho };
})();

window.Pages = window.Pages || {};
Pages.clientes = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let filtro = 'todos', busca = '', ordem = 'ultima', limite = 60;
  const FILTROS = [['todos', 'Todos'], ['ativo', 'Ativos'], ['em_risco', 'Em risco'], ['sumido', 'Sumidos'], ['novo', 'Novos'], ['clube', 'Clube'], ['aniver', 'Aniversariantes do mês']];

  function passa(c, f) {
    if (f === 'todos') return true;
    if (f === 'clube') return !!c.assinatura;
    if (f === 'aniver') return c.cliente.nascimento && c.cliente.nascimento.slice(5, 7) === DB.hoje().slice(5, 7);
    return c.status === f;
  }
  function msgPara(c) {
    if (c.status === 'sumido' || c.status === 'em_risco') return DB.msgCliente(c.cliente, 'sumido');
    if (c.cliente.nascimento && c.cliente.nascimento.slice(5, 7) === DB.hoje().slice(5, 7)) return DB.msgCliente(c.cliente, 'aniversario');
    return '';
  }

  function render(root, params, opts) {
    if (!(opts && opts.refresh)) {
      if (params.f) filtro = params.f;
      else if (!params.id) filtro = 'todos';
      limite = 60;
    }
    const todos = DB.vwClientes();
    const cont = {};
    FILTROS.forEach(([k]) => { cont[k] = todos.filter(c => passa(c, k)).length; });
    const q = F.semAcento(busca.trim()), dig = busca.replace(/\D/g, '');
    let lista = todos.filter(c => passa(c, filtro) && (!q || F.semAcento(c.cliente.nome).includes(q) || (dig.length >= 3 && c.cliente.whatsapp.includes(dig))));
    const ORD = {
      ultima: (a, b) => (b.ultima || '').localeCompare(a.ultima || ''),
      visitas: (a, b) => b.visitas - a.visitas,
      gasto: (a, b) => b.gasto - a.gasto,
      sem_vir: (a, b) => (b.dias_sem_vir == null ? -1 : b.dias_sem_vir) - (a.dias_sem_vir == null ? -1 : a.dias_sem_vir),
      nome: (a, b) => a.cliente.nome.localeCompare(b.cliente.nome)
    };
    lista.sort(ORD[ordem]);
    const sumidos = todos.filter(c => c.status === 'sumido' && c.visitas >= 2);

    root.innerHTML = `
      ${filtro === 'sumido' && sumidos.length ? `<div class="alert warn mb">${icon('repeat', 16)}<div><b>${sumidos.length} clientes de casa sumiram.</b> Clique em "Chamar" para abrir o WhatsApp com a mensagem "sentimos sua falta" e o link de agendamento. Comece pelos que gastavam mais.</div></div>` : ''}
      <div class="toolbar">
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="cl-q" placeholder="Buscar por nome ou WhatsApp" value="${e(busca)}"></div>
        <select class="select" id="cl-ord" style="width:auto" aria-label="Ordenar">
          ${[['ultima', 'Última visita'], ['sem_vir', 'Mais tempo sem vir'], ['visitas', 'Mais visitas'], ['gasto', 'Maior gasto'], ['nome', 'Nome']].map(([v, l]) => `<option value="${v}" ${ordem === v ? 'selected' : ''}>Ordenar: ${l}</option>`).join('')}
        </select>
        <button class="btn" id="cl-csv">${icon('download', 16)} Exportar</button>
        <button class="btn primary" id="cl-novo">${icon('plus', 16)} Novo cliente</button>
      </div>
      <div class="chips mb">${FILTROS.map(([k, l]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${l}<span class="count">${cont[k]}</span></button>`).join('')}</div>
      <div class="card">
        <div class="table-wrap"><table class="t"><thead><tr><th>Cliente</th><th>Última visita</th><th class="r">Vem a cada</th><th class="r">Visitas</th><th class="r">Gasto</th><th>Profissional</th><th>Situação</th><th></th></tr></thead>
        <tbody>${lista.slice(0, limite).map(c => {
          const b = c.barbeiro_pref && DB.barbeiro(c.barbeiro_pref), msg = msgPara(c);
          const link = msg && c.cliente.aceita_msg !== false ? UI.whatsLink(c.cliente.whatsapp, msg) : null;
          return `<tr class="click" data-id="${c.cliente.id}">
            <td><b>${e(c.cliente.nome)}</b> ${c.assinatura ? `<span title="Clube">${icon('crown', 13)}</span>` : ''}<div class="sub">${F.whats(c.cliente.whatsapp)}</div></td>
            <td>${c.ultima ? F.data(c.ultima) + `<div class="sub">há ${c.dias_sem_vir} dia(s)</div>` : '<span class="muted">—</span>'}</td>
            <td class="r">${c.intervalo ? F.num(c.intervalo, 0) + ' dias' : '—'}</td>
            <td class="r">${c.visitas}</td><td class="r">${F.moeda(c.gasto)}</td>
            <td>${b ? `<span class="dot-c" style="background:${b.cor};margin-right:6px"></span>${e(b.nome.split(' ')[0])}` : '—'}</td>
            <td>${UI.badge(c.status)}${c.proximo ? `<div class="sub">volta ${DB.quando(c.proximo.data)}</div>` : ''}</td>
            <td class="r">${link ? `<a class="btn sm" href="${link}" target="_blank" rel="noopener" data-stop>${icon('message', 14)} ${c.status === 'sumido' || c.status === 'em_risco' ? 'Chamar' : 'Parabéns'}</a>` : ''}</td></tr>`;
        }).join('') || `<tr><td colspan="8">${UI.empty('Nenhum cliente encontrado.', 'users')}</td></tr>`}</tbody></table></div>
        ${lista.length > limite ? `<div class="c" style="padding:12px"><button class="btn" id="cl-mais">Mostrar mais (${lista.length - limite} restantes)</button></div>` : ''}
      </div>
      <div class="xs muted mt-s">Situação: <b>em risco</b> = passou 1,5× do intervalo de costume sem voltar; <b>sumido</b> = passou 2× (e mais de 45 dias). Quem já tem horário marcado conta como ativo.</div>`;

    const qi = $('#cl-q', root);
    qi.oninput = UI.debounce(() => { busca = qi.value; limite = 60; App.refresh(); setTimeout(() => { const n = $('#cl-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 0); }, 200);
    $('#cl-ord', root).onchange = ev => { ordem = ev.target.value; App.refresh(); };
    $$('[data-f]', root).forEach(b => b.onclick = () => { filtro = b.dataset.f; limite = 60; App.refresh(); });
    $$('tr[data-id]', root).forEach(tr => tr.onclick = ev => { if (!ev.target.closest('[data-stop]')) ficha(tr.dataset.id); });
    const mais = $('#cl-mais', root);
    if (mais) mais.onclick = () => { limite += 100; App.refresh(); };
    $('#cl-novo', root).onclick = () => editar();
    $('#cl-csv', root).onclick = () => UI.exportCSV('clientes-' + filtro, [
      { label: 'Nome', get: c => c.cliente.nome }, { label: 'WhatsApp', get: c => F.whats(c.cliente.whatsapp) },
      { label: 'Última visita', get: c => c.ultima ? F.data(c.ultima) : '' }, { label: 'Dias sem vir', get: c => c.dias_sem_vir },
      { label: 'Intervalo médio (dias)', get: c => c.intervalo ? Math.round(c.intervalo) : '' }, { label: 'Visitas', get: c => c.visitas },
      { label: 'Gasto total', get: c => F.r2(c.gasto) }, { label: 'Situação', get: c => UI.SIT[c.status][0] }, { label: 'Clube', get: c => c.assinatura ? 'sim' : '' }
    ], lista);
    if (params.id && !(opts && opts.refresh)) setTimeout(() => ficha(params.id), 50);
  }

  function ficha(id) {
    const c = DB.cliente(id);
    if (!c) return;
    const r = DB.recorrencia(id), ass = DB.assinaturaDe(id), hist = DB.historicoCliente(id);
    const b = r.barbeiro_pref && DB.barbeiro(r.barbeiro_pref);
    const msg = msgPara(Object.assign({ cliente: c }, r));
    const link = UI.whatsLink(c.whatsapp, msg);
    const idade = c.nascimento ? Math.floor(F.diasEntre(c.nascimento, DB.hoje()) / 365.25) : null;
    const m = UI.modal({
      title: c.nome, sub: `${F.whats(c.whatsapp)}${idade != null ? ' · ' + idade + ' anos' : ''} · cliente desde ${F.data(c.criado_em)}`, size: 'wide',
      body: `
        <div class="row wrap" style="gap:8px">${UI.badge(r.status)}${ass ? `<span class="badge tone-lime">${icon('crown', 12)} ${e(DB.plano(ass.plano_id).nome)}</span>` : ''}${b ? `<span class="badge plain tone-blue">Atendida por ${e(b.nome.split(' ')[0])}</span>` : ''}${c.aceita_msg === false ? '<span class="badge tone-red">Não quer receber mensagens</span>' : ''}</div>
        <div class="stat-row mt">
          <div class="stat"><div class="l">Visitas</div><div class="v">${r.visitas}</div></div>
          <div class="stat"><div class="l">Vem a cada</div><div class="v">${r.intervalo ? F.num(r.intervalo, 0) + ' dias' : '—'}</div></div>
          <div class="stat"><div class="l">Sem vir há</div><div class="v">${r.dias_sem_vir != null ? r.dias_sem_vir + ' dias' : '—'}</div></div>
          <div class="stat"><div class="l">Gasto total</div><div class="v">${F.moeda(r.gasto)}</div></div>
          <div class="stat"><div class="l">Ticket médio</div><div class="v">${F.moeda(r.ticket)}</div></div>
          <div class="stat"><div class="l">Faltas</div><div class="v ${r.faltas >= 2 ? 'trend-down' : ''}">${r.faltas}</div></div>
        </div>
        ${c.obs ? `<div class="alert info mt">${icon('scissors', 16)}<div><b>Ficha:</b> ${e(c.obs)}</div></div>` : ''}
        ${r.proximo ? `<div class="alert ok mt">${icon('calendar', 16)}<div>Próximo horário: <b>${F.dataLonga(r.proximo.data)} às ${r.proximo.inicio}</b> com ${e(DB.barbeiro(r.proximo.barbeiro_id).nome.split(' ')[0])}.</div></div>` : ''}
        <div class="section-label mt">Histórico</div>
        <div class="table-wrap" style="border:1px solid var(--border);border-radius:12px;max-height:300px"><table class="t"><thead><tr><th>Data</th><th>Serviços</th><th>Profissional</th><th>Situação</th><th class="r">Valor</th></tr></thead><tbody>
          ${hist.slice(0, 40).map(a => { const cm = a.comanda_id && DB.comanda(a.comanda_id); return `<tr><td class="nowrap">${F.data(a.data)} <span class="sub">${a.inicio}</span></td><td class="small">${e(DB.nomesServicos(a.servicos))}</td><td>${e(DB.barbeiro(a.barbeiro_id).nome.split(' ')[0])}</td><td>${UI.badge(a.status)}</td><td class="r">${cm && cm.status === 'finalizada' ? F.moeda(cm.total) : '—'}</td></tr>`; }).join('') || `<tr><td colspan="5">${UI.empty('Ainda sem visitas.')}</td></tr>`}
        </tbody></table></div>`,
      footer: `<button class="btn left" id="fi-ed">${icon('edit', 16)} Editar</button>
        ${link ? `<a class="btn" href="${link}" target="_blank" rel="noopener">${icon('message', 16)} ${msg ? (r.status === 'sumido' || r.status === 'em_risco' ? 'Chamar de volta' : 'Mandar parabéns') : 'WhatsApp'}</a>` : ''}
        <button class="btn primary" id="fi-ag">${icon('calendar', 16)} Agendar</button>`
    });
    $('#fi-ed', m.el).onclick = () => { m.close(); editar(id); };
    $('#fi-ag', m.el).onclick = () => { m.close(); App.go('agenda'); setTimeout(() => Pages.agenda.novo({ cliente_id: id }), 60); };
  }

  function editar(id) {
    const c = id ? DB.cliente(id) : {};
    UI.form({
      title: id ? 'Editar cliente' : 'Novo cliente',
      fields: [
        { name: 'nome', label: 'Nome', value: c.nome || '', autofocus: true },
        { name: 'whatsapp', label: 'WhatsApp', value: c.whatsapp ? F.whats(c.whatsapp) : '', placeholder: '(13) 99999-9999' },
        { name: 'nascimento', label: 'Nascimento', type: 'date', value: c.nascimento || '' },
        { name: 'aceita_msg', label: 'Aceita receber mensagens (LGPD)', type: 'checkbox', value: c.aceita_msg !== false },
        { name: 'obs', label: 'Ficha técnica e preferências', type: 'textarea', value: c.obs || '', span: true, placeholder: 'Ex.: coloração 7.1 + OX 20 vol; alergia a henna; gosta de unha quadrada' }
      ],
      onSubmit: d => {
        const r = UI.run(() => DB.salvarCliente(Object.assign({ id }, d)), id ? 'Cliente atualizado.' : 'Cliente cadastrado.');
        if (r && App.atual && App.atual.id === 'clientes') App.refresh();
        return r;
      }
    });
  }

  return { title: 'Clientes', render, ficha, editar };
})();

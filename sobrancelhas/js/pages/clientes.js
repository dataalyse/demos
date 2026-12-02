// Clientes: cadastro, valor por cliente, histórico e quem está sumindo
window.Pages = window.Pages || {};
Pages.clientes = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let filtro = 'todas', busca = '';
  const FILTROS = [['todas', 'Todas'], ['ativo', 'Frequentes'], ['manut', 'Manutenção e retoque'], ['sumido', 'Sumidas'], ['novo', 'Novas']];

  function render(root, params) {
    const H = DB.hoje();
    const linhas = DB.S.clientes.map(c => ({ c, st: DB.statsCliente(c.id) }));
    const mlist = DB.manutencoes(4), manutIds = new Set(mlist.map(x => x.c.id)), retIds = new Set(mlist.filter(x => x.tipo === 'retoque').map(x => x.c.id));
    const conta = { todas: linhas.length, ativo: 0, manut: manutIds.size, sumido: 0, novo: 0 };
    linhas.forEach(x => { if (x.st.situacao === 'ativo') conta.ativo++; if (['sumido', 'em_risco'].includes(x.st.situacao)) conta.sumido++; if (x.st.situacao === 'novo') conta.novo++; });
    root.innerHTML = `
      <div class="toolbar">
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="busca" placeholder="Buscar por nome ou WhatsApp" value="${e(busca)}"></div>
        <button class="btn primary" id="nova">${icon('plus', 16)} Nova cliente</button>
      </div>
      <div class="chips mb">${FILTROS.map(([k, l]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${l}<span class="count">${conta[k]}</span></button>`).join('')}</div>
      <div class="card"><div class="table-wrap"><table class="t cl-t"><thead><tr><th>Cliente</th><th class="hide-sm">WhatsApp</th><th class="r">Visitas</th><th class="hide-sm">Última visita</th><th class="r">Já gastou</th><th>Situação</th></tr></thead><tbody id="tb"></tbody></table></div></div>`;
    const tb = $('#tb');
    const desenhar = () => {
      const q = F.semAcento(busca.trim()), dg = busca.replace(/\D/g, '');
      let l = linhas.filter(x => !q || F.semAcento(x.c.nome).includes(q) || (dg.length >= 3 && x.c.whatsapp.includes(dg)));
      if (filtro === 'ativo') l = l.filter(x => x.st.situacao === 'ativo');
      if (filtro === 'manut') l = l.filter(x => manutIds.has(x.c.id));
      if (filtro === 'sumido') l = l.filter(x => ['sumido', 'em_risco'].includes(x.st.situacao));
      if (filtro === 'novo') l = l.filter(x => x.st.situacao === 'novo');
      l.sort((a, b) => b.st.total - a.st.total || a.c.nome.localeCompare(b.c.nome));
      tb.innerHTML = l.length ? l.map(({ c, st }) => `<tr class="click" data-id="${c.id}">
        <td><div class="row"><span class="avatar">${F.iniciais(c.nome)}</span><div><b>${e(c.nome)}</b><div class="sub show-sm">${F.whats(c.whatsapp)}</div></div></div></td>
        <td class="hide-sm">${F.whats(c.whatsapp)}</td><td class="r">${st.visitas}</td>
        <td class="hide-sm">${st.ultima ? F.data(st.ultima.data) + ` <span class="sub">(${st.sem} dias)</span>` : '—'}</td>
        <td class="r strong">${F.moeda(st.total)}</td>
        <td>${retIds.has(c.id) ? UI.badge('vence_hoje', 'Retoque da micro') : manutIds.has(c.id) ? UI.badge('vence_hoje', 'Manutenção') : UI.badge(st.situacao)}</td></tr>`).join('')
        : `<tr><td colspan="6">${UI.empty('Nenhuma cliente encontrada.', 'users')}</td></tr>`;
      $$('tr.click', tb).forEach(tr => tr.onclick = () => ficha(tr.dataset.id));
    };
    desenhar();
    $('#busca').oninput = UI.debounce(ev => { busca = ev.target.value; desenhar(); }, 120);
    $$('[data-f]', root).forEach(b => b.onclick = () => { filtro = b.dataset.f; App.refresh(); });
    $('#nova').onclick = () => editar();
    if (params.id) { history.replaceState(null, '', '#/clientes'); setTimeout(() => ficha(params.id), 40); }
  }

  function ficha(id) {
    const c = DB.cliente(id); if (!c) return;
    const st = DB.statsCliente(id), h = DB.historico(id);
    const m = UI.modal({
      title: c.nome, sub: `Cliente desde ${F.data(c.criado_em)} · veio por ${{ link: 'link de agendamento', whatsapp: 'WhatsApp', instagram: 'Instagram', indicacao: 'indicação' }[c.origem] || c.origem}`, size: 'wide',
      body: `<div class="stat-row">
          <div class="stat"><div class="l">Já gastou</div><div class="v">${F.moeda(st.total)}</div></div>
          <div class="stat"><div class="l">Visitas</div><div class="v">${st.visitas}</div></div>
          <div class="stat"><div class="l">Valor médio</div><div class="v">${F.moeda(st.ticket)}</div></div>
          <div class="stat"><div class="l">Sobrou pra você</div><div class="v">${F.moeda(st.lucro)}</div></div>
          <div class="stat"><div class="l">Vem a cada</div><div class="v">${st.intervalo ? st.intervalo + ' dias' : '—'}</div></div>
        </div>
        <div class="cl-info mt">
          <dl class="kv">
            <dt>WhatsApp</dt><dd>${c.whatsapp ? F.whats(c.whatsapp) : '—'}</dd>
            <dt>Aniversário</dt><dd>${c.aniversario ? F.data(c.aniversario).slice(0, 5) : '—'}</dd>
            <dt>Instagram</dt><dd>${e(c.instagram || '—')}</dd>
            <dt>Observações</dt><dd>${e(c.obs || '—')}</dd>
          </dl>
          <div class="cl-next">${st.futuro ? `<span class="muted small">Próximo horário</span><b>${F.dataLonga(st.futuro.data)} às ${st.futuro.hora}</b><span class="small">${e(DB.servico(st.futuro.servico_id).nome)}</span>`
            : st.proxima ? `<span class="muted small">Manutenção ${st.proxima < DB.hoje() ? 'venceu' : 'prevista'}</span><b>${F.dataLonga(st.proxima)}</b><span class="small">Ainda sem horário marcado</span>` : `<span class="muted small">Sem horário marcado</span>`}</div>
        </div>
        ${st.retoque ? `<div class="alert warn mt">${icon('alert', 16)}<div><b>Retoque da micropigmentação pendente.</b> A micro foi em ${F.data(st.retoque.micro.data)}; o ideal é retocar até ${F.data(st.retoque.ate)}.</div></div>` : ''}
        <div class="cl-extra mt">
          <div class="cl-box"><div class="row between"><b>${icon('brow', 16)} Sobrancelha dela</b><button class="btn sm ghost" data-x="ficha-ed">${icon('edit', 14)} Editar</button></div>
            <dl class="kv mt-s"><dt>Formato preferido</dt><dd>${e((c.ficha || {}).formato || '—')}</dd><dt>Cor da henna / tintura</dt><dd>${e((c.ficha || {}).cor || '—')}</dd><dt>Observações</dt><dd>${e((c.ficha || {}).obs || '—')}</dd></dl></div>
          <div class="cl-box"><div class="row between"><b>${icon('doc', 16)} Ficha de anamnese</b>${c.anamnese ? UI.badge(F.diasEntre(c.anamnese.data, DB.hoje()) > 365 ? 'vence_hoje' : 'ok', F.diasEntre(c.anamnese.data, DB.hoje()) > 365 ? 'Renovar' : 'Em dia') : UI.badge('vencida', 'Pendente')}</div>
            <div class="small muted mt-s">${c.anamnese ? `Preenchida em ${F.data(c.anamnese.data)}.${resumoAnamnese(c.anamnese)}` : 'Pedida antes de henna, coloração, lamination e micropigmentação.'}</div>
            <button class="btn sm mt-s" data-x="anam">${c.anamnese ? 'Ver / atualizar' : 'Preencher agora'}</button></div>
        </div>
        <h4 class="mt" style="margin-bottom:8px">Histórico</h4>
        <div class="table-wrap" style="max-height:280px;border:1px solid var(--border);border-radius:12px"><table class="t"><thead><tr><th>Data</th><th>Serviço</th><th class="r">Valor</th><th>Situação</th></tr></thead><tbody>
        ${h.length ? h.map(a => `<tr class="click" data-ag="${a.id}"><td>${F.data(a.data)} <span class="sub">${a.hora}</span></td><td>${e(DB.servico(a.servico_id).nome)}</td><td class="r">${F.moeda(a.status === 'concluido' ? a.total : a.preco)}</td><td>${UI.badge(a.status)}</td></tr>`).join('') : `<tr><td colspan="4" class="muted">Ainda sem atendimentos.</td></tr>`}
        </tbody></table></div>`,
      footer: `<button class="btn ghost danger left" data-x="excluir">${icon('trash', 15)}</button><button class="btn" data-x="editar">${icon('edit', 15)} Editar</button>
        ${c.whatsapp ? `<button class="btn" data-x="whats">${icon('message', 15)} WhatsApp</button>` : ''}<button class="btn primary" data-x="agendar">${icon('plus', 15)} Agendar</button>`
    });
    const act = (k, fn) => { const b = $(`[data-x="${k}"]`, m.el); if (b) b.onclick = fn; };
    act('editar', () => { m.close(); editar(c); });
    act('ficha-ed', () => { m.close(); editarFicha(c); });
    act('anam', () => { m.close(); anamnese(c.id, () => ficha(c.id)); });
    act('whats', () => window.open(UI.whatsLink(c.whatsapp, `Oi, ${c.nome.split(' ')[0]}! `), '_blank'));
    act('agendar', () => { m.close(); Pages.agenda.novo({ cliente_id: c.id }); });
    act('excluir', async () => { if (await UI.confirmar(`Excluir ${e(c.nome)}?`, { ok: 'Excluir', danger: true }) && UI.run(() => DB.excluirCliente(c.id), 'Cliente excluída.')) { m.close(); App.refresh(); } });
    $$('[data-ag]', m.el).forEach(tr => tr.onclick = () => Pages.agenda.abrir(tr.dataset.ag));
  }

  const PERG = [
    ['alergia', 'Tem alergia a algum produto (henna, tintura, cosméticos)?', true],
    ['gravida', 'Está grávida ou amamentando?'],
    ['acidos', 'Usa ácidos ou tratamento na pele do rosto (ex.: peeling, isotretinoína)?'],
    ['pele', 'Tem alguma lesão ou irritação na região das sobrancelhas?'],
    ['anticoag', 'Usa medicamento que afina o sangue?'],
    ['cicatrizacao', 'Tem dificuldade de cicatrização?'],
    ['micro_antes', 'Já fez micropigmentação antes?']
  ];
  function resumoAnamnese(a) {
    const sims = PERG.filter(([k]) => a[k] === 'sim').map(([k, q]) => q.replace(/\?.*$/, '').replace(/^(Tem|Usa|Está|Já fez) /, '').toLowerCase());
    return sims.length ? ` <b class="txt-danger">Atenção:</b> respondeu sim para ${sims.length} pergunta(s).` : ' Nenhum ponto de atenção.';
  }
  // Ficha de anamnese simples: perguntas de sim/não antes dos serviços com produto ou pigmento
  function anamnese(cid, depois) {
    const c = DB.cliente(cid), a = c.anamnese || {};
    const m = UI.modal({
      title: 'Ficha de anamnese', sub: e(c.nome) + (a.data ? ' · última em ' + F.data(a.data) : ''), size: 'wide',
      body: `<div class="anam">${PERG.map(([k, q, qual]) => `<div class="anam-q"><span>${q}</span><div class="anam-r"><label><input type="radio" name="${k}" value="nao" ${a[k] !== 'sim' ? 'checked' : ''}> Não</label><label><input type="radio" name="${k}" value="sim" ${a[k] === 'sim' ? 'checked' : ''}> Sim</label></div>
          ${qual ? `<input class="input mt-s" name="${k}_qual" placeholder="Qual?" value="${e(a[k + '_qual'] || '')}">` : ''}</div>`).join('')}
        <div class="field mt"><label>Observações</label><textarea class="input" name="obs" rows="2" placeholder="Qualquer cuidado importante">${e(a.obs || '')}</textarea></div>
        <label class="check mt"><input type="checkbox" name="declarou" ${a.declarou ? 'checked' : ''}> As respostas foram dadas pela cliente, que confirmou que são verdadeiras.</label></div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="an-ok">${icon('check', 16)} Salvar ficha</button>`
    });
    $('#an-ok', m.el).onclick = () => {
      const d = { obs: $('[name=obs]', m.el).value.trim(), declarou: $('[name=declarou]', m.el).checked };
      PERG.forEach(([k, , qual]) => { d[k] = $(`[name=${k}]:checked`, m.el).value; if (qual) d[k + '_qual'] = $(`[name=${k}_qual]`, m.el).value.trim(); });
      if (UI.run(() => DB.salvarAnamnese(cid, d), 'Ficha de anamnese salva.')) { m.close(); if (depois) depois(); else App.refresh(); }
    };
  }
  function editarFicha(c) {
    const f = c.ficha || {};
    UI.form({ title: 'Sobrancelha dela', sub: e(c.nome), cols: 1, fields: [
      { name: 'formato', label: 'Formato preferido', value: f.formato || '', placeholder: 'Ex.: arqueada suave' },
      { name: 'cor', label: 'Cor da henna / tintura usada', value: f.cor || '', placeholder: 'Ex.: castanho médio' },
      { name: 'obs', label: 'Observações', type: 'textarea', value: f.obs || '', placeholder: 'Ex.: falha no lado esquerdo, prefere menos definição' }],
      onSubmit: d => { const r = UI.run(() => DB.salvarFicha(c.id, d), 'Ficha atualizada.'); if (r) setTimeout(() => ficha(c.id), 60); return r; } });
  }

  function editar(c) {
    const fields = [
      { name: 'nome', label: 'Nome', value: c ? c.nome : '', autofocus: true, span: true },
      { name: 'whatsapp', label: 'WhatsApp', value: c ? F.whats(c.whatsapp) : '', placeholder: '(24) 99999-9999' },
      { name: 'aniversario', label: 'Aniversário', type: 'date', value: c ? c.aniversario : '' },
      { name: 'instagram', label: 'Instagram', value: c ? c.instagram : '', placeholder: '@' },
      { name: 'origem', label: 'Como conheceu', type: 'select', value: c ? c.origem : 'instagram', options: [['instagram', 'Instagram'], ['indicacao', 'Indicação'], ['whatsapp', 'WhatsApp'], ['link', 'Link de agendamento']] },
      { name: 'obs', label: 'Observações', type: 'textarea', value: c ? c.obs : '', span: true, placeholder: 'Cuidados, preferências...' }
    ];
    UI.form({ title: c ? 'Editar cliente' : 'Nova cliente', fields,
      onSubmit: d => { const r = UI.run(() => DB.salvarCliente(Object.assign({ id: c && c.id }, d)), c ? 'Cliente atualizada.' : 'Cliente cadastrada.'); if (r) { App.refresh(); setTimeout(() => ficha(r.id), 60); } return r; } });
  }

  return { title: 'Clientes', render, ficha, editar, anamnese };
})();

// Serviços e custos: preço, duração, quanto de material vai em cada serviço e quanto sobra
window.Pages = window.Pages || {};
Pages.servicos = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'servicos';
  const CORES = ['#f2c4cf', '#d9919f', '#b9858f', '#e9c6b6', '#a85f73', '#c99aa6', '#ecdde0', '#dcb2bd'];

  function render(root, params) {
    if (params.aba) aba = params.aba;
    root.innerHTML = `
      <div class="toolbar"><div class="tabs"><button class="tab ${aba === 'servicos' ? 'on' : ''}" data-a="servicos">Serviços</button><button class="tab ${aba === 'materiais' ? 'on' : ''}" data-a="materiais">Materiais</button></div>
        <div style="flex:1"></div><button class="btn primary" id="add">${icon('plus', 16)} ${aba === 'servicos' ? 'Novo serviço' : 'Novo material'}</button></div>
      <div id="body"></div>`;
    $$('[data-a]', root).forEach(b => b.onclick = () => { aba = b.dataset.a; App.refresh(); });
    $('#add').onclick = () => aba === 'servicos' ? editarServico() : editarMaterial();
    if (aba === 'servicos') servicos($('#body')); else materiais($('#body'));
  }

  function servicos(el) {
    el.innerHTML = `<div class="alert info mb">${icon('info', 16)}<div>O <b>custo de material</b> de cada serviço é calculado pelos materiais da aba <b>Materiais</b>. Quando o preço de um produto muda, todos os serviços se atualizam.</div></div>
      <div class="sv-grid">${DB.S.servicos.map(s => {
        const custo = DB.custoServico(s), sobra = DB.lucroServico(s);
        return `<div class="card sv-card ${s.ativo === false ? 'off' : ''}" style="--c:${s.cor}">
          <div class="sv-top"><b>${e(s.nome)}</b>${s.ativo === false ? '<span class="badge tone-violet">Pausado</span>' : s.no_link ? '<span class="badge plain tone-green" title="Aparece no link de agendamento">no link</span>' : ''}</div>
          <div class="sv-desc">${e(s.descricao || '')}</div>
          <div class="sv-price">${F.moeda(s.preco)} <span>· ${F.duracao(s.duracao)}</span></div>
          <div class="sv-split"><div style="width:${Math.min(100, custo / s.preco * 100)}%"></div></div>
          <div class="sv-nums"><div><span>Material</span><b>${F.moeda(custo)}</b></div><div><span>Sobra pra você</span><b>${F.moeda(sobra)}</b></div><div><span>Margem</span><b>${F.num(DB.margemServico(s), 0)}%</b></div></div>
          ${s.manutencao ? `<div class="xs muted mt-s">${icon('repeat', 12)} Manutenção a cada ${s.manutencao} dias</div>` : ''}${s.retoque ? `<div class="xs muted mt-s">${icon('repeat', 12)} Retoque entre 30 e 45 dias</div>` : ''}${s.anamnese ? `<div class="xs muted mt-s">${icon('doc', 12)} Pede ficha de anamnese</div>` : ''}
          <div class="row mt"><button class="btn sm" data-ed="${s.id}">${icon('edit', 14)} Editar</button><button class="btn sm ghost" data-tg="${s.id}">${s.ativo === false ? 'Reativar' : 'Pausar'}</button></div>
        </div>`;
      }).join('')}</div>`;
    $$('[data-ed]', el).forEach(b => b.onclick = () => editarServico(DB.servico(b.dataset.ed)));
    $$('[data-tg]', el).forEach(b => b.onclick = () => { const s = DB.alternarServico(b.dataset.tg); UI.toast(s.ativo === false ? 'Serviço pausado: não aparece mais para agendar.' : 'Serviço reativado.'); App.refresh(); });
  }

  function editarServico(s) {
    let itens = s ? (s.materiais || []).map(x => Object.assign({}, x)) : [];
    let cor = s ? s.cor : CORES[DB.S.servicos.length % CORES.length];
    const m = UI.modal({
      title: s ? 'Editar serviço' : 'Novo serviço', size: 'wide',
      body: `<form class="form-grid g3" id="sf" novalidate>
          <div class="field span2" style="grid-column:span 2"><label>Nome</label><input class="input" name="nome" value="${e(s ? s.nome : '')}" autofocus></div>
          <div class="field"><label>Preço (R$)</label><input class="input num" name="preco" inputmode="decimal" value="${s ? F.num(s.preco, 2) : ''}"></div>
          <div class="field"><label>Duração (min)</label><input class="input num" name="duracao" inputmode="numeric" value="${s ? s.duracao : 60}"></div>
          <div class="field"><label>Manutenção a cada (dias)</label><input class="input num" name="manutencao" inputmode="numeric" value="${s ? s.manutencao || '' : ''}" placeholder="opcional"></div>
          <div class="field"><label>Cor na agenda</label><div class="sv-cores">${CORES.map(c => `<button type="button" class="${c === cor ? 'on' : ''}" data-cor="${c}" style="background:${c}" aria-label="Cor"></button>`).join('')}</div></div>
          <div class="field" style="grid-column:1/-1"><label>Descrição (aparece no link)</label><input class="input" name="descricao" value="${e(s ? s.descricao : '')}"></div>
          <div class="field" style="grid-column:1/-1"><label class="check"><input type="checkbox" name="no_link" ${!s || s.no_link !== false ? 'checked' : ''}> Mostrar no link de agendamento</label></div>
          <div class="field" style="grid-column:1/-1"><label class="check"><input type="checkbox" name="anamnese" ${s && s.anamnese ? 'checked' : ''}> Pede ficha de anamnese (produto químico ou pigmento)</label></div>
        </form>
        <h4 class="mt" style="margin-bottom:6px">Material usado em cada atendimento</h4>
        <div class="muted small" style="margin-bottom:8px">Quantidade = quantas "doses" o serviço usa. Ex.: 0,5 = metade do que um atendimento normal gasta.</div>
        <div id="mi"></div>
        <div class="row mt-s"><select class="select" id="mi-add" style="max-width:320px"><option value="">+ Adicionar material...</option>${DB.S.materiais.map(x => `<option value="${x.id}">${e(x.nome)} (${F.moeda(DB.custoUso(x))} por uso)</option>`).join('')}</select></div>
        <div class="sv-resumo mt" id="sr"></div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="sok">Salvar</button>`
    });
    const f = $('#sf', m.el);
    const custo = () => itens.reduce((t, it) => { const x = DB.material(it.material_id); return t + (x ? DB.custoUso(x) * (it.qtd || 0) : 0); }, 0);
    const resumo = () => {
      const p = F.parseNum(f.preco.value) || 0, c = custo();
      $('#sr', m.el).innerHTML = `<div><span>Material</span><b>${F.moeda(c)}</b></div><div><span>Sobra pra você</span><b>${F.moeda(p - c)}</b></div><div><span>Margem</span><b>${p ? F.num((p - c) / p * 100, 0) : 0}%</b></div>`;
    };
    const lista = () => {
      $('#mi', m.el).innerHTML = itens.length ? `<div class="mi-list">${itens.map((it, i) => { const x = DB.material(it.material_id);
        return `<div class="mi-row"><span class="ellipsis">${e(x ? x.nome : '?')}</span><input class="input num" data-q="${i}" value="${F.num(it.qtd, it.qtd % 1 ? 2 : 0)}" inputmode="decimal" aria-label="Quantidade"><span class="muted small r">${F.moeda(x ? DB.custoUso(x) * it.qtd : 0)}</span><button type="button" class="icon-btn" data-rm="${i}" aria-label="Remover">${icon('x', 14)}</button></div>`; }).join('')}</div>`
        : '<div class="muted small">Nenhum material ainda.</div>';
      $$('[data-q]', m.el).forEach(inp => inp.onchange = () => { const v = F.parseNum(inp.value); itens[+inp.dataset.q].qtd = v > 0 ? v : 1; lista(); });
      $$('[data-rm]', m.el).forEach(b => b.onclick = () => { itens.splice(+b.dataset.rm, 1); lista(); });
      resumo();
    };
    $('#mi-add', m.el).onchange = ev => { const id = ev.target.value; if (!id) return; if (!itens.some(x => x.material_id === id)) itens.push({ material_id: id, qtd: 1 }); ev.target.value = ''; lista(); };
    $$('[data-cor]', m.el).forEach(b => b.onclick = () => { cor = b.dataset.cor; $$('[data-cor]', m.el).forEach(x => x.classList.toggle('on', x === b)); });
    f.preco.oninput = resumo;
    lista();
    $('#sok', m.el).onclick = () => {
      const r = UI.run(() => DB.salvarServico({ id: s && s.id, nome: f.nome.value, preco: F.parseNum(f.preco.value), duracao: F.parseNum(f.duracao.value), manutencao: F.parseNum(f.manutencao.value) || 0,
        descricao: f.descricao.value, no_link: f.no_link.checked, anamnese: f.anamnese.checked, materiais: itens, cor }), 'Serviço salvo.');
      if (r) { if (s) s.cor = cor; DB.salvar(); m.close(); App.refresh(); }
    };
  }

  function materiais(el) {
    const ms = DB.S.materiais.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    el.innerHTML = `<div class="alert info mb">${icon('info', 16)}<div>Cadastre o que você compra e <b>para quantos atendimentos rende</b>. Ex.: um pote de henna de R$ 45 que rende 40 clientes custa ${F.moeda(45 / 40)} por atendimento.</div></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Material</th><th class="hide-sm">Embalagem</th><th class="r">Você pagou</th><th class="r">Rende</th><th class="r">Custo por uso</th><th class="hide-sm">Usado em</th></tr></thead><tbody>
      ${ms.map(x => { const usos = DB.S.servicos.filter(s => (s.materiais || []).some(y => y.material_id === x.id));
        return `<tr class="click" data-id="${x.id}"><td><b>${e(x.nome)}</b></td><td class="hide-sm muted">${e(x.embalagem || '—')}</td><td class="r">${F.moeda(x.preco)}</td><td class="r">${F.num(x.rendimento)} atend.</td><td class="r strong">${F.moeda(DB.custoUso(x))}</td><td class="hide-sm small muted">${usos.length ? usos.length + ' serviço(s)' : '—'}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
    $$('tr.click', el).forEach(tr => tr.onclick = () => editarMaterial(DB.material(tr.dataset.id)));
  }

  function editarMaterial(x) {
    const m = UI.form({
      title: x ? 'Editar material' : 'Novo material',
      fields: [
        { name: 'nome', label: 'Material', value: x ? x.nome : '', autofocus: true, span: true },
        { name: 'embalagem', label: 'Embalagem', value: x ? x.embalagem : '', placeholder: 'Ex.: pote 24 g' },
        { name: 'preco', label: 'Quanto você pagou (R$)', type: 'money', value: x ? x.preco : '' },
        { name: 'rendimento', label: 'Rende quantos atendimentos?', type: 'number', value: x ? x.rendimento : '', span: true, hint: 'Uma estimativa já basta. Dá para ajustar depois.' }
      ],
      onSubmit: d => { const r = UI.run(() => DB.salvarMaterial(Object.assign({ id: x && x.id }, d)), 'Material salvo. Os custos dos serviços foram atualizados.'); if (r) App.refresh(); return r; }
    });
    if (x) {
      const b = document.createElement('button'); b.className = 'btn ghost danger left'; b.innerHTML = icon('trash', 15) + ' Excluir';
      b.onclick = async () => { if (await UI.confirmar('Excluir este material?', { ok: 'Excluir', danger: true }) && UI.run(() => DB.excluirMaterial(x.id), 'Material excluído.')) { m.close(); App.refresh(); } };
      $('.modal-f', m.el).prepend(b);
    }
  }

  return { title: 'Serviços e custos', render };
})();

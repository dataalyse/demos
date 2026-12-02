window.Pages = window.Pages || {};
// Página pública: o que o cliente vê ao abrir o link de encomenda (sem login)
Pages.encomendar = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let st = null;
  function novoEstado() { return { qtd: {}, data: null, hora: null, nome: '', whatsapp: '', obs: '', feito: null }; }

  function render(root, params, opts) {
    if (!st || !(opts && opts.refresh)) st = novoEstado();
    const L = DB.S.loja, H = DB.hoje(), hHoje = DB.horarioDia(H);
    root.innerHTML = `
      <div class="demo-banner">${icon('info', 16)}<span>Demonstração: é isso que o cliente vê ao abrir <b>${e(L.link)}</b> no celular.</span><a href="#/encomendas">Voltar ao sistema</a></div>
      <div class="pub-hero">
        <div class="brand-logo">${UI.logoMarca(44)}</div>
        <h2>${UI.nomeMarca(L.nome)}</h2>
        <div class="tag">Encomendas</div>
        <p>${e(L.endereco)}</p>
        <p style="margin-top:6px">${hHoje ? (DB.agoraMin() < hHoje.fecha ? 'Aberto hoje até ' + F.hm(hHoje.fecha) : 'Já fechou por hoje') : 'Fechado hoje'} · WhatsApp ${F.whats(L.whatsapp)}</p>
      </div>
      <div id="pub"></div>`;
    desenhar(root);
  }

  function itens() {
    return Object.entries(st.qtd).filter(([, q]) => q > 0).map(([pid, q]) => ({ produto_id: pid, qtd: q, p: DB.produto(pid) }));
  }

  function desenhar(root) {
    const box = $('#pub', root), H = DB.hoje();
    if (st.feito) return sucesso(box, root);
    const prods = DB.produtosAtivos().filter(p => p.encomenda);
    const its = itens();
    const total = F.r2(its.reduce((s, i) => s + i.p.preco * i.qtd, 0));
    let dias = '';
    for (let i = 0; i < 14; i++) {
      const d = F.addDias(H, i);
      const ok = DB.horarioDia(d) && DB.horariosRetirada(d).length;
      dias += `<button type="button" class="day ${d === st.data ? 'on' : ''}" data-dia="${d}" ${ok ? '' : 'disabled'}><small>${i === 0 ? 'hoje' : i === 1 ? 'amanhã' : F.diaSemanaCurto(d)}</small><b>${d.slice(8)}</b></button>`;
    }
    const horas = st.data ? DB.horariosRetirada(st.data) : [];
    if (st.hora && !horas.includes(st.hora)) st.hora = null;
    const pronto = its.length && st.data && st.hora;
    box.innerHTML = `
      <div class="pub-sec"><h3><span class="n">1</span> O que você quer encomendar?</h3>
        ${DB.CATEGORIAS.map(([k, l]) => { const ps = prods.filter(p => p.categoria === k); return ps.length ? `<div class="section-label mt">${e(l)}</div><div class="svc-grid">${ps.map(p => {
          const q = st.qtd[p.id] || 0;
          return `<button type="button" class="svc ${q ? 'on' : ''}" data-p="${p.id}">${q ? `<span class="q">${DB.porKg(p) ? F.qtd(q, 'KG') + ' kg' : q}</span>` : ''}<b>${e(p.nome)}</b><span>${F.moeda(p.preco)}${DB.porKg(p) ? ' o kg' : ''}</span></button>`; }).join('')}</div>` : ''; }).join('')}
        <div class="xs muted mt-s">Toque para adicionar. Bolo personalizado ou outro pedido especial? Escreva nas observações ou chame no WhatsApp.</div></div>
      ${its.length ? `<div class="pub-sec"><h3><span class="n">✓</span> Seu pedido</h3><div class="list" style="border:1px solid var(--border);border-radius:12px;background:var(--surface)">${its.map(i => `
        <div class="li"><div class="li-main"><b>${e(i.p.nome)}</b><span>${F.moeda(i.p.preco)}${DB.porKg(i.p) ? '/kg' : ' cada'}</span></div>
          <div class="stepper"><button type="button" data-m="${i.produto_id}" data-d="-1" aria-label="Menos">−</button><input value="${DB.porKg(i.p) ? F.qtd(i.qtd, 'KG') : i.qtd}" readonly aria-label="Quantidade"><button type="button" data-m="${i.produto_id}" data-d="1" aria-label="Mais">+</button></div>
          <b class="nowrap">${F.moeda(F.r2(i.p.preco * i.qtd))}</b></div>`).join('')}</div></div>` : ''}
      <div class="pub-sec"><h3><span class="n">2</span> Quando vai buscar?</h3>
        <div class="days">${dias}</div>
        ${st.data ? `<div class="slots mt">${horas.map(h => `<button type="button" class="slot ${st.hora === h ? 'on' : ''}" data-h="${h}">${h}</button>`).join('')}</div>` : '<div class="xs muted mt-s">Escolha o dia.</div>'}
        <div class="xs muted mt-s">Encomendas com pelo menos ${DB.S.loja.antecedencia_encomenda_h} horas de antecedência.</div></div>
      <div class="pub-sec"><h3><span class="n">3</span> Seus dados</h3>
        <div class="form-grid">
          <div class="field"><label for="pb-nome">Nome</label><input class="input" id="pb-nome" value="${e(st.nome)}" autocomplete="name"></div>
          <div class="field"><label for="pb-w">WhatsApp</label><input class="input" id="pb-w" value="${e(st.whatsapp)}" inputmode="tel" placeholder="(24) 99999-9999" autocomplete="tel"></div>
          <div class="field span2"><label for="pb-obs">Observações</label><textarea class="input" id="pb-obs" rows="2" placeholder="Ex.: pão bem moreno, escrever “Parabéns” no bolo">${e(st.obs)}</textarea></div>
        </div>
        <div class="xs muted mt-s">${total >= DB.S.loja.sinal_acima ? `Para pedidos a partir de ${F.moeda(DB.S.loja.sinal_acima)}, a padaria confirma pelo WhatsApp e pede um sinal no Pix.` : 'Pagamento na retirada.'}</div></div>
      <div class="pub-foot"><div style="flex:1"><div class="xs muted">${its.length} item(ns)${st.data && st.hora ? ' · ' + DB.quando(st.data) + ' às ' + st.hora : ''}</div><b style="font-size:18px">${F.moeda(total)}</b></div>
        <button class="btn primary" id="pb-ok" ${pronto ? '' : 'disabled'}>${icon('check', 16)} Fazer encomenda</button></div>`;

    const passo = p => DB.porKg(p) ? 0.5 : (p.preco < 10 ? (p.id === 'p7' || p.id === 'p8' || p.id === 'p9' ? 10 : 6) : 1);
    $$('[data-p]', box).forEach(b => b.onclick = () => { const p = DB.produto(b.dataset.p); st.qtd[p.id] = F.r3((st.qtd[p.id] || 0) + passo(p)); guardar(box); desenhar(root); });
    $$('[data-m]', box).forEach(b => b.onclick = () => { const p = DB.produto(b.dataset.m); st.qtd[p.id] = Math.max(0, F.r3((st.qtd[p.id] || 0) + passo(p) * +b.dataset.d)); guardar(box); desenhar(root); });
    $$('[data-dia]', box).forEach(b => b.onclick = () => { st.data = b.dataset.dia; guardar(box); desenhar(root); });
    $$('[data-h]', box).forEach(b => b.onclick = () => { st.hora = b.dataset.h; guardar(box); desenhar(root); });
    $('#pb-ok', box).onclick = () => {
      guardar(box);
      const en = UI.run(() => DB.criarEncomenda({ cliente: { novo: { nome: st.nome, whatsapp: st.whatsapp } }, itens: itens().map(i => ({ produto_id: i.produto_id, qtd: i.qtd })),
        retirada_data: st.data, retirada_hora: st.hora, obs: st.obs, origem: 'link' }, { publico: true }));
      if (!en) return;
      st.feito = en.id; desenhar(root); window.scrollTo(0, 0);
    };
  }
  function guardar(box) {
    const n = $('#pb-nome', box), w = $('#pb-w', box), o = $('#pb-obs', box);
    if (n) st.nome = n.value; if (w) st.whatsapp = w.value; if (o) st.obs = o.value;
  }

  function sucesso(box) {
    const en = DB.encomenda(st.feito), L = DB.S.loja;
    box.innerHTML = `<div class="pub-sec c" style="padding-top:30px">
      <div class="success-ring">${icon('check', 34)}</div>
      <h3 style="justify-content:center;font-size:19px">Encomenda recebida!</h3>
      <p class="muted">Pedido nº ${en.numero} para <b>${DB.quando(en.retirada_data)} às ${en.retirada_hora}</b>.<br>A ${e(L.nome)} vai confirmar pelo WhatsApp.</p>
      <div class="list mt" style="border:1px solid var(--border);border-radius:12px;text-align:left;background:var(--surface)">${en.itens.map(i => `<div class="li"><div class="li-main"><b>${e(DB.itemEnc(i))}</b></div><b>${F.moeda(F.r2(i.preco * i.qtd))}</b></div>`).join('')}
        <div class="li"><div class="li-main"><b>Total</b></div><b>${F.moeda(DB.totalEncomenda(en))}</b></div></div>
      <div class="row wrap mt" style="justify-content:center"><a class="btn" target="_blank" rel="noopener" href="${UI.whatsLink(L.whatsapp, 'Olá! Fiz a encomenda nº ' + en.numero + ' pelo link.')}">${icon('message', 16)} Falar com a padaria</a>
        <button class="btn primary" id="pb-nova">Fazer outra encomenda</button></div>
      <div class="xs muted mt">No sistema, a encomenda já aparece em Encomendas → A fazer, com origem "Link de encomenda".</div></div>`;
    $('#pb-nova', box).onclick = () => { st = novoEstado(); App.refresh(); };
  }

  return { title: 'Link de encomenda', render };
})();

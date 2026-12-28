// Página pública de aprovação do orçamento (#aprovar/<token>): o cliente abre pelo link do WhatsApp.
// O bloco do orçamento (itens, total e botões Aprovar/Recusar) também é usado pela área do cliente (#/acompanhar).
window.Pages = window.Pages || {};
Pages.aprovar = (function () {
  const { icon, $ } = UI, e = F.esc;

  // Itens, total, garantia e validade. Com botões só quando o orçamento espera resposta.
  function blocoOrcamento(o, { botoes = true } = {}) {
    const orc = o.orcamento;
    const venc = orc.enviadoEm ? F.addDias(F.diaLocal(orc.enviadoEm), orc.validadeDias || 7) : null;
    const expirado = venc && venc < DB.hoje() && o.status === 'orcamento';
    return `${o.diagnostico ? `<div class="alert info mt-s">${icon('info', 15)}<div><b>Diagnóstico:</b> ${e(o.diagnostico)}</div></div>` : ''}
      <div class="apv-items">${orc.itens.map(i => `<div><span>${e(i.desc)}${i.qtd > 1 ? ' × ' + i.qtd : ''}<small>${i.tipo === 'peca' ? 'Peça ' + e((DB.peca(i.pecaId) || {}).qualidade || '') : 'Mão de obra'}</small></span><b>${F.moeda(i.valor * i.qtd)}</b></div>`).join('')}</div>
      <div class="apv-tot"><span>Total</span><b>${F.moeda(orc.total)}</b></div>
      <div class="apv-gar">${icon('shield', 18)} Garantia de ${DB.S.cfg.garantia.servicoDias} dias no serviço</div>
      ${botoes && venc ? `<div class="xs muted mt-s">${expirado ? '<b class="txt-danger">Orçamento vencido</b> — fale com a loja para confirmar os valores.' : 'Válido até ' + F.data(venc) + '.'} Previsão de entrega após aprovação: ${F.data(o.previsao)}.</div>` : ''}
      ${botoes ? `<div class="apv-btns"><button class="btn danger" id="apv-rec">${icon('x', 18)} Recusar</button><button class="btn primary" id="apv-ok">${icon('check', 18)} Aprovar</button></div>
      <div id="apv-mot" class="hide mt"><div class="field"><label for="apv-mot-t">Pode contar o motivo? (opcional)</label><textarea class="input" rows="2" id="apv-mot-t" placeholder="Ex.: vou pensar, achei caro…"></textarea></div><button class="btn danger solid block mt-s" id="apv-rec-ok">Confirmar recusa</button></div>` : ''}`;
  }
  const aguardaResposta = o => o.status === 'orcamento' && !!o.orcamento && (!o.aprovacao || o.aprovacao.status === 'pendente');
  // Liga Aprovar / Recusar. canal: 'link' (esta página) ou 'cliente' (área do cliente)
  function ligarOrcamento(root, o, canal, depois) {
    const ok = $('#apv-ok', root);
    if (!ok) return;
    ok.onclick = () => { if (UI.run(() => DB.aprovar(o.id, canal))) depois(); };
    $('#apv-rec', root).onclick = () => { $('#apv-mot', root).classList.remove('hide'); $('#apv-mot-t', root).focus(); };
    $('#apv-rec-ok', root).onclick = () => { if (UI.run(() => DB.recusar(o.id, $('#apv-mot-t', root).value.trim(), canal))) depois(); };
  }

  function render(root, params) {
    const o = DB.osPorToken(params.token);
    const loja = DB.S.cfg.loja;
    const barra = `<div class="apv-bar">${icon('info', 14)} Página que o cliente vê ao abrir o link. <a href="#/assistencia${o ? '?os=' + o.id : ''}">‹ Voltar ao sistema</a></div>`;
    const cab = `<div class="apv-head">${UI.logoDatacel(40, true)}<p>${e(loja.endereco || '')}${loja.cidade ? ' · ' + e(loja.cidade) : ''}</p></div>`;
    const rod = `<div class="apv-foot">${e(loja.nome)} · WhatsApp ${F.fone(loja.telefone)}<br>Sistema desenvolvido por Datalyse</div>`;
    if (!o) {
      root.innerHTML = barra + cab + `<div class="apv-card"><div class="apv-done">${icon('alert', 34)}<h2>Link inválido</h2><p class="muted">Esse orçamento não foi encontrado. Fale com a loja pelo WhatsApp.</p></div></div>` + rod;
      return;
    }
    const c = DB.cliente(o.clienteId);
    let corpo;
    if (!aguardaResposta(o)) {
      const ok = o.aprovacao && o.aprovacao.status === 'aprovado';
      corpo = `<div class="apv-done"><span class="success-ring" style="${ok ? '' : 'background:var(--danger-soft);color:var(--danger)'}">${icon(ok ? 'check' : 'x', 34)}</span>
        <h2>${ok ? 'Orçamento aprovado!' : 'Orçamento recusado'}</h2>
        <p class="muted">${ok ? `Obrigado, ${e(F.primeiro(c ? c.nome : ''))}! ${o.status === 'aguardando_peca' ? `A peça foi encomendada, com previsão para ${F.data((o.pecasAguardando[0] || {}).previsao)}.` : 'Seu aparelho já está na fila da bancada.'} Avisamos pelo WhatsApp quando ficar pronto.` : 'Tudo bem! Seu aparelho fica disponível para retirada na loja.'}</p>
        <div class="pill mt">${icon('tool', 12)} OS nº ${o.num} · ${DB.OS_ST[o.status]}</div>
        ${DB.osAcompanhavel(o) ? `<div class="mt"><a class="btn" href="#/acompanhar/${o.token}">${icon('search', 15)} Acompanhar o conserto</a></div>` : ''}</div>`;
    } else {
      corpo = `<div class="apv-body"><div class="small muted">Olá, <b>${e(F.primeiro(c ? c.nome : ''))}</b>! Este é o orçamento do seu aparelho.</div>${blocoOrcamento(o)}</div>`;
    }
    root.innerHTML = barra + cab + `<div class="apv-card"><div class="apv-top"><small>Orçamento · OS nº ${o.num}</small><h2>${e(DB.descOS(o))}</h2><span>${e(o.defeitos.join(', ') || o.defeitoRelatado)}</span></div>${corpo}</div>` + rod;
    ligarOrcamento(root, o, 'link', () => render(root, params));
  }
  return { title: 'Aprovação do orçamento', render, blocoOrcamento, ligarOrcamento, aguardaResposta };
})();

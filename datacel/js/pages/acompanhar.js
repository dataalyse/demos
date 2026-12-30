// Área do cliente (pública, sem login): acompanhamento da OS.
// #/acompanhar/<token> abre direto a OS; #/acompanhar pede nº da OS + 4 últimos dígitos do telefone.
// Nunca mostra custo, técnico, senha do aparelho nem observações internas.
window.Pages = window.Pages || {};
Pages.acompanhar = (function () {
  const { icon, $ } = UI, e = F.esc;
  let relogio = null;

  // Etapas em linguagem de cliente
  const ETAPA = {
    analise: ['Recebemos seu aparelho', 'O técnico vai avaliar o aparelho e logo enviamos o orçamento.', 'inbox'],
    orcamento: ['Orçamento enviado', 'Falta a sua resposta para começarmos o conserto.', 'message'],
    aprovado: ['Orçamento aprovado', 'Seu aparelho está na fila do conserto.', 'check'],
    aguardando_peca: ['Aguardando peça', 'A peça foi encomendada. Avisamos assim que ela chegar.', 'package'],
    em_reparo: ['Em conserto', 'O técnico está trabalhando no seu aparelho.', 'tool'],
    pronto: ['Pronto para retirada', 'Pode vir buscar! Confira o valor e o horário da loja.', 'check'],
    entregue: ['Entregue', 'Obrigado pela confiança!', 'shield']
  };
  function rotulo(o, h) {
    if (h.para === 'pronto' && h.de === 'orcamento') return 'Orçamento recusado · disponível para retirada';
    if (h.para === 'entregue' && o.semReparo) return 'Devolvido sem conserto';
    if (h.para === 'analise' && !h.de && o.garantiaDe) return 'Recebemos seu aparelho (garantia)';
    return (ETAPA[h.para] || [DB.OS_ST[h.para] || h.para])[0];
  }
  function etapaAtual(o) {
    const [t, d, ic] = ETAPA[o.status] || ['', '', 'info'];
    if (o.status === 'pronto' && o.semReparo) return ['Disponível para retirada', 'O conserto não foi feito. Pode vir buscar o aparelho.', 'box'];
    if (o.status === 'entregue' && o.semReparo) return ['Devolvido', 'O aparelho foi retirado sem conserto.', 'check'];
    if (o.status === 'aguardando_peca' && o.pecasAguardando[0]) return [t, `A peça foi encomendada e deve chegar até ${F.data(o.pecasAguardando[0].previsao)}.`, ic];
    return [t, d, ic];
  }
  function linhaDoTempo(o) {
    const feitos = [];
    o.historico.forEach(h => { const u = feitos[feitos.length - 1]; if (u && u.para === h.para) u.dt = h.dt; else feitos.push({ de: h.de, para: h.para, dt: h.dt }); });
    const caminho = o.semReparo ? ['pronto', 'entregue'] : o.garantiaDe ? ['analise', 'em_reparo', 'pronto', 'entregue'] : ['analise', 'orcamento', 'aprovado', 'em_reparo', 'pronto', 'entregue'];
    const i = caminho.indexOf(o.status);
    const proximas = o.status === 'aguardando_peca' ? ['em_reparo', 'pronto', 'entregue'] : i >= 0 ? caminho.slice(i + 1) : [];
    return `<ol class="ac-tl">${feitos.map((h, k) => `<li class="${k === feitos.length - 1 ? 'now' : 'done'}"><i>${icon(k === feitos.length - 1 ? (etapaAtual(o)[2]) : 'check', 13)}</i><div><b>${e(rotulo(o, h))}</b><span>${F.dataHora(h.dt)}${k === feitos.length - 1 ? ' · etapa atual' : ''}</span></div></li>`).join('')}
      ${proximas.map(p => `<li class="next"><i></i><div><b>${e(o.semReparo && p === 'entregue' ? 'Retirada' : ETAPA[p][0])}</b><span>Próxima etapa</span></div></li>`).join('')}</ol>`;
  }

  function cabecalho() {
    const L = DB.S.cfg.loja;
    return `${DB.U ? `<div class="apv-bar">${icon('info', 14)} Você está vendo a página do cliente. <a href="#/assistencia">‹ Voltar ao sistema</a></div>` : ''}
      <div class="apv-head">${UI.logoDatacel(40, true)}<p>Acompanhe seu conserto</p></div>`;
  }
  function rodape() {
    const L = DB.S.cfg.loja;
    return `<div class="apv-card ac-sec ac-loja"><h3>${icon('phone2', 16)} ${e(L.nome)}</h3>
        <div>${icon('pin', 14)} ${e(L.endereco)}</div>
        ${L.horario ? `<div>${icon('clock', 14)} ${e(L.horario)}</div>` : ''}
        <div>${icon('message', 14)} WhatsApp ${F.fone(L.whatsapp)}${L.telefone ? ` · Telefone ${F.fone(L.telefone)}` : ''}</div>
        ${L.instagram ? `<div>${icon('insta', 14)} Instagram ${e(L.instagram)}</div>` : ''}</div>
      <div class="login-dl ac-dl">Sistema desenvolvido por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>`;
  }
  const whatsLoja = (o, txt) => 'https://wa.me/55' + String(DB.S.cfg.loja.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(txt || `Olá! Quero falar sobre a minha OS nº ${o.num} (${DB.descOS(o)}).`);

  // ------------------------------------------------------------ busca por nº da OS + 4 dígitos
  function busca(root) {
    root.innerHTML = cabecalho() + `<div class="apv-card"><div class="apv-top"><small>Área do cliente</small><h2>Como está o meu conserto?</h2><span>Digite o número da sua OS e os 4 últimos dígitos do telefone cadastrado na loja.</span></div>
      <form class="apv-body ac-form" id="ac-form" novalidate>
        <div class="field"><label for="ac-num">Número da OS</label><input class="input" id="ac-num" inputmode="numeric" autocomplete="off" placeholder="Ex.: 1052" maxlength="8"><div class="hint">Está na via impressa que você recebeu na loja.</div></div>
        <div class="field"><label for="ac-tel">4 últimos dígitos do telefone</label><input class="input" id="ac-tel" inputmode="numeric" autocomplete="off" placeholder="Ex.: 4321" maxlength="4"></div>
        <div id="ac-msg"></div>
        <button class="btn primary block" id="ac-ir">${icon('search', 17)} Ver meu conserto</button>
      </form></div>` + rodape();
    const msg = (txt, tipo = 'err') => { $('#ac-msg').innerHTML = txt ? `<div class="alert ${tipo}">${icon(tipo === 'err' ? 'alert' : 'clock', 15)}<div>${e(txt)}</div></div>` : ''; };
    const travar = () => {
      clearInterval(relogio);
      const ate = DB.bloqueioAcompanhar();
      const campos = ['#ac-num', '#ac-tel', '#ac-ir'].map(s => $(s));
      campos.forEach(c => { c.disabled = !!ate; });
      if (!ate) return;
      const tic = () => {
        if (!document.body.contains(campos[2])) return clearInterval(relogio);
        const s = Math.max(0, Math.ceil((ate - Date.now()) / 1000));
        if (!s) { clearInterval(relogio); msg(''); campos.forEach(c => { c.disabled = false; }); return; }
        msg(`Muitas tentativas erradas. Por segurança, tente de novo em ${Math.floor(s / 60)}:${F.pad(s % 60)}.`, 'warn');
      };
      tic(); relogio = setInterval(tic, 1000);
    };
    $('#ac-tel').oninput = ev => { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 4); };
    $('#ac-num').oninput = ev => { ev.target.value = ev.target.value.replace(/\D/g, ''); };
    $('#ac-form').onsubmit = ev => {
      ev.preventDefault();
      try { const o = DB.buscarAcompanhamento($('#ac-num').value, $('#ac-tel').value); location.hash = '#/acompanhar/' + o.token; }
      catch (err) { if (!(err instanceof DB.ErroNegocio)) throw err; msg(err.message); travar(); }
    };
    travar();
    if (!DB.bloqueioAcompanhar()) $('#ac-num').focus();
  }

  // ------------------------------------------------------------ página da OS
  function pagina(root, o, params) {
    const L = DB.S.cfg.loja, c = DB.cliente(o.clienteId), H = DB.hoje();
    const [titulo, frase, ic] = etapaAtual(o);
    const orc = o.orcamento && o.orcamento.itens.length ? o.orcamento : null;
    const espera = orc && Pages.aprovar.aguardaResposta(o);
    const valor = DB.valorOS(o);
    const ck = Object.entries(o.checklistEntrada || {});
    const CK = { ok: ['ok', 'check', 'OK'], defeito: ['bad', 'x', 'Com defeito'], nt: ['nt', 'minus', 'Não testado'] };
    const secoes = [];

    if (espera) secoes.push(`<div class="apv-card ac-sec ac-hl"><h3>${icon('message', 16)} Seu orçamento</h3><p class="muted small">Confira os itens e responda por aqui. O conserto começa assim que você aprovar.</p>${Pages.aprovar.blocoOrcamento(o)}</div>`);

    if (o.status === 'pronto') secoes.push(`<div class="apv-card ac-sec ac-hl ok"><h3>${icon('box', 16)} Retirada</h3>
      <div class="apv-tot"><span>${o.semReparo ? (valor ? 'Taxa de diagnóstico' : 'Valor a pagar') : 'Valor a pagar'}</span><b>${valor ? F.moeda(valor) : 'Sem custo'}</b></div>
      ${o.garantiaDe ? '<div class="xs muted mt-s">Serviço feito na garantia, sem custo.</div>' : ''}
      <div class="ac-info mt"><div>${icon('pin', 15)}<span><b>Endereço</b>${e(L.endereco)}</span></div>${L.horario ? `<div>${icon('clock', 15)}<span><b>Horário</b>${e(L.horario)}</span></div>` : ''}</div>
      <a class="btn wa block mt" href="${whatsLoja(o, `Olá! Vi que meu ${DB.descOS(o)} (OS nº ${o.num}) está pronto. Quero combinar a retirada.`)}" target="_blank" rel="noopener">${icon('message', 17)} Chamar a loja no WhatsApp</a>
      <div class="xs muted c mt-s">WhatsApp da loja: ${F.fone(L.whatsapp)}</div></div>`);

    if (o.status === 'entregue') secoes.push(o.semReparo
      ? `<div class="apv-card ac-sec"><h3>${icon('check', 16)} Aparelho devolvido</h3><p class="muted small" style="margin:0">O aparelho foi retirado em ${F.data(o.entregueEm || o.dt)} sem conserto.</p></div>`
      : `<div class="apv-card ac-sec ac-hl ok"><h3>${icon('shield', 16)} Garantia</h3>${o.garantiaAte ? `<div class="apv-gar" style="margin-top:0">${icon('shield', 18)} ${o.garantiaAte >= H ? `Garantia válida até <b>&nbsp;${F.data(o.garantiaAte)}</b>` : `Garantia encerrada em ${F.data(o.garantiaAte)}`}</div>` : ''}
        <p class="muted small" style="margin:10px 0 0">Entregue em ${F.data(o.entregueEm || o.dt)}. A garantia cobre as peças trocadas e o serviço feito. Não cobre queda, contato com líquido, mau uso ou violação do selo.</p></div>`);

    secoes.push(`<div class="apv-card ac-sec"><h3>${icon('clock', 16)} Andamento</h3>${linhaDoTempo(o)}</div>`);

    if (orc && !espera) {
      const ap = o.aprovacao && o.aprovacao.status !== 'pendente' ? o.aprovacao : null;
      secoes.push(`<div class="apv-card ac-sec"><h3>${icon('receipt', 16)} Orçamento</h3>
        ${ap ? `<div class="pill ${ap.status === 'aprovado' ? 'ok' : 'bad'}">${icon(ap.status === 'aprovado' ? 'check' : 'x', 12)} ${ap.status === 'aprovado' ? 'Aprovado' : 'Recusado'}${ap.em ? ' em ' + F.dataHora(ap.em) : ''}</div>` : ''}
        ${o.garantiaDe ? '<div class="xs muted mt-s">Serviço na garantia: sem custo para você.</div>' : ''}
        ${Pages.aprovar.blocoOrcamento(o, { botoes: false })}</div>`);
    } else if (!orc && o.status === 'analise') secoes.push(`<div class="apv-card ac-sec"><h3>${icon('receipt', 16)} Orçamento</h3><p class="muted small" style="margin:0">Em preparação. Você recebe o orçamento pelo WhatsApp e também pode aprovar por aqui.</p></div>`);

    secoes.push(`<div class="apv-card ac-sec"><h3>${icon('phone2', 16)} Como o aparelho chegou</h3>
      <div class="ac-lbl">Defeito relatado</div><p class="ac-txt">${e([o.defeitos.join(', '), o.defeitoRelatado].filter(Boolean).join(' · ') || '—')}</p>
      ${ck.length ? `<div class="ac-lbl">Checklist de entrada</div><div class="ac-ck">${ck.map(([k, v]) => { const x = CK[v] || CK.nt; return `<span class="${x[0]}">${icon(x[1], 12)} ${e(k)}<small>${x[2]}</small></span>`; }).join('')}</div>` : ''}
      ${o.acessoriosDeixados.length ? `<div class="ac-lbl">Acessórios deixados</div><p class="ac-txt">${e(o.acessoriosDeixados.join(', '))}</p>` : ''}
      ${o.termoRisco ? `<div class="ac-lbl">Termo de responsabilidade</div><p class="ac-txt">Você foi avisado(a) destes riscos: ${e(o.termoRisco.riscos.concat(o.termoRisco.obs ? [o.termoRisco.obs] : []).join('; '))}.${o.termoRisco.assinadoEm ? ` Assinado em ${F.dataHora(o.termoRisco.assinadoEm)}.` : ''}</p>` : ''}
      ${o.fotosEntrada.length ? `<div class="ac-lbl">Fotos de entrada</div><div class="fotos-view">${o.fotosEntrada.map(src => `<img src="${src}" alt="Foto de entrada do aparelho">`).join('')}</div>` : ''}</div>`);

    if (o.status !== 'pronto') secoes.push(`<a class="btn wa block ac-wa" href="${whatsLoja(o)}" target="_blank" rel="noopener">${icon('message', 17)} Falar com a loja no WhatsApp</a>`);

    root.innerHTML = cabecalho() + `<div class="apv-card"><div class="apv-top"><small>Ordem de serviço nº ${o.num}${o.garantiaDe ? ' · garantia' : ''}</small><h2>${e(DB.descOS(o))}${o.aparelho.cor ? ' · ' + e(o.aparelho.cor) : ''}</h2><span>Olá, ${e(F.primeiro(c ? c.nome : ''))}!</span></div>
        <div class="ac-datas"><div><small>Entrada</small><b>${F.dataHora(o.dt)}</b></div>${o.status === 'entregue' ? `<div><small>Entregue em</small><b>${F.data(o.entregueEm || o.dt)}</b></div>` : `<div><small>Previsão de entrega</small><b>${F.data(o.previsao)}</b></div>`}</div>
        <div class="ac-now st-${o.status}${o.semReparo ? ' sem' : ''}"><span class="ac-ico">${icon(ic, 22)}</span><div><small>Etapa atual</small><b>${e(titulo)}</b><p>${e(frase)}</p></div></div></div>`
      + secoes.join('') + rodape();
    Pages.aprovar.ligarOrcamento(root, o, 'cliente', () => render(root, params));
  }

  function render(root, params) {
    clearInterval(relogio);
    document.title = 'Acompanhe seu conserto · ' + DB.S.cfg.loja.nome;
    if (!params.token) return busca(root);
    const o = DB.osPorAcompanhar(params.token);
    if (!o) {
      root.innerHTML = cabecalho() + `<div class="apv-card"><div class="apv-done">${icon('alert', 34)}<h2>Link inválido</h2><p class="muted">Não encontramos esse conserto. Confira o link ou busque pelo número da OS.</p><a class="btn primary mt" href="#/acompanhar">${icon('search', 16)} Buscar pelo número da OS</a></div></div>` + rodape();
      return;
    }
    pagina(root, o, params);
  }
  return { title: 'Acompanhe seu conserto', render };
})();

// Impressão: modelos em cupom 80 mm e folha A4 (CSS @media print). Cada impressão oferece os dois formatos.
window.Print = (function () {
  const e = F.esc;
  const CK_TXT = { ok: 'OK', defeito: 'Com defeito', nt: 'Não testado' };

  function cabecalho() {
    const L = DB.S.cfg.loja;
    return `<div class="doc-h">
      <div class="doc-logo">${UI.logoDatacel(30, true)}</div>
      <div class="doc-loja"><b>${e(L.nome)}</b> · Celulares, acessórios e assistência técnica<br>${e(L.endereco)}<br>CNPJ ${F.doc(L.cnpj)} · Tel. ${F.fone(L.telefone)} · WhatsApp ${F.fone(L.whatsapp)}</div>
    </div>`;
  }
  const assinatura = (quem) => `<div class="doc-ass"><div><span></span>${e(quem)}</div><div><span></span>${e(DB.S.cfg.loja.nome)}</div></div>`;
  function padraoSVG(seq, size = 66) {
    if (!seq) return '';
    const pts = String(seq).split('-').map(Number).filter(n => n >= 1 && n <= 9);
    const pos = n => [((n - 1) % 3) * 22 + 11, Math.floor((n - 1) / 3) * 22 + 11];
    let s = `<svg width="${size}" height="${size}" viewBox="0 0 66 66" class="doc-pad">`;
    for (let i = 1; i <= 9; i++) { const [x, y] = pos(i); s += `<circle cx="${x}" cy="${y}" r="3" fill="#000"/>`; }
    if (pts.length > 1) s += `<polyline points="${pts.map(n => pos(n).join(',')).join(' ')}" fill="none" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (pts.length) { const [x, y] = pos(pts[0]); s += `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="#000" stroke-width="1.6"/>`; }
    return s + '</svg>';
  }

  // QR code da área do cliente (gerado aqui mesmo, sem serviço externo)
  function qrAcompanhar(o) {
    return `<div class="doc-qr">${QR.svg(DB.linkAcompanhar(o), 104)}<div><b>Acompanhe seu conserto</b><span>Aponte a câmera do celular para o código. Você vê cada etapa, o orçamento e quando o aparelho fica pronto.</span><small>OS nº ${o.num}</small></div></div>`;
  }

  // ------------------------------------------------------------ modelos
  function viaOS(o) {
    const c = DB.cliente(o.clienteId) || {};
    const ck = Object.entries(o.checklistEntrada || {});
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Ordem de serviço nº ${o.num}${o.garantiaDe ? ' · GARANTIA' : ''}${o.interna ? ' · INTERNA' : ''}</h4>
      <div class="ln"><span>Entrada</span><b>${F.dataHora(o.dt)}</b></div>
      <div class="ln"><span>Previsão</span><b>${F.data(o.previsao)}</b></div>
      <hr>
      <div class="kv2"><span>Cliente</span><b>${e(c.nome || 'Loja (revisão interna)')}</b><span>Telefone</span><b>${F.fone(c.telefone)}</b>${c.cpfCnpj ? `<span>CPF</span><b>${F.doc(c.cpfCnpj)}</b>` : ''}
        <span>Aparelho</span><b>${e(DB.descOS(o))} ${e(o.aparelho.cor)}</b><span>IMEI</span><b>${F.imei(o.aparelho.imei)}</b>
        <span>Técnico</span><b>${e(DB.nomeUsuario(o.tecnicoId))}</b><span>Prioridade</span><b>${o.prioridade === 'urgente' ? 'URGENTE' : 'Normal'}</b></div>
      <hr>
      <div class="doc-sec">Defeito relatado</div>
      <div>${e([o.defeitos.join(', '), o.defeitoRelatado].filter(Boolean).join(' · '))}</div>
      ${o.senha || o.padraoDesenho ? `<div class="doc-sec">Senha / padrão</div><div class="row-p">${o.senha ? `<span>Senha: ${e(o.senha)}</span>` : ''}${padraoSVG(o.padraoDesenho)}</div>` : ''}
      ${ck.length ? `<div class="doc-sec">Checklist de entrada</div><div class="doc-ck">${ck.map(([k, v]) => `<span>${e(k)}: <b>${CK_TXT[v] || v}</b></span>`).join('')}</div>` : ''}
      <div class="doc-sec">Acessórios deixados</div><div>${o.acessoriosDeixados.length ? e(o.acessoriosDeixados.join(', ')) : 'Nenhum'}</div>
      ${o.taxaDiagnostico ? `<div class="doc-sec">Taxa de diagnóstico</div><div>${F.moeda(o.taxaDiagnostico)} (cobrada se o orçamento for recusado)</div>` : ''}
      ${o.termoRisco ? `<div class="doc-sec">Termo de responsabilidade (riscos avisados)</div><div>${e(o.termoRisco.riscos.concat(o.termoRisco.obs ? [o.termoRisco.obs] : []).join('; '))}.<br>${o.termoRisco.assinadoEm ? `Assinado pelo cliente em ${F.dataHora(o.termoRisco.assinadoEm)}${o.termoRisco.forma === 'tela' ? ' (na tela)' : ' (no papel)'}.` : '<b>Assinatura do cliente no termo impresso.</b>'}</div>` : ''}
      ${DB.osAcompanhavel(o) ? qrAcompanhar(o) : ''}
      <hr>
      <div class="small-p">Termos: o orçamento tem validade de 7 dias. Aparelhos não retirados em 90 dias após o aviso de pronto poderão ser vendidos para cobrir custos (art. 1.275 do Código Civil). A loja não se responsabiliza por dados não salvos nem por chip e cartão não declarados. Serviço com garantia de ${DB.S.cfg.garantia.servicoDias} dias, que não cobre queda, contato com líquido, mau uso ou violação do selo.</div>
      ${assinatura(c.nome || 'Cliente')}
    </div>`;
  }
  // Termo de responsabilidade: impresso e assinado pelo cliente na abertura da OS (fica com a loja)
  function termoRisco(o) {
    const c = DB.cliente(o.clienteId) || {}, t = o.termoRisco || { riscos: [], obs: '' }, L = DB.S.cfg.loja;
    const cidade = (String(L.endereco).split('·').pop() || '').trim();
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Termo de responsabilidade · OS nº ${o.num}</h4>
      <div class="kv2"><span>Cliente</span><b>${e(c.nome || '—')}</b>${c.cpfCnpj ? `<span>CPF</span><b>${F.doc(c.cpfCnpj)}</b>` : ''}<span>Telefone</span><b>${F.fone(c.telefone)}</b>
        <span>Aparelho</span><b>${e(DB.descOS(o))} ${e(o.aparelho.cor)}</b><span>IMEI</span><b>${F.imei(o.aparelho.imei)}</b><span>Defeito</span><b>${e([o.defeitos.join(', '), o.defeitoRelatado].filter(Boolean).join(' · '))}</b></div>
      <div class="doc-sec">Riscos deste reparo</div>
      <div class="doc-riscos">${t.riscos.map(r => `<div>☑ ${e(r)}</div>`).join('')}${t.obs ? `<div>☑ ${e(t.obs)}</div>` : ''}</div>
      <div class="small-p" style="margin-top:8px">Declaro que fui informado(a) dos riscos acima, que podem acontecer durante a desmontagem, o teste ou o reparo do aparelho, mesmo com todo o cuidado do técnico, e que eles já existem por causa do estado em que o aparelho chegou à loja. Autorizo o serviço assim mesmo. Se algum desses riscos acontecer, a loja vai me avisar antes de qualquer custo extra, e eu não vou responsabilizá-la por ele.</div>
      <div class="small-p">${e(cidade)}, ${F.dataLonga(F.diaLocal(o.dt))}${t.assinadoEm ? ` · assinado às ${F.dataHora(t.assinadoEm).split(' ').pop()}` : ''}.</div>
      ${t.forma === 'tela' && t.assinatura ? `<div class="doc-ass-img">${UI.assinaturaSVG(t.assinatura, 200)}<span>${e(c.nome || 'Cliente')} · assinado na tela em ${F.dataHora(t.assinadoEm)}</span></div>` : assinatura(c.nome || 'Cliente')}
    </div>`;
  }
  function orcamento(o) {
    const c = DB.cliente(o.clienteId) || {}, orc = o.orcamento || { itens: [], total: 0, validadeDias: 7 };
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Orçamento · OS nº ${o.num}</h4>
      <div class="kv2"><span>Cliente</span><b>${e(c.nome || '—')}</b><span>Aparelho</span><b>${e(DB.descOS(o))}</b><span>IMEI</span><b>${F.imei(o.aparelho.imei)}</b></div>
      ${o.diagnostico ? `<div class="doc-sec">Diagnóstico</div><div>${e(o.diagnostico)}</div>` : ''}
      <hr>
      <table class="doc-tab"><thead><tr><th>Descrição</th><th class="r">Qtd</th><th class="r">Valor</th></tr></thead><tbody>
      ${orc.itens.map(i => `<tr><td>${e(i.desc)}${i.tipo === 'peca' ? ` <small>(${e((DB.peca(i.pecaId) || {}).qualidade || '')})</small>` : ''}</td><td class="r">${i.qtd}</td><td class="r">${F.moeda(i.valor * i.qtd)}</td></tr>`).join('')}
      </tbody></table>
      <div class="ln tot"><span>Total</span><b>${F.moeda(DB.valorOS(o))}</b></div>
      <div class="small-p">Validade: ${orc.validadeDias} dias. Garantia do serviço: ${DB.S.cfg.garantia.servicoDias} dias.</div>
      ${assinatura(c.nome || 'Cliente')}
    </div>`;
  }
  function comprovante(v) {
    const c = DB.cliente(v.clienteId);
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Comprovante de venda nº ${v.num}${v.status === 'cancelada' ? ' · CANCELADA' : ''}</h4>
      <div class="ln"><span>${F.dataHora(v.dt)}</span><span>Vendedor: ${e(DB.nomeUsuario(v.vendedorId))}</span></div>
      ${c ? `<div class="ln"><span>Cliente</span><b>${e(c.nome)}</b></div>` : ''}
      ${v.clienteDoc ? `<div class="ln"><span>CPF/CNPJ</span><span>${F.doc(v.clienteDoc)}</span></div>` : ''}
      <hr>
      <table class="doc-tab"><thead><tr><th>Item</th><th class="r">Qtd</th><th class="r">Valor</th></tr></thead><tbody>
      ${v.itens.map(l => { const ap = l.tipo === 'aparelho' && DB.aparelho(l.ref); return `<tr><td>${e(l.desc)}${ap ? `<br><small>IMEI ${F.imei(ap.imei)}</small>` : ''}${l.desconto ? `<br><small>desconto −${F.moeda(l.desconto)}</small>` : ''}</td><td class="r">${l.qtd}</td><td class="r">${F.moeda(l.preco * l.qtd - l.desconto)}</td></tr>`; }).join('')}
      </tbody></table>
      <div class="ln"><span>Subtotal</span><span>${F.moeda(v.subtotal)}</span></div>
      ${v.desconto ? `<div class="ln"><span>Descontos</span><span>−${F.moeda(v.desconto)}</span></div>` : ''}
      <div class="ln tot"><span>Total</span><b>${F.moeda(v.total)}</b></div>
      ${v.trocaAbatimento ? `<div class="ln"><span>Crédito de troca</span><span>−${F.moeda(v.trocaAbatimento.valor)}</span></div>` : ''}
      ${v.pagamentos.filter(p => p.valor).map(p => `<div class="ln"><span>${F.forma(p.forma, p.parcelas)}</span><span>${F.moeda(p.valor)}</span></div>`).join('')}
      ${v.troco ? `<div class="ln"><span>Troco</span><span>${F.moeda(v.troco)}</span></div>` : ''}
      <hr><div class="small-p c">Documento não fiscal. Obrigado pela preferência!</div>
    </div>`;
  }
  function termoGarantia(v) {
    const c = DB.cliente(v.clienteId) || {}, G = DB.S.cfg.garantia;
    const aps = v.itens.filter(l => l.tipo === 'aparelho'), oss = v.itens.filter(l => l.tipo === 'os').map(l => DB.os(l.ref)).filter(o => o && !o.semReparo);
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Termo de garantia</h4>
      <div class="kv2"><span>Cliente</span><b>${e(c.nome || '—')}</b><span>Venda</span><b>nº ${v.num} · ${F.data(v.dt)}</b></div>
      <hr>
      ${aps.map(l => { const a = DB.aparelho(l.ref) || {}; return `<div class="doc-sec">Aparelho</div><div>${e(l.desc)} · IMEI ${F.imei(a.imei)}<br>Garantia de <b>${G.aparelhoDias} dias</b>, até <b>${F.data(a.garantiaAte)}</b>.</div>`; }).join('')}
      ${oss.map(o => `<div class="doc-sec">Serviço · OS nº ${o.num}</div><div>${e(DB.descOS(o))}: ${e(o.orcamento.itens.map(i => i.desc).join(', '))}<br>Garantia de <b>${G.servicoDias} dias</b>, até <b>${F.data(o.garantiaAte)}</b>, sobre as peças trocadas e o serviço feito.</div>`).join('')}
      ${!aps.length && !oss.length ? '<div>Produtos com garantia legal de 90 dias contra defeito de fabricação.</div>' : ''}
      <hr>
      <div class="doc-sec">A garantia não cobre</div>
      <div class="small-p">Queda, pancada ou tela trincada após a entrega; contato com líquido ou umidade; mau uso, uso de carregadores não originais ou fora do padrão; violação do selo de garantia ou reparo feito por terceiros; problemas de software causados por aplicativos ou atualizações.</div>
      <div class="small-p">Para acionar a garantia, traga o aparelho com este termo ou o comprovante da compra.</div>
      ${assinatura(c.nome || 'Cliente')}
    </div>`;
  }
  function termoAvaliacao(av) {
    const c = DB.cliente(av.clienteId) || {}, ap = av.aparelho;
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Termo de ${av.tipo === 'troca' ? 'troca' : 'compra'} de aparelho seminovo · nº ${av.num}</h4>
      <div class="kv2"><span>Vendedor</span><b>${e(c.nome || '—')}</b><span>CPF</span><b>${F.doc(c.cpfCnpj)}</b><span>Telefone</span><b>${F.fone(c.telefone)}</b>
      <span>Aparelho</span><b>${e([ap.marca, ap.modelo, ap.armazenamento, ap.cor].filter(Boolean).join(' '))}</b><span>IMEI 1</span><b>${F.imei(ap.imei)}</b>${ap.imei2 ? `<span>IMEI 2</span><b>${F.imei(ap.imei2)}</b>` : ''}
      <span>Valor</span><b>${F.moeda(av.valorFinal)} ${av.tipo === 'troca' ? '(crédito de troca)' : `(${av.pagamento === 'dinheiro' ? 'pago em dinheiro' : 'pago por Pix'})`}</b><span>Data</span><b>${F.dataHora(av.dt)}</b></div>
      <hr>
      <div class="doc-sec">Declaração de procedência</div>
      <div class="small-p">Eu, ${e(c.nome || '______________________')}, CPF ${F.doc(c.cpfCnpj) || '______________'}, declaro ser o legítimo proprietário do aparelho descrito acima, que ele não é produto de furto, roubo ou qualquer ato ilícito, não possui restrição ou bloqueio junto às operadoras e está desvinculado de contas (iCloud / Google). Transfiro a propriedade à ${e(DB.S.cfg.loja.nome)} pelo valor acima, e me responsabilizo civil e criminalmente pela veracidade destas informações.</div>
      ${assinatura(c.nome || 'Vendedor')}
    </div>`;
  }
  function fechamentoCaixa(cx) {
    const r = DB.resumoCaixa(cx);
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Fechamento de caixa</h4>
      <div class="ln"><span>Abertura</span><span>${F.dataHora(cx.abertoEm)} · ${e(DB.nomeUsuario(cx.abertoPor))}</span></div>
      <div class="ln"><span>Fechamento</span><span>${cx.fechadoEm ? F.dataHora(cx.fechadoEm) + ' · ' + e(DB.nomeUsuario(cx.fechadoPor)) : 'em aberto'}</span></div>
      <hr>
      <div class="ln"><span>Vendas (${r.n})</span><b>${F.moeda(r.total)}</b></div>
      ${Object.entries(r.porForma).map(([f, v]) => `<div class="ln"><span>${F.forma(f)}</span><span>${F.moeda(v)}</span></div>`).join('')}
      <hr>
      <div class="ln"><span>Troco inicial</span><span>${F.moeda(cx.valorInicial)}</span></div>
      <div class="ln"><span>+ Suprimentos</span><span>${F.moeda(r.suprimentos)}</span></div>
      <div class="ln"><span>− Sangrias</span><span>${F.moeda(r.sangrias)}</span></div>
      <div class="ln"><span>− Compras de seminovo</span><span>${F.moeda(r.compras)}</span></div>
      <div class="ln tot"><span>Dinheiro esperado</span><b>${F.moeda(r.esperadoDinheiro)}</b></div>
      ${cx.contado ? `<div class="ln"><span>Dinheiro contado</span><b>${F.moeda(cx.contado.dinheiro)}</b></div><div class="ln tot"><span>Diferença</span><b>${cx.diferenca > 0 ? '+' : ''}${F.moeda(cx.diferenca)}</b></div>` : ''}
      ${cx.obs ? `<div class="small-p">Obs.: ${e(cx.obs)}</div>` : ''}
      ${assinatura(DB.nomeUsuario(cx.fechadoPor || cx.abertoPor))}
    </div>`;
  }
  function listaCotacao(grupos) {
    return `<div class="doc">${cabecalho()}
      <h4 class="doc-t">Lista de cotação · ${F.data(DB.hoje())}</h4>
      ${grupos.map(g => `<div class="doc-sec">${e(g.fornecedor.nome)}${g.fornecedor.telefone ? ' · ' + F.fone(g.fornecedor.telefone) : ''}</div>
        <table class="doc-tab"><thead><tr><th>Item</th><th class="r">Atual</th><th class="r">Mín.</th><th class="r">Pedir</th></tr></thead><tbody>
        ${g.itens.map(x => `<tr><td>${e(x.item.nome)}${x.os.length ? ` <small>(OS ${x.os.map(n => '#' + n).join(', ')})</small>` : ''}</td><td class="r">${x.atual}</td><td class="r">${x.minimo}</td><td class="r"><b>${x.qtd}</b></td></tr>`).join('')}
        </tbody></table>`).join('')}
    </div>`;
  }

  // ------------------------------------------------------------ janela de impressão (escolha do formato)
  function imprimir(html, formato) {
    let area = document.getElementById('print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.className = 'pa-' + formato;
    area.innerHTML = html;
    let st = document.getElementById('page-style');
    if (!st) { st = document.createElement('style'); st.id = 'page-style'; document.head.appendChild(st); }
    st.textContent = formato === 'a4' ? '@page { size: A4; margin: 14mm; }' : '@page { size: 80mm auto; margin: 3mm; }';
    setTimeout(() => window.print(), 60);
  }
  function abrir(titulo, html) {
    let formato = DB.S.cfg.impressao.padrao === 'A4' ? 'a4' : '80mm';
    const m = UI.modal({
      title: titulo, sub: 'Escolha o formato. Na impressora térmica use o cupom de 80 mm.', size: 'wide',
      body: `<div class="tabs mb" role="tablist"><button class="tab" data-fmt="80mm">${UI.icon('receipt', 15)} Cupom 80mm</button><button class="tab" data-fmt="a4">${UI.icon('doc', 15)} Folha A4</button></div>
        <div class="print-prev"><div class="pp-paper">${html}</div></div>`,
      footer: `<button class="btn" data-close>Fechar</button><button class="btn primary" data-ok>${UI.icon('printer', 16)} Imprimir</button>`
    });
    const marcar = () => {
      UI.$$('[data-fmt]', m.el).forEach(b => b.classList.toggle('on', b.dataset.fmt === formato));
      UI.$('.pp-paper', m.el).className = 'pp-paper pa-' + formato;
    };
    UI.$$('[data-fmt]', m.el).forEach(b => b.onclick = () => { formato = b.dataset.fmt; marcar(); });
    UI.$('[data-ok]', m.el).onclick = () => imprimir(html, formato);
    marcar();
    return m;
  }

  return { cabecalho, padraoSVG, qrAcompanhar, viaOS, termoRisco, orcamento, comprovante, termoGarantia, termoAvaliacao, fechamentoCaixa, listaCotacao, imprimir, abrir };
})();

// Nota fiscal: código isolado para trocar depois pela integração real (Focus NFe, PlugNotas, NFE.io...).
// Interface: Fiscal.emitirNota(venda, tipo) → nota. Na demonstração só o modo "simulado" funciona.
window.Fiscal = (function () {
  const PRODUTOS = ['aparelho', 'acessorio', 'peca'];
  const SERVICOS = ['os', 'servico'];
  const PROVEDORES = ['Focus NFe', 'PlugNotas', 'NFE.io', 'Outro'];
  const AVISO = 'Para emitir notas reais, são necessários certificado digital, credenciamento na Sefaz-RJ e contrato com um provedor emissor.';

  // Produtos geram NFC-e; serviços geram NFS-e. Venda mista gera as duas.
  function tiposDaVenda(v) {
    const t = [];
    if (v.itens.some(l => PRODUTOS.includes(l.tipo) && l.preco * l.qtd - l.desconto > 0)) t.push('NFC-e');
    if (v.itens.some(l => SERVICOS.includes(l.tipo) && l.preco * l.qtd - l.desconto > 0)) t.push('NFS-e');
    return t;
  }
  const notasDaVenda = v => (v.fiscal.notas || []).map(DB.nota).filter(Boolean);
  const pendentes = v => tiposDaVenda(v).filter(t => !notasDaVenda(v).some(n => n.tipo === t && n.status === 'emitida'));

  function chaveFicticia(tipo, numero, serie) {
    const cfg = DB.S.cfg, d = DB.hoje();
    const base = '33' + d.slice(2, 4) + d.slice(5, 7) + String(cfg.loja.cnpj).replace(/\D/g, '').padStart(14, '0') + (tipo === 'NFC-e' ? '65' : '99') +
      String(serie).padStart(3, '0') + String(numero).padStart(9, '0') + '1' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
    let soma = 0, peso = 2;
    for (let i = base.length - 1; i >= 0; i--) { soma += Number(base[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
    const dv = 11 - (soma % 11);
    return base + (dv >= 10 ? 0 : dv);
  }

  function emitirNota(v, tipo) {
    const f = DB.S.cfg.fiscal;
    if (!DB.pode('vender')) DB.erro('Seu perfil não emite notas.');
    if (f.modo !== 'simulado') DB.erro('Modo Produção ainda não está disponível nesta demonstração. ' + AVISO);
    if (v.status !== 'ok') DB.erro('Venda cancelada não emite nota.');
    if (!tiposDaVenda(v).includes(tipo)) DB.erro(`Essa venda não tem itens para ${tipo}.`);
    if (notasDaVenda(v).some(n => n.tipo === tipo && n.status === 'emitida')) DB.erro(`A ${tipo} dessa venda já foi emitida.`);
    const itens = v.itens.filter(l => (tipo === 'NFC-e' ? PRODUTOS : SERVICOS).includes(l.tipo));
    const valor = F.r2(itens.reduce((s, l) => s + l.preco * l.qtd - l.desconto, 0));
    const serie = tipo === 'NFC-e' ? f.serieNFCe : 1;
    const numero = tipo === 'NFC-e' ? f.proxNumNFCe++ : f.proxNumNFSe++;
    const n = { id: DB.uid('nf'), tipo, numero, serie, vendaId: v.id, clienteDoc: v.clienteDoc || '', valor, status: 'emitida', emitidaEm: DB.agoraISO(), chave: chaveFicticia(tipo, numero, serie), xmlSimulado: '' };
    n.xmlSimulado = `<${tipo === 'NFC-e' ? 'NFe' : 'NFSe'} simulacao="true"><numero>${numero}</numero><serie>${serie}</serie><chave>${n.chave}</chave><emitente>${DB.S.cfg.loja.cnpj}</emitente><destinatario>${n.clienteDoc}</destinatario><valor>${valor.toFixed(2)}</valor>` +
      itens.map(l => `<item><desc>${F.esc(l.desc)}</desc><ncm>${ncm(l)}</ncm><qtd>${l.qtd}</qtd><valor>${(l.preco * l.qtd - l.desconto).toFixed(2)}</valor></item>`).join('') + `</${tipo === 'NFC-e' ? 'NFe' : 'NFSe'}>`;
    DB.S.notas.push(n);
    v.fiscal.notas = (v.fiscal.notas || []).concat(n.id);
    DB.mudou();
    return n;
  }
  function ncm(l) {
    if (l.tipo === 'aparelho') return '85171300';
    if (l.tipo === 'acessorio') { const a = DB.acessorio(l.ref); return (a && a.ncm) || '00000000'; }
    if (l.tipo === 'peca') { const p = DB.peca(l.ref); return (p && p.ncm) || '85177099'; }
    return '—';
  }
  function emitirTodas(v) { return pendentes(v).map(t => emitirNota(v, t)); }
  function cancelarNota(id) {
    if (!DB.pode('financeiro')) DB.erro('Só o dono cancela notas.');
    const n = DB.nota(id); if (!n) DB.erro('Nota não encontrada.');
    if (n.status !== 'emitida') DB.erro('Essa nota não está emitida.');
    n.status = 'cancelada'; n.canceladaEm = DB.agoraISO(); DB.mudou(); return n;
  }

  // DANFE / recibo simplificado (imprimível) com marca d'água
  function htmlNota(n) {
    const v = DB.venda(n.vendaId), L = DB.S.cfg.loja;
    const itens = v ? v.itens.filter(l => (n.tipo === 'NFC-e' ? PRODUTOS : SERVICOS).includes(l.tipo)) : [];
    const e = F.esc;
    return `<div class="doc nota">
      <div class="wm">SIMULAÇÃO — SEM VALOR FISCAL</div>
      ${Print.cabecalho()}
      <h4 class="doc-t">${n.tipo === 'NFC-e' ? 'DANFE NFC-e · Documento auxiliar da nota fiscal de consumidor eletrônica' : 'NFS-e · Recibo simplificado da nota fiscal de serviço'}</h4>
      <div class="ln"><span>Número ${n.numero} · Série ${n.serie}</span><span>${F.dataHora(n.emitidaEm)}</span></div>
      <div class="ln"><span>Status</span><b>${n.status === 'emitida' ? 'Emitida (simulação)' : 'Cancelada (simulação)'}</b></div>
      <hr>
      <table class="doc-tab"><thead><tr><th>Item</th><th>NCM</th><th class="r">Qtd</th><th class="r">Valor</th></tr></thead><tbody>
      ${itens.map(l => `<tr><td>${e(l.desc)}</td><td>${ncm(l)}</td><td class="r">${l.qtd}</td><td class="r">${F.moeda(l.preco * l.qtd - l.desconto)}</td></tr>`).join('')}
      </tbody></table>
      <div class="ln tot"><span>Total</span><b>${F.moeda(n.valor)}</b></div>
      <hr>
      <div class="ln"><span>Consumidor</span><span>${n.clienteDoc ? F.doc(n.clienteDoc) : 'Não identificado'}</span></div>
      <div class="small-p">Chave de acesso:<br><b class="mono">${n.chave.replace(/(\d{4})/g, '$1 ')}</b></div>
      <div class="small-p">Emitente: ${e(L.nome)} · CNPJ ${F.doc(L.cnpj)}</div>
      <div class="small-p c">Consulta: sem validade. Documento gerado em modo de simulação, ${e(AVISO.toLowerCase())}</div>
    </div>`;
  }

  return { PROVEDORES, AVISO, tiposDaVenda, notasDaVenda, pendentes, emitirNota, emitirTodas, cancelarNota, htmlNota };
})();

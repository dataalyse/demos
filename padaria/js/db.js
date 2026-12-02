// =====================================================================
//  Camada de dados do protótipo da padaria (mesma base da agropecuária e do salão).
//  Reproduz as regras que, na versão final, ficam em funções do banco
//  (finalizar_venda, registrar_producao, registrar_sobra, criar_encomenda,
//  entregar_encomenda, receber_fiado, fechar_caixa...) e as "views"
//  (vw_sugestao_producao, vw_perdas, vw_fiado, vw_resumo_painel...), com as
//  mesmas mensagens de erro. Os dados ficam no localStorage do navegador.
// =====================================================================
window.DB = (function () {
  const KEY = 'padaria-prototipo-v2';
  const VERSAO = 2;
  const CATEGORIAS = [['paes', 'Pães'], ['salgados', 'Salgados'], ['doces', 'Doces e bolos'], ['bebidas', 'Café e bebidas'], ['mercearia', 'Mercearia e frios']];
  const DESTINOS = [['reaproveitado', 'Reaproveitado (torrada, farinha de rosca, pudim)'], ['doacao', 'Doação'], ['descarte', 'Descarte (lixo)']];
  const STATUS_ENC = [['pendente', 'A fazer'], ['em_producao', 'Em produção'], ['pronta', 'Pronta para retirar'], ['entregue', 'Entregue'], ['cancelada', 'Cancelada']];
  let S = null;
  let cache = {};
  let semeando = false;

  class ErroNegocio extends Error {
    constructor(msg, codigo) { super(msg); this.codigo = codigo; }
  }
  function erro(msg, codigo) { throw new ErroNegocio(msg, codigo); }

  function uid(p) { return p + '_' + Math.random().toString(36).slice(2, 9) + Math.random().toString(36).slice(2, 6); }
  function agora() { return new Date().toISOString(); }
  function hoje() { return F.hojeISO(); }
  function agoraMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function horaAgora() { return F.hm(agoraMin()); }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }

  // ---------------------------------------------------------------- persistência
  function carregar() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        // Demonstração intocada de outro dia: gera de novo para as datas baterem com hoje
        if (d && d.versao === VERSAO && (d.alterado || d.gerado_em === hoje())) { S = d; return; }
      }
    } catch (e) { /* armazenamento indisponível: segue com seed em memória */ }
    S = gerarSeed();
    gravar();
  }
  function gravar() {
    cache = {};
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Não foi possível salvar no navegador.', e); }
  }
  function salvar() { if (!semeando) { S.alterado = true; gravar(); } else cache = {}; }
  function restaurarDemo() { S = gerarSeed(); gravar(); }
  function exportarBackup() { return JSON.stringify(S); }
  function importarBackup(txt) {
    let d;
    try { d = JSON.parse(txt); } catch (e) { erro('Arquivo inválido: não é um backup do sistema.'); }
    if (!d || d.versao !== VERSAO || !Array.isArray(d.vendas) || !Array.isArray(d.producoes)) erro('Arquivo inválido: não é um backup do sistema da padaria.');
    S = d; S.alterado = true; gravar();
  }

  // ---------------------------------------------------------------- acesso
  const byId = (lista, id) => S[lista].find(x => x.id === id);
  const produto = id => byId('produtos', id);
  const insumo = id => byId('insumos', id);
  const cliente = id => byId('clientes', id);
  const venda = id => byId('vendas', id);
  const encomenda = id => byId('encomendas', id);
  function produtosAtivos() { return S.produtos.filter(p => p.ativo !== false); }
  function insumosAtivos() { return S.insumos.filter(i => i.ativo !== false); }
  // Produtos que a padaria fabrica e que entram no planejamento da produção (o que é feito na hora, como café, não entra)
  function produzidos() { return produtosAtivos().filter(p => p.tipo === 'producao'); }
  function usuario() { return byId('usuarios', S.usuario_atual) || S.usuarios[0]; }
  function trocarUsuario(id) { S.usuario_atual = id; gravar(); }
  function pode(...perfis) { return perfis.includes(usuario().perfil); }
  function exigirPerfil(...perfis) {
    if (semeando) return;
    const u = usuario();
    const nomes = { admin: 'administrador', caixa: 'balcão/caixa', producao: 'produção' };
    if (!perfis.includes(u.perfil)) erro(`Seu perfil (${nomes[u.perfil]}) não tem permissão para esta operação.`, 'permissao');
  }
  function horarioDia(data) {
    const h = S.loja.horarios[F.parseData(data).getDay()];
    return h ? { abre: F.min(h.abre), fecha: F.min(h.fecha) } : null;
  }
  function nomeCategoria(c) { const x = CATEGORIAS.find(k => k[0] === c); return x ? x[1] : c; }
  function porKg(p) { return p.unidade === 'KG'; }
  function nomeItem(i) { const p = i.produto_id && produto(i.produto_id); return p ? p.nome : (i.nome || '?'); }
  function qtdItem(i) { const p = i.produto_id && produto(i.produto_id); return p ? qtdTxt(p, i.qtd) : i.qtd + ' un'; }
  // "50x Coxinha" ou "2 kg de Pão francês" (itens de encomenda)
  function itemEnc(i) { const p = i.produto_id && produto(i.produto_id); if (p && porKg(p)) return F.qtd(i.qtd, 'KG') + ' kg de ' + i.descricao; return (i.qtd > 1 ? i.qtd + 'x ' : '') + i.descricao; }
  function qtdTxt(p, q) { return porKg(p) ? F.qtd(q, 'KG') + ' kg' : F.qtd(q, 'UN') + (p.unidade_txt ? ' ' + p.unidade_txt : ' un'); }

  // ---------------------------------------------------------------- custos (ficha técnica)
  // Custo dos ingredientes de 1 unidade (ou 1 kg) do produto; revenda usa o custo de compra
  function custoProduto(p) {
    if (typeof p === 'string') p = produto(p);
    if (!p) return 0;
    if (p.tipo === 'revenda') return p.custo || 0;
    return F.r2((p.ficha || []).reduce((s, f) => { const i = insumo(f.insumo_id); return s + (i ? i.custo * f.qtd : 0); }, 0));
  }
  function margem(p) {
    if (typeof p === 'string') p = produto(p);
    const c = custoProduto(p);
    return p.preco > 0 ? (p.preco - c) / p.preco * 100 : 0;
  }
  // Baixa (ou devolve, com fator negativo) os ingredientes usados em "qtd" do produto
  function consumirInsumos(p, qtd) {
    (p.ficha || []).forEach(f => {
      const i = insumo(f.insumo_id);
      if (i) i.estoque = F.r3(Math.max(0, i.estoque - f.qtd * qtd));
    });
  }

  // ---------------------------------------------------------------- balcão (vendas)
  function caixaFechado(data) { return S.fechamentos.some(f => f.data === data && !f.reaberto_em); }
  function totalItens(itens) { return F.r2(itens.reduce((s, i) => s + F.r2(i.preco * i.qtd), 0)); }
  function validarQtd(p, q) {
    if (!(q > 0)) erro(`Informe a quantidade de ${p.nome}.`);
    if (!porKg(p) && Math.abs(q - Math.round(q)) > 1e-9) erro(`${p.nome} é vendido por unidade: a quantidade precisa ser um número inteiro.`);
    if (porKg(p) && q > 30) erro(`Quantidade muito alta para ${p.nome} (${F.qtd(q, 'KG')} kg). Confira o peso digitado.`);
  }
  // Fiado: saldo devedor do cliente (compras - pagamentos)
  function saldoFiado(cid) {
    if (!cache.fiado) {
      cache.fiado = {};
      S.fiado.forEach(m => { cache.fiado[m.cliente_id] = F.r2((cache.fiado[m.cliente_id] || 0) + (m.tipo === 'compra' ? m.valor : -m.valor)); });
    }
    return cache.fiado[cid] || 0;
  }
  function validarFiado(c, valor) {
    if (!c) erro('Venda fiado precisa de cliente: escolha ou cadastre o cliente.');
    if (!c.aceita_fiado) erro(`${c.nome} não tem fiado liberado. O administrador libera na ficha do cliente.`);
    const saldo = saldoFiado(c.id);
    if (c.limite_fiado && F.r2(saldo + valor) > c.limite_fiado + 0.001) {
      erro(`Passa do limite de fiado de ${c.nome}: deve ${F.moeda(saldo)}, limite ${F.moeda(c.limite_fiado)}. Disponível: ${F.moeda(Math.max(0, c.limite_fiado - saldo))}.`);
    }
  }

  // d = { itens: [{ produto_id, qtd, preco? }], desconto, pagamentos: [{ forma, valor }], cliente: ref|null, data?, hora? }
  function finalizarVenda(d, opt = {}) {
    exigirPerfil('admin', 'caixa', 'producao');
    const data = d.data || hoje();
    if (!semeando && caixaFechado(data)) erro('O caixa de hoje já foi fechado. Para lançar novas vendas, o administrador reabre o caixa em "Vendas e caixa".');
    const brutos = (d.itens || []).filter(i => i && i.qtd);
    if (!brutos.length && !opt.itens_prontos) erro('Adicione pelo menos um produto.');
    const itens = opt.itens_prontos || brutos.map(i => {
      const p = produto(i.produto_id);
      if (!p || p.ativo === false) erro('Produto não encontrado ou inativo.');
      const q = porKg(p) ? F.r3(i.qtd) : i.qtd;
      validarQtd(p, q);
      const preco = i.preco != null ? F.r2(i.preco) : p.preco;
      if (!(preco >= 0)) erro(`Preço inválido para ${p.nome}.`);
      return { produto_id: p.id, qtd: q, preco, custo: custoProduto(p) };
    });
    // estoque de revenda (somando o mesmo produto repetido no carrinho)
    if (!semeando) {
      const soma = {};
      itens.forEach(i => { if (i.produto_id) soma[i.produto_id] = (soma[i.produto_id] || 0) + i.qtd; });
      Object.entries(soma).forEach(([pid, q]) => {
        const p = produto(pid);
        if (p.tipo === 'revenda' && q > p.estoque + 1e-9) erro(`Estoque insuficiente de ${p.nome}: ${p.estoque > 0 ? 'restam ' + qtdTxt(p, p.estoque) : 'acabou'}. Dê entrada no estoque ou ajuste a quantidade.`);
      });
    }
    const bruto = totalItens(itens);
    const desconto = F.r2(d.desconto || 0);
    if (desconto < 0) erro('Desconto não pode ser negativo.');
    if (desconto > bruto) erro('O desconto é maior que o valor da venda.');
    if (!semeando && desconto > bruto * 0.15 && !opt.encomenda && !pode('admin')) erro('Desconto acima de 15% só com o administrador.');
    const total = F.r2(bruto - desconto);
    const pags = (d.pagamentos || []).filter(p => p.valor > 0).map(p => ({ forma: p.forma, valor: F.r2(p.valor) }));
    if (total > 0 && !pags.length) erro('Escolha a forma de pagamento.');
    const pago = F.r2(pags.reduce((s, p) => s + p.valor, 0));
    if (Math.abs(pago - total) > 0.009) erro(`Os pagamentos (${F.moeda(pago)}) não conferem com o total da venda (${F.moeda(total)}).`);
    let c = null;
    if (d.cliente && (d.cliente.id || d.cliente.novo)) c = gravarCliente(prepararCliente(d.cliente));
    const fiado = pags.filter(p => p.forma === 'fiado').reduce((s, p) => s + p.valor, 0);
    if (fiado > 0 && !semeando) validarFiado(c, fiado);

    const v = {
      id: semeando ? 'v' + (S.vendas.length + 1) : uid('v'), numero: ++S.seq_venda, data, hora: d.hora || horaAgora(),
      itens, total, pagamentos: pags, status: 'finalizada', usuario_id: d.usuario_id || usuario().id, tipo: opt.tipo || 'balcao'
    };
    // campos vazios não são gravados (economiza espaço no navegador)
    if (desconto) v.desconto = desconto;
    if (c) v.cliente_id = c.id;
    if (opt.encomenda) v.encomenda_id = opt.encomenda;
    S.vendas.push(v);
    itens.forEach(i => {
      const p = i.produto_id && produto(i.produto_id);
      if (!p) return;
      if (p.tipo === 'revenda') p.estoque = F.r3(p.estoque - i.qtd);
      if (p.tipo === 'na_hora' && !semeando) consumirInsumos(p, i.qtd);
    });
    if (fiado > 0) S.fiado.push({ id: semeando ? 'fi' + (S.fiado.length + 1) : uid('fi'), cliente_id: c.id, data, tipo: 'compra', valor: F.r2(fiado), venda_id: v.id });
    salvar();
    return v;
  }
  function cancelarVenda(id, motivo) {
    exigirPerfil('admin');
    const v = venda(id);
    if (!v) erro('Venda não encontrada.');
    if (v.status === 'cancelada') erro('Essa venda já foi cancelada.');
    if (!String(motivo || '').trim()) erro('Informe o motivo do cancelamento.');
    if (caixaFechado(v.data)) erro(`O caixa de ${F.data(v.data)} já foi fechado. Reabra o caixa desse dia antes de cancelar a venda.`);
    v.itens.forEach(i => {
      const p = i.produto_id && produto(i.produto_id);
      if (p && p.tipo === 'revenda') p.estoque = F.r3(p.estoque + i.qtd);
      if (p && p.tipo === 'na_hora') consumirInsumos(p, -i.qtd);
    });
    S.fiado = S.fiado.filter(m => m.venda_id !== v.id);
    v.status = 'cancelada'; v.cancel_motivo = String(motivo).trim(); v.cancelada_em = agora();
    if (v.encomenda_id) { const en = encomenda(v.encomenda_id); if (en && en.status === 'entregue' && v.tipo === 'encomenda') { en.status = 'pronta'; en.venda_entrega_id = null; } }
    salvar();
    return v;
  }
  function vendasDoDia(data) {
    if (!cache.vendasDia) {
      cache.vendasDia = {};
      S.vendas.forEach(v => { (cache.vendasDia[v.data] = cache.vendasDia[v.data] || []).push(v); });
    }
    return cache.vendasDia[data] || [];
  }

  // ---------------------------------------------------------------- clientes
  function prepararCliente(ref) {
    if (!ref) erro('Informe o cliente.');
    if (ref.id) { const c = cliente(ref.id); if (!c) erro('Cliente não encontrado.'); return { c }; }
    const nome = String(ref.novo && ref.novo.nome || '').trim().replace(/\s+/g, ' ');
    const w = digitos(ref.novo && ref.novo.whatsapp);
    if (nome.length < 2) erro('Informe o nome do cliente.');
    if (w.length < 10 || w.length > 11) erro('WhatsApp inválido: informe DDD + número.');
    const existente = S.clientes.find(x => digitos(x.whatsapp) === w);
    if (existente) return { c: existente };
    const PEQ = ['da', 'de', 'do', 'das', 'dos', 'e'];
    const bonito = nome.toLowerCase().split(' ').map((p, i) => i > 0 && PEQ.includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
    return { novo: { nome: bonito, whatsapp: w } };
  }
  function gravarCliente(prep, origem) {
    if (prep.c) return prep.c;
    const c = { id: uid('cli'), nome: prep.novo.nome, whatsapp: prep.novo.whatsapp, aceita_fiado: false, limite_fiado: 0, obs: '', criado_em: agora(), origem: origem || 'balcao' };
    S.clientes.push(c);
    return c;
  }
  function salvarCliente(d) {
    exigirPerfil('admin', 'caixa');
    const nome = String(d.nome || '').trim();
    if (nome.length < 2) erro('Informe o nome do cliente.');
    const w = digitos(d.whatsapp);
    if (w.length < 10 || w.length > 11) erro('WhatsApp inválido: informe DDD + número.');
    const dup = S.clientes.find(x => digitos(x.whatsapp) === w && x.id !== d.id);
    if (dup) erro(`Esse WhatsApp já é do cliente ${dup.nome}.`);
    const lim = d.limite_fiado == null || isNaN(d.limite_fiado) ? 0 : F.r2(d.limite_fiado);
    if (lim < 0) erro('O limite do fiado não pode ser negativo.');
    let c = d.id ? cliente(d.id) : null;
    const mudaFiado = !c ? (d.aceita_fiado || lim) : (c.aceita_fiado !== !!d.aceita_fiado || c.limite_fiado !== lim);
    if (mudaFiado && !pode('admin')) erro('Só o administrador libera fiado ou muda o limite.');
    if (c && !d.aceita_fiado && saldoFiado(c.id) > 0) erro(`${c.nome} ainda deve ${F.moeda(saldoFiado(c.id))}. Receba o saldo antes de bloquear o fiado.`);
    if (!c) { c = { id: uid('cli'), criado_em: agora(), origem: 'balcao' }; S.clientes.push(c); }
    Object.assign(c, { nome, whatsapp: w, aceita_fiado: !!d.aceita_fiado, limite_fiado: lim, obs: String(d.obs || '').trim() });
    salvar();
    return c;
  }
  function buscarClientes(q, n = 8) {
    const t = F.semAcento(q.trim()), dg = digitos(q);
    if (!t) return [];
    return S.clientes.filter(c => F.semAcento(c.nome).includes(t) || (dg.length >= 3 && digitos(c.whatsapp).includes(dg))).slice(0, n);
  }
  function historicoCliente(id) {
    return {
      vendas: S.vendas.filter(v => v.cliente_id === id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora)),
      encomendas: S.encomendas.filter(e => e.cliente_id === id).sort((a, b) => b.retirada_data.localeCompare(a.retirada_data)),
      fiado: S.fiado.filter(m => m.cliente_id === id).sort((a, b) => b.data.localeCompare(a.data))
    };
  }

  // ---------------------------------------------------------------- fiado
  // Para cada cliente com saldo: valor, desde quando deve (compra mais antiga ainda não paga, por ordem de chegada)
  function vwFiado() {
    const H = hoje();
    const por = {};
    S.fiado.slice().sort((a, b) => a.data.localeCompare(b.data)).forEach(m => { (por[m.cliente_id] = por[m.cliente_id] || []).push(m); });
    const out = [];
    Object.entries(por).forEach(([cid, movs]) => {
      let pago = movs.filter(m => m.tipo === 'pagamento').reduce((s, m) => s + m.valor, 0);
      const compras = movs.filter(m => m.tipo === 'compra');
      let desde = null;
      for (const m of compras) { if (pago >= m.valor - 0.001) { pago -= m.valor; continue; } desde = m.data; break; }
      const saldo = saldoFiado(cid);
      if (saldo <= 0.009) return;
      const ultPag = movs.filter(m => m.tipo === 'pagamento').map(m => m.data).sort().pop() || null;
      const dias = desde ? F.diasEntre(desde, H) : 0;
      out.push({ cliente: cliente(cid), saldo, desde, dias, ult_pagamento: ult_pagamentoFmt(ultPag), ult_pagamento_data: ultPag,
        situacao: dias > 30 ? 'vencido' : dias > 20 ? 'vence_30_dias' : 'aberto' });
    });
    return out.sort((a, b) => b.dias - a.dias || b.saldo - a.saldo);
  }
  function ult_pagamentoFmt(d) { return d ? F.data(d) : 'nunca pagou'; }
  function receberFiado(cid, valor, forma) {
    exigirPerfil('admin', 'caixa');
    const c = cliente(cid);
    if (!c) erro('Cliente não encontrado.');
    const saldo = saldoFiado(cid);
    valor = F.r2(valor);
    if (!(valor > 0)) erro('Informe o valor recebido.');
    if (valor > saldo + 0.009) erro(`${c.nome} deve ${F.moeda(saldo)}. O valor recebido não pode ser maior que a dívida.`);
    if (!['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].includes(forma)) erro('Escolha a forma de pagamento.');
    if (!semeando && caixaFechado(hoje())) erro('O caixa de hoje já foi fechado. O administrador precisa reabrir o caixa para receber.');
    const m = { id: semeando ? 'fi' + (S.fiado.length + 1) : uid('fi'), cliente_id: cid, data: hoje(), hora: horaAgora(), tipo: 'pagamento', valor, forma, usuario_id: usuario().id };
    S.fiado.push(m);
    salvar();
    return m;
  }

  // ---------------------------------------------------------------- produção e sobras
  function registroProducao(data, pid) {
    if (!cache.prod) {
      cache.prod = {};
      S.producoes.forEach(r => { cache.prod[r.data + '|' + r.produto_id] = r; });
    }
    return cache.prod[data + '|' + pid] || null;
  }
  function vendidoNoDia(pid, data) {
    if (!cache.vend) cache.vend = {};
    const k = data;
    if (!cache.vend[k]) {
      const m = {};
      vendasDoDia(data).forEach(v => { if (v.status !== 'finalizada') return; v.itens.forEach(i => { if (i.produto_id) m[i.produto_id] = (m[i.produto_id] || 0) + i.qtd; }); });
      cache.vend[k] = m;
    }
    return F.r3(cache.vend[k][pid] || 0);
  }
  function encomendadoNoDia(pid, data) {
    return S.encomendas.filter(e => e.retirada_data === data && e.status !== 'cancelada')
      .reduce((s, e) => s + e.itens.filter(i => i.produto_id === pid).reduce((t, i) => t + i.qtd, 0), 0);
  }
  // Sugestão: média vendida no mesmo dia da semana (últimas 4 semanas com produção) + o que já está encomendado para o dia
  function sugestaoProducao(p, data) {
    if (typeof p === 'string') p = produto(p);
    const dias = [];
    for (let k = 1; k <= 8 && dias.length < 4; k++) {
      const d = F.addDias(data, -7 * k);
      if (registroProducao(d, p.id) && horarioDia(d)) dias.push(d);
    }
    const vendas = dias.map(d => vendidoNoDia(p.id, d));
    const media = vendas.length ? vendas.reduce((s, x) => s + x, 0) / vendas.length : 0;
    const enc = encomendadoNoDia(p.id, data);
    const regs = dias.map(d => registroProducao(d, p.id)).filter(r => r && r.sobra != null);
    const prodMed = regs.length ? regs.reduce((s, r) => s + r.produzido, 0) / regs.length : 0;
    const sobraMed = regs.length ? regs.reduce((s, r) => s + r.sobra, 0) / regs.length : 0;
    const folga = porKg(p) ? 1.04 : 1.06; // um pouco acima da média para não faltar no fim do dia
    let sug = media * folga + enc;
    sug = porKg(p) ? Math.ceil(sug * 2) / 2 : Math.ceil(sug);
    return { sugestao: sug, media: F.r3(media), encomendas: enc, semanas: vendas.length, prod_media: F.r3(prodMed), sobra_media: F.r3(sobraMed),
      sobra_pct: prodMed ? sobraMed / prodMed * 100 : 0 };
  }
  function registrarProducao(data, pid, qtd) {
    exigirPerfil('admin', 'producao');
    const p = produto(pid);
    if (!p || p.tipo !== 'producao') erro('Esse produto não é produzido pela padaria.');
    if (data > hoje()) erro('Não dá para registrar produção de um dia que ainda não chegou.');
    qtd = porKg(p) ? F.r3(qtd) : Math.round(qtd);
    if (!(qtd >= 0)) erro(`Informe quanto foi produzido de ${p.nome}.`);
    if (!porKg(p) && qtd !== Math.round(qtd)) erro(`${p.nome} é contado por unidade.`);
    let r = registroProducao(data, pid);
    const vendido = vendidoNoDia(pid, data);
    if (r && r.sobra != null && qtd < r.sobra) erro(`A produção não pode ficar menor que a sobra já registrada (${qtdTxt(p, r.sobra)}).`);
    const antes = r ? r.produzido : 0;
    if (!r) { r = { id: uid('pr'), data, produto_id: pid, produzido: 0, sobra: null, destino: null, usuario_id: usuario().id }; S.producoes.push(r); }
    r.produzido = qtd;
    r.atualizado_em = agora();
    if (!semeando) consumirInsumos(p, qtd - antes);
    salvar();
    return { r, aviso: vendido > qtd ? `Atenção: já foram vendidos ${qtdTxt(p, vendido)} de ${p.nome} hoje, mais do que o produzido.` : null };
  }
  function registrarSobra(data, pid, sobra, destino) {
    exigirPerfil('admin', 'producao', 'caixa');
    const p = produto(pid);
    const r = registroProducao(data, pid);
    if (!r) erro(`Registre primeiro quanto foi produzido de ${p ? p.nome : 'produto'} neste dia.`);
    sobra = porKg(p) ? F.r3(sobra) : Math.round(sobra);
    if (!(sobra >= 0)) erro(`Informe a sobra de ${p.nome} (zero se vendeu tudo).`);
    if (sobra > r.produzido + 1e-9) erro(`A sobra de ${p.nome} (${qtdTxt(p, sobra)}) não pode ser maior que o produzido (${qtdTxt(p, r.produzido)}).`);
    if (sobra > 0 && !DESTINOS.some(d => d[0] === destino)) erro(`Diga o que foi feito com a sobra de ${p.nome}.`);
    r.sobra = sobra; r.destino = sobra > 0 ? destino : null; r.sobra_em = agora();
    salvar();
    return r;
  }
  // Perda em R$ = custo dos ingredientes do que sobrou e foi doado ou jogado fora (reaproveitado não conta como perda)
  function perdas(de, ate) {
    const out = { produzido_valor: 0, perda: 0, reaproveitado: 0, doacao: 0, descarte: 0, por_produto: {}, dias_sem_registro: 0 };
    S.producoes.forEach(r => {
      if (r.data < de || r.data > ate) return;
      const p = produto(r.produto_id); if (!p) return;
      const c = custoProduto(p);
      const pp = out.por_produto[p.id] = out.por_produto[p.id] || { p, produzido: 0, sobra: 0, perda: 0, venda_perdida: 0, dias: 0 };
      if (r.sobra == null) { if (r.data < hoje()) out.dias_sem_registro++; return; }
      pp.produzido += r.produzido; pp.sobra += r.sobra; pp.dias++;
      out.produzido_valor += r.produzido * c;
      if (r.sobra > 0) {
        out[r.destino] = (out[r.destino] || 0) + r.sobra * c;
        if (r.destino !== 'reaproveitado') { out.perda += r.sobra * c; pp.perda += r.sobra * c; pp.venda_perdida += r.sobra * p.preco; }
      }
    });
    const lista = Object.values(out.por_produto).map(x => Object.assign(x, { pct: x.produzido ? x.sobra / x.produzido * 100 : 0 }));
    out.lista = lista.sort((a, b) => b.perda - a.perda);
    const prodTot = lista.reduce((s, x) => s + x.produzido * custoProduto(x.p), 0);
    out.pct = prodTot ? out.perda / prodTot * 100 : 0;
    return out;
  }
  // Sobra média de um produto por dia da semana (para achar o dia em que mais sobra)
  function sobraPorDiaSemana(pid, dias = 42) {
    const H = hoje(), de = F.addDias(H, -dias);
    const acc = {};
    S.producoes.forEach(r => {
      if (r.produto_id !== pid || r.data < de || r.data >= H || r.sobra == null) return;
      const d = F.parseData(r.data).getDay();
      const a = acc[d] = acc[d] || { prod: 0, sobra: 0, n: 0 };
      a.prod += r.produzido; a.sobra += r.sobra; a.n++;
    });
    return Object.entries(acc).map(([d, a]) => ({ dow: +d, pct: a.prod ? a.sobra / a.prod * 100 : 0, sobra_media: a.sobra / a.n, prod_media: a.prod / a.n, n: a.n }));
  }

  // ---------------------------------------------------------------- estoque
  function situacaoEstoque(x) { return x.estoque <= 0 ? 'zerado' : x.estoque <= x.estoque_minimo ? 'baixo' : 'ok'; }
  function insumosBaixos() { return insumosAtivos().filter(i => situacaoEstoque(i) !== 'ok'); }
  function revendaBaixa() { return produtosAtivos().filter(p => p.tipo === 'revenda' && situacaoEstoque(p) !== 'ok'); }
  // Consumo médio diário de cada insumo nos últimos 14 dias (pela produção registrada e pelo que é feito na hora)
  function consumoMedio(iid) {
    if (!cache.consumo) {
      const H = hoje(), de = F.addDias(H, -14), m = {};
      S.producoes.forEach(r => {
        if (r.data < de || r.data >= H) return;
        const p = produto(r.produto_id);
        (p && p.ficha || []).forEach(f => { m[f.insumo_id] = (m[f.insumo_id] || 0) + f.qtd * r.produzido; });
      });
      S.vendas.forEach(v => {
        if (v.data < de || v.data >= H || v.status !== 'finalizada') return;
        v.itens.forEach(i => { const p = i.produto_id && produto(i.produto_id); if (p && p.tipo === 'na_hora') p.ficha.forEach(f => { m[f.insumo_id] = (m[f.insumo_id] || 0) + f.qtd * i.qtd; }); });
      });
      Object.keys(m).forEach(k => { m[k] = m[k] / 14; });
      cache.consumo = m;
    }
    return cache.consumo[iid] || 0;
  }
  function entradaInsumo(id, qtd, custoUnit, lancar) {
    exigirPerfil('admin', 'producao');
    const i = insumo(id);
    if (!i) erro('Insumo não encontrado.');
    if (!(qtd > 0)) erro('Informe a quantidade que chegou.');
    if (custoUnit != null && !isNaN(custoUnit)) {
      if (custoUnit <= 0) erro('O custo precisa ser maior que zero.');
      // custo médio ponderado
      const base = Math.max(0, i.estoque);
      i.custo = F.r2((base * i.custo + qtd * custoUnit) / (base + qtd));
    }
    i.estoque = F.r3(i.estoque + qtd);
    if (lancar && custoUnit > 0) {
      if (!pode('admin')) erro('Só o administrador lança a compra no financeiro.');
      S.despesas.push({ id: uid('desp'), data: hoje(), descricao: 'Compra: ' + i.nome, categoria: 'Insumos', valor: F.r2(qtd * custoUnit) });
    }
    salvar();
    return i;
  }
  function ajustarEstoque(tipo, id, novo, motivo) {
    exigirPerfil('admin', 'producao');
    const x = tipo === 'insumo' ? insumo(id) : produto(id);
    if (!x) erro('Item não encontrado.');
    if (!(novo >= 0)) erro('Informe a quantidade contada.');
    if (!String(motivo || '').trim()) erro('Informe o motivo do ajuste (ex.: contagem, quebra, vencido).');
    S.ajustes.push({ id: uid('aj'), data: hoje(), tipo, item_id: id, de: x.estoque, para: F.r3(novo), motivo: String(motivo).trim(), usuario_id: usuario().id });
    x.estoque = F.r3(novo);
    salvar();
    return x;
  }
  function entradaProduto(id, qtd, custoUnit) {
    exigirPerfil('admin', 'producao', 'caixa');
    const p = produto(id);
    if (!p || p.tipo !== 'revenda') erro('Só produtos de revenda têm entrada de estoque.');
    if (!(qtd > 0)) erro('Informe a quantidade que chegou.');
    if (custoUnit != null && !isNaN(custoUnit) && custoUnit > 0) {
      if (custoUnit >= p.preco) erro(`O custo (${F.moeda(custoUnit)}) ficou igual ou maior que o preço de venda (${F.moeda(p.preco)}). Ajuste o preço antes.`);
      const base = Math.max(0, p.estoque);
      p.custo = F.r2((base * p.custo + qtd * custoUnit) / (base + qtd));
    }
    p.estoque = F.r3(p.estoque + qtd);
    salvar();
    return p;
  }

  // ---------------------------------------------------------------- encomendas
  function totalEncomenda(e) { return totalItens(e.itens); }
  function restanteEncomenda(e) { return F.r2(totalEncomenda(e) - (e.sinal || 0)); }
  function criarEncomenda(d, { publico = false } = {}) {
    if (!publico) exigirPerfil('admin', 'caixa', 'producao');
    const itens = (d.itens || []).filter(i => i && i.qtd > 0).map(i => {
      if (i.produto_id) {
        const p = produto(i.produto_id);
        if (!p || p.ativo === false) erro('Produto não encontrado.');
        if (p.encomenda === false && !i.preco) erro(`${p.nome} não é feito sob encomenda.`);
        const q = porKg(p) ? F.r3(i.qtd) : Math.round(i.qtd);
        validarQtd(p, q);
        return { produto_id: p.id, descricao: p.nome, qtd: q, preco: i.preco != null ? F.r2(i.preco) : p.preco };
      }
      const desc = String(i.descricao || '').trim();
      if (desc.length < 3) erro('Descreva o item personalizado (ex.: bolo de aniversário 2 kg, recheio de brigadeiro).');
      if (!(i.preco > 0)) erro(`Informe o preço de "${desc}".`);
      return { produto_id: null, descricao: desc, qtd: Math.max(1, Math.round(i.qtd)), preco: F.r2(i.preco) };
    });
    if (!itens.length) erro('Adicione pelo menos um item na encomenda.');
    if (!d.retirada_data) erro('Escolha o dia da retirada.');
    if (!d.retirada_hora) erro('Escolha o horário da retirada.');
    const H = hoje();
    if (!semeando && d.retirada_data < H) erro('O dia da retirada já passou.');
    const h = horarioDia(d.retirada_data);
    if (!h) erro(`A padaria não abre ${F.diaSemana(d.retirada_data).toLowerCase()} (${F.data(d.retirada_data)}).`);
    const hr = F.min(d.retirada_hora);
    if (hr < h.abre || hr > h.fecha - 15) erro(`Retirada fora do horário (${F.hm(h.abre)} às ${F.hm(h.fecha)}).`);
    const antec = S.loja.antecedencia_encomenda_h || 0;
    if (publico || !pode('admin')) {
      const minutos = F.diasEntre(H, d.retirada_data) * 1440 + hr - agoraMin();
      if (minutos < antec * 60) erro(`Encomendas precisam de pelo menos ${antec} horas de antecedência. Para hoje, fale com a padaria pelo WhatsApp.`);
    }
    const total = totalItens(itens);
    const sinal = F.r2(d.sinal || 0);
    if (sinal < 0) erro('O sinal não pode ser negativo.');
    if (sinal > total) erro('O sinal é maior que o total da encomenda.');
    if (sinal > 0 && !['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].includes(d.sinal_forma)) erro('Escolha a forma de pagamento do sinal.');
    if (!publico && total >= S.loja.sinal_acima && sinal < total * 0.3 - 0.009 && !pode('admin')) erro(`Encomendas a partir de ${F.moeda(S.loja.sinal_acima)} pedem sinal de pelo menos 30% (${F.moeda(total * 0.3)}).`);
    const prep = prepararCliente(d.cliente);
    const c = gravarCliente(prep, publico ? 'link' : 'balcao');
    const en = {
      id: semeando ? 'en' + (S.encomendas.length + 1) : uid('en'), numero: ++S.seq_encomenda, cliente_id: c.id, itens,
      retirada_data: d.retirada_data, retirada_hora: F.hm(hr), obs: String(d.obs || '').trim(), sinal, sinal_forma: sinal > 0 ? d.sinal_forma : null,
      status: 'pendente', origem: d.origem || (publico ? 'link' : 'balcao'), criado_em: d.criado_em || agora(), venda_sinal_id: null, venda_entrega_id: null
    };
    S.encomendas.push(en);
    // o sinal entra no caixa no dia em que é pago
    if (sinal > 0) {
      const v = finalizarVenda({ data: d.criado_em ? d.criado_em.slice(0, 10) : H, hora: d.hora, pagamentos: [{ forma: d.sinal_forma, valor: sinal }], cliente: { id: c.id } },
        { tipo: 'sinal', encomenda: en.id, itens_prontos: [{ produto_id: null, nome: `Sinal da encomenda nº ${en.numero}`, qtd: 1, preco: sinal, custo: 0 }] });
      en.venda_sinal_id = v.id;
    }
    salvar();
    return en;
  }
  function mudarStatusEncomenda(id, status, motivo) {
    exigirPerfil('admin', 'caixa', 'producao');
    const en = encomenda(id);
    if (!en) erro('Encomenda não encontrada.');
    if (en.status === 'entregue') erro('Encomenda já entregue. Para desfazer, cancele a venda da entrega em "Vendas e caixa".');
    if (en.status === 'cancelada' && status !== 'pendente') erro('Encomenda cancelada.');
    if (status === 'cancelada') {
      if (!String(motivo || '').trim()) erro('Informe o motivo do cancelamento.');
      en.cancel_motivo = String(motivo).trim();
    }
    if (!['pendente', 'em_producao', 'pronta', 'cancelada'].includes(status)) erro('Situação inválida.');
    en.status = status;
    salvar();
    return en;
  }
  function entregarEncomenda(id, pagamentos, cliente_fiado) {
    exigirPerfil('admin', 'caixa');
    const en = encomenda(id);
    if (!en) erro('Encomenda não encontrada.');
    if (en.status === 'entregue') erro('Essa encomenda já foi entregue.');
    if (en.status === 'cancelada') erro('Essa encomenda foi cancelada.');
    if (en.retirada_data > hoje()) erro(`A retirada está marcada para ${F.data(en.retirada_data)}. Entregue no dia ou altere a data.`);
    const itens = en.itens.map(i => {
      const p = i.produto_id && produto(i.produto_id);
      return p ? { produto_id: p.id, qtd: i.qtd, preco: i.preco, custo: custoProduto(p) } : { produto_id: null, nome: i.descricao, qtd: i.qtd, preco: i.preco, custo: F.r2(i.preco * 0.42) };
    });
    const v = finalizarVenda({ desconto: en.sinal || 0, pagamentos, cliente: { id: en.cliente_id }, data: hoje() }, { tipo: 'encomenda', encomenda: en.id, itens_prontos: itens });
    en.status = 'entregue'; en.entregue_em = agora(); en.venda_entrega_id = v.id;
    salvar();
    return v;
  }
  function encomendasDoDia(data) { return S.encomendas.filter(e => e.retirada_data === data && e.status !== 'cancelada').sort((a, b) => a.retirada_hora.localeCompare(b.retirada_hora)); }
  function encomendaAtrasada(e) { const H = hoje(); return ['pendente', 'em_producao', 'pronta'].includes(e.status) && (e.retirada_data < H || (e.retirada_data === H && F.min(e.retirada_hora) + 60 < agoraMin())); }
  function horariosRetirada(data) {
    const h = horarioDia(data); if (!h) return [];
    const out = [];
    const minimo = data === hoje() ? agoraMin() + (S.loja.antecedencia_encomenda_h || 0) * 60 : -1;
    for (let t = Math.max(h.abre, 7 * 60); t <= h.fecha - 30; t += 30) if (t >= minimo) out.push(F.hm(t));
    return out;
  }

  // ---------------------------------------------------------------- caixa do dia
  function resumoCaixa(data) {
    const vs = vendasDoDia(data).filter(v => v.status === 'finalizada');
    const formas = { dinheiro: 0, pix: 0, cartao_debito: 0, cartao_credito: 0, fiado: 0 };
    vs.forEach(v => v.pagamentos.forEach(p => { formas[p.forma] = F.r2((formas[p.forma] || 0) + p.valor); }));
    const receb = S.fiado.filter(m => m.tipo === 'pagamento' && m.data === data);
    const fiadoRecebido = { dinheiro: 0, pix: 0, cartao_debito: 0, cartao_credito: 0 };
    receb.forEach(m => { fiadoRecebido[m.forma] = F.r2((fiadoRecebido[m.forma] || 0) + m.valor); });
    const fundo = S.loja.fundo_troco || 0;
    const esperado = F.r2(fundo + formas.dinheiro + fiadoRecebido.dinheiro);
    const fech = S.fechamentos.filter(f => f.data === data).sort((a, b) => (b.fechado_em || '').localeCompare(a.fechado_em || ''))[0] || null;
    return {
      data, vendas: vs.filter(v => v.tipo !== 'sinal').length, total: F.r2(vs.reduce((s, v) => s + v.total, 0)), formas, fiado_recebido: fiadoRecebido,
      fiado_recebido_total: F.r2(receb.reduce((s, m) => s + m.valor, 0)), fundo, esperado_dinheiro: esperado,
      entrou: F.r2(vs.reduce((s, v) => s + v.total, 0) - formas.fiado + receb.reduce((s, m) => s + m.valor, 0)),
      fechamento: fech && !fech.reaberto_em ? fech : null, canceladas: vendasDoDia(data).filter(v => v.status === 'cancelada').length
    };
  }
  function fecharCaixa(data, contado, obs) {
    exigirPerfil('admin', 'caixa');
    if (caixaFechado(data)) erro('Esse caixa já está fechado.');
    if (data > hoje()) erro('Não dá para fechar o caixa de um dia que não chegou.');
    if (!(contado >= 0)) erro('Informe quanto tem em dinheiro na gaveta (contando o fundo de troco).');
    const r = resumoCaixa(data);
    const dif = F.r2(contado - r.esperado_dinheiro);
    if (Math.abs(dif) >= 20 && !String(obs || '').trim()) erro(`Diferença de ${F.moeda(dif)} no dinheiro. Explique na observação antes de fechar.`);
    const f = { id: uid('fc'), data, contado: F.r2(contado), esperado: r.esperado_dinheiro, diferenca: dif, total: r.total, obs: String(obs || '').trim(), usuario_id: usuario().id, fechado_em: agora(), reaberto_em: null };
    S.fechamentos.push(f);
    salvar();
    return f;
  }
  function reabrirCaixa(data) {
    exigirPerfil('admin');
    const f = S.fechamentos.find(x => x.data === data && !x.reaberto_em);
    if (!f) erro('Esse caixa não está fechado.');
    f.reaberto_em = agora();
    salvar();
    return f;
  }

  // ---------------------------------------------------------------- cadastros
  function salvarProduto(d) {
    exigirPerfil('admin');
    const nome = String(d.nome || '').trim();
    if (nome.length < 2) erro('Informe o nome do produto.');
    if (!(d.preco > 0)) erro('Informe o preço de venda.');
    if (!['UN', 'KG'].includes(d.unidade)) erro('Escolha se vende por unidade ou por quilo.');
    if (!['producao', 'na_hora', 'revenda'].includes(d.tipo)) erro('Escolha o tipo do produto.');
    if (S.produtos.some(p => p.id !== d.id && F.semAcento(p.nome) === F.semAcento(nome))) erro(`Já existe um produto chamado "${nome}".`);
    if (d.tipo === 'revenda' && !(d.custo > 0)) erro('Informe o custo de compra do produto de revenda.');
    if (d.tipo === 'revenda' && d.custo >= d.preco) erro('O custo de compra está igual ou maior que o preço de venda.');
    let p = d.id ? produto(d.id) : null;
    if (!p) { p = { id: uid('p'), ficha: [], estoque: 0, estoque_minimo: 0, ativo: true }; S.produtos.push(p); }
    Object.assign(p, {
      nome, categoria: d.categoria, unidade: d.unidade, preco: F.r2(d.preco), tipo: d.tipo, encomenda: !!d.encomenda,
      custo: d.tipo === 'revenda' ? F.r2(d.custo) : 0, estoque_minimo: d.tipo === 'revenda' ? (d.estoque_minimo || 0) : 0, ativo: d.ativo !== false,
      unidade_txt: d.unidade === 'UN' ? (String(d.unidade_txt || '').trim() || null) : null
    });
    if (d.tipo === 'revenda') p.ficha = [];
    salvar();
    return p;
  }
  function salvarFicha(pid, ficha) {
    exigirPerfil('admin');
    const p = produto(pid);
    if (!p || p.tipo === 'revenda') erro('Produto de revenda não tem ficha técnica.');
    const lista = (ficha || []).filter(f => f.insumo_id && f.qtd > 0);
    const ids = lista.map(f => f.insumo_id);
    if (new Set(ids).size !== ids.length) erro('O mesmo ingrediente aparece duas vezes na ficha.');
    if (!lista.length) erro('A ficha técnica precisa de pelo menos um ingrediente.');
    p.ficha = lista.map(f => ({ insumo_id: f.insumo_id, qtd: F.r3(f.qtd) }));
    salvar();
    return p;
  }
  function salvarInsumo(d) {
    exigirPerfil('admin');
    const nome = String(d.nome || '').trim();
    if (nome.length < 2) erro('Informe o nome do insumo.');
    if (!(d.custo > 0)) erro('Informe o custo por unidade.');
    let i = d.id ? insumo(d.id) : null;
    if (!i) { i = { id: uid('ins'), estoque: 0, ativo: true }; S.insumos.push(i); }
    Object.assign(i, { nome, unidade: d.unidade, custo: F.r2(d.custo), estoque_minimo: d.estoque_minimo || 0, fornecedor: String(d.fornecedor || '').trim() });
    salvar();
    return i;
  }
  function lancarDespesa(d) {
    exigirPerfil('admin');
    if (!String(d.descricao || '').trim()) erro('Descreva a despesa.');
    if (!(d.valor > 0)) erro('Informe o valor.');
    if (!d.data) erro('Informe a data.');
    const x = { id: uid('desp'), data: d.data, descricao: String(d.descricao).trim(), categoria: d.categoria || 'Outros', valor: F.r2(d.valor) };
    S.despesas.push(x);
    salvar();
    return x;
  }
  function excluirDespesa(id) { exigirPerfil('admin'); S.despesas = S.despesas.filter(x => x.id !== id); salvar(); }
  function salvarLoja(d) { exigirPerfil('admin'); Object.assign(S.loja, d); salvar(); }
  function salvarHorarios(h) { exigirPerfil('admin'); S.loja.horarios = h; salvar(); }
  function salvarUsuario(d) {
    exigirPerfil('admin');
    const u = byId('usuarios', d.id);
    if (!u) erro('Usuário não encontrado.');
    if (u.perfil === 'admin' && d.perfil !== 'admin' && S.usuarios.filter(x => x.perfil === 'admin').length === 1) erro('Precisa ficar pelo menos um administrador.');
    u.perfil = d.perfil;
    salvar();
  }

  // ---------------------------------------------------------------- views
  function faturamento(de, ate) {
    const r = { total: 0, vendas: 0, cmv: 0, desconto: 0, itens: 0, formas: {}, fiado: 0, por_cat: {} };
    S.vendas.forEach(v => {
      if (v.status !== 'finalizada' || v.data < de || v.data > ate) return;
      r.total += v.total;
      if (v.tipo !== 'sinal') r.vendas++;
      v.pagamentos.forEach(p => { r.formas[p.forma] = (r.formas[p.forma] || 0) + p.valor; });
      v.itens.forEach(i => {
        r.cmv += (i.custo || 0) * i.qtd;
        const p = i.produto_id && produto(i.produto_id);
        const cat = p ? p.categoria : (v.tipo === 'sinal' ? 'sinal' : 'doces');
        if (v.tipo !== 'sinal') r.por_cat[cat] = (r.por_cat[cat] || 0) + i.preco * i.qtd;
      });
    });
    r.total = F.r2(r.total); r.cmv = F.r2(r.cmv);
    r.ticket = r.vendas ? r.total / r.vendas : 0;
    r.margem = r.total ? (r.total - r.cmv) / r.total * 100 : 0;
    return r;
  }
  function vendasPorDia(n) {
    const H = hoje(), out = [];
    for (let k = n - 1; k >= 0; k--) {
      const d = F.addDias(H, -k);
      const vs = vendasDoDia(d).filter(v => v.status === 'finalizada');
      out.push({ dia: d, faturamento: F.r2(vs.reduce((s, v) => s + v.total, 0)), vendas: vs.filter(v => v.tipo !== 'sinal').length, aberto: !!horarioDia(d) });
    }
    return out;
  }
  function maisVendidos(de, ate) {
    const m = {};
    S.vendas.forEach(v => {
      if (v.status !== 'finalizada' || v.data < de || v.data > ate) return;
      v.itens.forEach(i => {
        if (!i.produto_id) return;
        const x = m[i.produto_id] = m[i.produto_id] || { p: produto(i.produto_id), qtd: 0, valor: 0, lucro: 0 };
        x.qtd += i.qtd; x.valor += i.preco * i.qtd; x.lucro += (i.preco - (i.custo || 0)) * i.qtd;
      });
    });
    return Object.values(m).filter(x => x.p).sort((a, b) => b.valor - a.valor);
  }
  // Vendas por hora x dia da semana (últimas 4 semanas): onde está o movimento
  function heatmap(dias = 28) {
    const H = hoje(), de = F.addDias(H, -dias);
    let hmin = 24, hmax = 0;
    Object.values(S.loja.horarios).forEach(h => { if (h) { hmin = Math.min(hmin, Math.floor(F.min(h.abre) / 60)); hmax = Math.max(hmax, Math.ceil(F.min(h.fecha) / 60)); } });
    const horas = []; for (let h = hmin; h < hmax; h++) horas.push(h);
    const acc = {}, ndias = {};
    for (let k = 1; k <= dias; k++) { const d = F.addDias(H, -k); const w = F.parseData(d).getDay(); if (horarioDia(d)) ndias[w] = (ndias[w] || 0) + 1; }
    S.vendas.forEach(v => {
      if (v.status !== 'finalizada' || v.data < de || v.data >= H || v.tipo === 'sinal') return;
      const w = F.parseData(v.data).getDay(), h = +v.hora.slice(0, 2);
      const k = w + '|' + h; acc[k] = (acc[k] || 0) + v.total;
    });
    let max = 1;
    Object.entries(acc).forEach(([k, v]) => { const w = +k.split('|')[0]; max = Math.max(max, v / (ndias[w] || 1)); });
    const ordem = [1, 2, 3, 4, 5, 6, 0];
    const linhas = ordem.map(w => {
      const hd = S.loja.horarios[w];
      return { dow: w, label: F.DIAS_LONGOS[w].slice(0, 3), cells: horas.map(h => {
        if (!hd || h * 60 < Math.floor(F.min(hd.abre) / 60) * 60 || h * 60 >= F.min(hd.fecha)) return null;
        const media = (acc[w + '|' + h] || 0) / (ndias[w] || 1);
        return { h, media, pct: media / max * 100 };
      }) };
    });
    return { horas, linhas, max };
  }
  // Há vendas registradas desde essa data? (evita comparar com um período sem dados)
  function temHistorico(desde) { return S.vendas.some(v => v.data <= desde && v.tipo === 'balcao'); }
  // ---------- painel do mês: resumo de um dia (detalhado pelas vendas ou pelo histórico resumido)
  function resumoDia(d) {
    if (!cache.rdia) cache.rdia = {};
    if (cache.rdia[d] !== undefined) return cache.rdia[d];
    let r = null;
    if (S.detalhe_desde && d >= S.detalhe_desde) {
      const f = faturamento(d, d);
      if (f.total > 0 || horarioDia(d)) {
        const pe = perdas(d, d);
        r = { data: d, fat: f.total, vendas: f.vendas, cmv: f.cmv, perda: pe.perda, formas: f.formas, cat: f.por_cat };
      }
    } else {
      if (!cache.hist) { cache.hist = {}; (S.historico || []).forEach(h => { cache.hist[h.data] = h; }); }
      r = cache.hist[d] || null;
    }
    cache.rdia[d] = r;
    return r;
  }
  function resumoPeriodo(de, ate) {
    const out = { fat: 0, vendas: 0, cmv: 0, perda: 0, formas: {}, cat: {}, dias: 0, diario: [] };
    for (let d = de; d <= ate; d = F.addDias(d, 1)) {
      const r = resumoDia(d);
      out.diario.push({ data: d, fat: r ? r.fat : null });
      if (!r) continue;
      out.dias++; out.fat += r.fat; out.vendas += r.vendas; out.cmv += r.cmv; out.perda += r.perda;
      Object.entries(r.formas || {}).forEach(([k, v]) => { out.formas[k] = (out.formas[k] || 0) + v; });
      Object.entries(r.cat || {}).forEach(([k, v]) => { out.cat[k] = (out.cat[k] || 0) + v; });
    }
    out.ticket = out.vendas ? out.fat / out.vendas : 0;
    out.margem = out.fat ? (out.fat - out.cmv) / out.fat * 100 : 0;
    out.media_dia = out.dias ? out.fat / out.dias : 0;
    return out;
  }
  // Mais vendidos no período: detalhado pelas vendas; meses antigos pelo mix de produtos
  function produtosPeriodo(de, ate) {
    const m = {};
    const ini = S.detalhe_desde || de;
    if (ate >= ini) maisVendidos(de > ini ? de : ini, ate).forEach(x => { m[x.p.id] = { p: x.p, valor: x.valor, lucro: x.lucro }; });
    if (de < ini) {
      const fimHist = F.addDias(ini, -1) < ate ? F.addDias(ini, -1) : ate;
      const tot = resumoPeriodo(de, fimHist).fat;
      Object.entries(S.mix_prod || {}).forEach(([pid, x]) => {
        const p = produto(pid); if (!p) return;
        const v = tot * x.share * (0.92 + ((pid.charCodeAt(1) * 7 + de.charCodeAt(6)) % 17) / 100);
        const o = m[pid] = m[pid] || { p, valor: 0, lucro: 0 };
        o.valor += v; o.lucro += v * x.lucro;
      });
    }
    return Object.values(m).sort((a, b) => b.valor - a.valor);
  }
  function diasAbertos(de, ate) { let n = 0; for (let d = de; d <= ate; d = F.addDias(d, 1)) if (horarioDia(d)) n++; return n; }
  // Meta do mês: quanto falta, por dia, e projeção no ritmo atual
  function metaMes() {
    const H = hoje(), ini = H.slice(0, 8) + '01', fim = F.addDias(F.addMeses(ini, 1), -1);
    const meta = S.loja.meta_mensal || 0;
    const feito = resumoPeriodo(ini, H).fat;
    const passados = diasAbertos(ini, F.addDias(H, -1)), restantes = diasAbertos(H, fim), total = diasAbertos(ini, fim);
    const mediaDia = passados ? resumoPeriodo(ini, F.addDias(H, -1)).fat / passados : 0;
    const falta = Math.max(0, meta - feito);
    const porDia = restantes ? (falta + resumoDia(H).fat * (restantes ? 1 : 0)) / restantes : 0;
    const projecao = feito - (resumoDia(H) ? resumoDia(H).fat : 0) + mediaDia * restantes;
    return { meta, feito, falta, pct: meta ? feito / meta * 100 : 0, decorrido: total ? passados / total * 100 : 0, restantes, total, mediaDia, porDia, projecao,
      no_ritmo: projecao >= meta };
  }
  function definirMeta(v) {
    exigirPerfil('admin');
    v = F.r2(v);
    if (!(v > 0)) erro('Informe a meta do mês em reais.');
    S.loja.meta_mensal = v;
    salvar();
    return v;
  }
  // Ritmo do dia: quanto do faturamento costuma ter saído até cada hora (média do mesmo dia da semana)
  function ritmoHoras(data) {
    const w = F.parseData(data).getDay(), acc = {}, dias = [];
    for (let k = 1; k <= 4; k++) { const d = F.addDias(data, -7 * k); if (S.detalhe_desde && d >= S.detalhe_desde && horarioDia(d)) dias.push(d); }
    dias.forEach(d => vendasDoDia(d).forEach(v => { if (v.status !== 'finalizada' || v.tipo === 'sinal') return; const h = +v.hora.slice(0, 2); acc[h] = (acc[h] || 0) + v.total; }));
    const media = {}; Object.keys(acc).forEach(h => { media[h] = acc[h] / (dias.length || 1); });
    const tot = Object.values(media).reduce((t, v) => t + v, 0);
    return { media, total: tot, dow: w, n: dias.length };
  }
  function vendasPorHoraHoje(data) {
    const m = {};
    vendasDoDia(data).forEach(v => { if (v.status !== 'finalizada' || v.tipo === 'sinal') return; const h = +v.hora.slice(0, 2); m[h] = (m[h] || 0) + v.total; });
    return m;
  }

  function resumoPainel() {
    const H = hoje(), mes1 = H.slice(0, 8) + '01';
    const d7 = F.addDias(H, -7), agM = horaAgora();
    const semanaPassada = vendasDoDia(d7).filter(v => v.status === 'finalizada' && v.hora <= agM).reduce((s, v) => s + v.total, 0);
    const mesAnt1 = F.addMeses(mes1, -1), mesAntAte = F.addMeses(H, -1);
    const fiado = vwFiado();
    return {
      hoje: faturamento(H, H), semana_passada: semanaPassada, mes: faturamento(mes1, H), mes_anterior_ate_hoje: faturamento(mesAnt1, mesAntAte),
      tem_mes_anterior: temHistorico(mesAnt1),
      perdas_mes: perdas(mes1, H), perdas30: perdas(F.addDias(H, -30), F.addDias(H, -1)),
      fiado_total: F.r2(fiado.reduce((s, x) => s + x.saldo, 0)), fiado_clientes: fiado.length, fiado_vencido: fiado.filter(x => x.situacao === 'vencido'),
      encomendas_hoje: encomendasDoDia(H), encomendas_amanha: encomendasDoDia(F.addDias(H, 1)),
      insumos_baixos: insumosBaixos(), revenda_baixa: revendaBaixa()
    };
  }

  function naDia(dow) { return (dow === 0 || dow === 6 ? 'no ' : 'na ') + F.DIAS_LONGOS[dow].toLowerCase(); }
  // Cartões de "decisão recomendada", ordenados pelo impacto em R$ por mês
  function recomendacoes() {
    const H = hoje(), out = [];
    const ontem = F.addDias(H, -1);
    // 1. produto + dia da semana em que mais sobra
    let pior = null;
    produzidos().forEach(p => {
      sobraPorDiaSemana(p.id).forEach(x => {
        if (x.n < 3 || x.pct < 15 || (!porKg(p) && x.prod_media < 6)) return;
        const perdaMes = x.sobra_media * custoProduto(p) * 4.3;
        const vendaMes = x.sobra_media * p.preco * 4.3;
        if (!pior || perdaMes > pior.perdaMes) pior = Object.assign({ p, perdaMes, vendaMes }, x);
      });
    });
    if (pior) {
      const corte = porKg(pior.p) ? Math.floor(pior.sobra_media * 0.7 * 2) / 2 : Math.floor(pior.sobra_media * 0.7);
      out.push({ id: 'sobra', tone: 'tone-red', icon: 'trash', titulo: `${pior.p.nome}: sobra ${F.num(pior.pct, 0)}% ${naDia(pior.dow)}`,
        texto: `Nas últimas semanas, sobram em média ${qtdTxt(pior.p, F.r3(pior.sobra_media))} de ${qtdTxt(pior.p, F.r3(pior.prod_media))} produzidos nesse dia. Produza ${qtdTxt(pior.p, corte)} a menos ${naDia(pior.dow)}; a sugestão da produção já leva isso em conta.`,
        valor: pior.perdaMes, impacto: `− ${F.moeda(pior.perdaMes)}/mês em ingredientes que não viram venda`, acao: { label: 'Ver produção', go: 'producao?aba=perdas' } });
    }
    // 2. fiado vencido
    const fiado = vwFiado();
    const venc = fiado.filter(x => x.situacao === 'vencido');
    if (venc.length) {
      const v = venc.reduce((s, x) => s + x.saldo, 0);
      out.push({ id: 'fiado', tone: 'tone-warn', icon: 'book', titulo: `${F.moeda(v)} de fiado há mais de 30 dias`,
        texto: `${venc.length} cliente(s) com compra antiga sem pagar. Mande a cobrança gentil pelo WhatsApp e combine uma data; quem passar de 45 dias fica sem fiado até acertar.`,
        valor: v, impacto: `${F.moeda(v)} a receber`, acao: { label: 'Cobrar fiado', go: 'clientes?f=vencido' } });
    }
    // 3. margem baixa
    const mv = maisVendidos(F.addDias(H, -30), ontem);
    const baixa = mv.filter(x => x.p.tipo !== 'revenda' && margem(x.p) < 45).sort((a, b) => b.valor - a.valor)[0];
    if (baixa) {
      const m = margem(baixa.p), novo = Math.ceil(custoProduto(baixa.p) / 0.55 * 2) / 2;
      const ganho = (novo - baixa.p.preco) * baixa.qtd;
      out.push({ id: 'margem', tone: 'tone-violet', icon: 'percent', titulo: `${baixa.p.nome}: margem de só ${F.num(m, 0)}%`,
        texto: `Os ingredientes custam ${F.moeda(custoProduto(baixa.p))} e o preço é ${F.moeda(baixa.p.preco)}. Vendeu ${F.num(baixa.qtd, 0)} em 30 dias. Passando para ${F.moeda(novo)} a margem chega a 45%; ou revise a receita na ficha técnica.`,
        valor: ganho, impacto: `+ ${F.moeda(ganho)}/mês no mesmo volume`, acao: { label: 'Ver custos', go: 'produtos?id=' + baixa.p.id } });
    }
    // 4. fornada da tarde
    const hm = heatmap(28);
    let manha = 0, tarde = 0;
    hm.linhas.forEach(l => l.cells.forEach(c => { if (!c) return; if (c.h < 10) manha += c.media; if (c.h >= 16 && c.h < 19) tarde += c.media; }));
    const pf = produto('p1');
    if (pf && tarde > 0) {
      const sobraPf = sobraPorDiaSemana('p1');
      const pctPf = sobraPf.length ? sobraPf.reduce((s, x) => s + x.pct, 0) / sobraPf.length : 0;
      if (pctPf > 6) {
        const kg = sugestaoProducao(pf, H).sobra_media;
        const ganho = kg * 0.5 * custoProduto(pf) * 26;
        out.push({ id: 'fornada', tone: 'tone-blue', icon: 'clock', titulo: 'Divida a fornada do pão francês',
          texto: `A tarde (16h–19h) rende ${F.num(tarde / (manha + tarde) * 100, 0)}% do movimento das duas pontas do dia. Em vez de assar tudo cedo, guarde massa para uma fornada às 16h: pão quente no fim da tarde e menos sobra à noite.`,
          valor: ganho, impacto: `menos sobra + pão quente na hora do pico`, acao: { label: 'Ver mapa de vendas', go: 'painel?foco=heat' } });
      }
    }
    // 5. insumos acabando
    const baixos = insumosBaixos();
    if (baixos.length) {
      const dias = baixos.map(i => ({ i, d: consumoMedio(i.id) ? i.estoque / consumoMedio(i.id) : 99 })).sort((a, b) => a.d - b.d);
      const x = dias[0];
      out.push({ id: 'insumos', tone: 'tone-red', icon: 'package', titulo: `${baixos.length} insumo(s) abaixo do mínimo`,
        texto: `${baixos.slice(0, 3).map(i => i.nome).join(', ')}${baixos.length > 3 ? '...' : ''}. ${x.d < 99 ? `${x.i.nome} dá para cerca de ${F.num(Math.max(0, x.d), 1)} dia(s) no ritmo atual.` : ''} Faça o pedido ao fornecedor antes que falte na produção.`,
        valor: 400, impacto: 'evita parar a produção', acao: { label: 'Ver estoque', go: 'estoque' } });
    }
    // 6. encomendas de amanhã
    const am = encomendasDoDia(F.addDias(H, 1)).filter(e => e.status === 'pendente');
    if (am.length) {
      out.push({ id: 'encomendas', tone: 'tone-green', icon: 'calendar', titulo: `${am.length} encomenda(s) para amanhã`,
        texto: `Confira se os ingredientes estão separados e se a produção da madrugada já conta com elas (${am.map(e => '#' + e.numero).join(', ')}). Total: ${F.moeda(am.reduce((s, e) => s + totalEncomenda(e), 0))}.`,
        valor: am.reduce((s, e) => s + totalEncomenda(e), 0), impacto: `${F.moeda(am.reduce((s, e) => s + restanteEncomenda(e), 0))} a receber na retirada`, acao: { label: 'Ver encomendas', go: 'encomendas' } });
    }
    // 7. sobras sem registro
    const sem = produzidos().filter(p => { const r = registroProducao(ontem, p.id); return r && r.sobra == null; });
    if (sem.length && horarioDia(ontem)) {
      out.push({ id: 'semsobra', tone: 'tone-warn', icon: 'alert', titulo: `Sobras de ontem sem registro (${sem.length})`,
        texto: 'Sem a sobra do dia, o sistema não sabe quanto vendeu de verdade e a sugestão de produção perde precisão. Registre no fechamento: leva 2 minutos.',
        valor: 50, impacto: 'sugestão de produção mais certa', acao: { label: 'Registrar sobras', go: 'producao?data=' + ontem + '&aba=sobras' } });
    }
    return out.sort((a, b) => b.valor - a.valor);
  }

  // ---------------------------------------------------------------- mensagens
  function quando(data) {
    const H = hoje();
    if (data === H) return 'hoje';
    if (data === F.addDias(H, 1)) return 'amanhã';
    return F.diaSemana(data).toLowerCase() + ', ' + F.data(data).slice(0, 5);
  }
  function mensagem(tipo, vars) {
    return String(S.loja.mensagens[tipo] || '').replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
  }
  function msgEncomenda(en, tipo) {
    const c = cliente(en.cliente_id);
    return mensagem(tipo, { nome: c.nome.split(' ')[0], padaria: S.loja.nome, numero: en.numero, quando: quando(en.retirada_data), hora: en.retirada_hora,
      itens: en.itens.map(itemEnc).join(', '), total: F.moeda(totalEncomenda(en)), restante: F.moeda(restanteEncomenda(en)) });
  }
  function msgFiado(cid) {
    const c = cliente(cid);
    return mensagem('cobranca', { nome: c.nome.split(' ')[0], padaria: S.loja.nome, valor: F.moeda(saldoFiado(cid)), pix: S.loja.pix });
  }

  // ---------------------------------------------------------------- seed (dados de demonstração)
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function gerarSeed() {
    semeando = true;
    const H = hoje();
    const R = rng(20261126);
    const entre = (a, b) => a + Math.floor(R() * (b - a + 1));
    const pick = a => a[Math.floor(R() * a.length)];
    S = {
      versao: VERSAO, gerado_em: H, alterado: false, seq_venda: 0, seq_encomenda: 0,
      loja: {
        nome: 'Padaria Pão Dourado', endereco: 'Rua das Palmeiras, 210 · Centro', whatsapp: '24999871234', pix: 'paodourado@email.com',
        link: 'paodourado.datalyse.app/encomendar', meta_mensal: 95000, fundo_troco: 150, antecedencia_encomenda_h: 12, sinal_acima: 100,
        horarios: { 0: { abre: '06:00', fecha: '13:00' }, 1: { abre: '06:00', fecha: '20:00' }, 2: { abre: '06:00', fecha: '20:00' }, 3: { abre: '06:00', fecha: '20:00' },
          4: { abre: '06:00', fecha: '20:00' }, 5: { abre: '06:00', fecha: '20:00' }, 6: { abre: '06:00', fecha: '20:00' } },
        mensagens: {
          confirmacao: 'Olá, {nome}! Sua encomenda nº {numero} na {padaria} está anotada: {itens}. Retirada {quando} às {hora}. Total {total} (falta pagar {restante}). Obrigado!',
          pronta: 'Olá, {nome}! Sua encomenda nº {numero} está pronta na {padaria}. Pode retirar {quando} até as {hora}. Falta pagar {restante}.',
          lembrete: 'Olá, {nome}! Passando para lembrar da sua encomenda nº {numero} na {padaria}: retirada {quando} às {hora}.',
          cobranca: 'Olá, {nome}, tudo bem? Aqui é da {padaria}. Seu saldo na caderneta está em {valor}. Quando puder, acerte no balcão ou pelo Pix {pix}. Obrigado pela confiança!'
        }
      },
      usuarios: [
        { id: 'u1', nome: 'Marcos Oliveira', perfil: 'admin', ativo: true },
        { id: 'u2', nome: 'Denise Souza', perfil: 'caixa', ativo: true },
        { id: 'u3', nome: 'Rafael Lima', perfil: 'caixa', ativo: true },
        { id: 'u4', nome: 'Jorge Santos', perfil: 'producao', ativo: true }
      ],
      usuario_atual: 'u1',
      insumos: [], produtos: [], clientes: [], vendas: [], producoes: [], fiado: [], encomendas: [], despesas: [], fechamentos: [], ajustes: []
    };
    // insumos: [id, nome, unidade, custo, estoque, mínimo, fornecedor]
    [['i1', 'Farinha de trigo', 'KG', 3.8, 210, 100, 'Atacadão Trigo Bom'], ['i2', 'Açúcar', 'KG', 4.5, 38, 15, 'Atacadão Trigo Bom'], ['i3', 'Fermento biológico', 'KG', 32, 1.4, 2, 'Distribuidora Fermix'],
      ['i4', 'Sal', 'KG', 2.5, 12, 3, 'Atacadão Trigo Bom'], ['i5', 'Margarina', 'KG', 14, 16, 8, 'Distribuidora Fermix'], ['i6', 'Manteiga', 'KG', 52, 2.2, 3, 'Laticínios Serra'],
      ['i7', 'Leite', 'L', 4.6, 40, 20, 'Laticínios Serra'], ['i8', 'Ovos', 'UN', 0.75, 260, 120, 'Granja Boa Vista'], ['i9', 'Polvilho azedo', 'KG', 9, 14, 6, 'Atacadão Trigo Bom'],
      ['i10', 'Queijo meia cura', 'KG', 42, 5, 3, 'Laticínios Serra'], ['i11', 'Frango desfiado', 'KG', 22, 6, 4, 'Açougue Central'], ['i12', 'Carne moída', 'KG', 38, 3.5, 3, 'Açougue Central'],
      ['i13', 'Salsicha', 'KG', 18, 5, 3, 'Açougue Central'], ['i14', 'Chocolate (cobertura e pó)', 'KG', 28, 4, 3, 'Distribuidora Fermix'], ['i15', 'Cenoura', 'KG', 4, 6, 3, 'Hortifruti do Zé'],
      ['i16', 'Creme confeiteiro', 'KG', 12, 5, 3, 'Distribuidora Fermix'], ['i17', 'Óleo', 'L', 9, 18, 8, 'Atacadão Trigo Bom'], ['i18', 'Café em pó', 'KG', 45, 3.2, 2, 'Café Montanha'],
      ['i19', 'Laranja', 'KG', 4, 14, 10, 'Hortifruti do Zé'], ['i20', 'Coco ralado', 'KG', 30, 2.5, 1, 'Distribuidora Fermix'], ['i21', 'Presunto', 'KG', 29, 3, 2, 'Laticínios Serra'],
      ['i22', 'Muçarela', 'KG', 38, 3, 2, 'Laticínios Serra'], ['i23', 'Saco de papel', 'UN', 0.08, 1800, 800, 'Embalagens Rio']]
      .forEach(([id, nome, unidade, custo, estoque, min, forn]) => S.insumos.push({ id, nome, unidade, custo, estoque, estoque_minimo: min, fornecedor: forn, ativo: true }));
    // produtos: [id, nome, categoria, unidade, preço, tipo, ficha, base diária, encomenda?, extra]
    const PR = [
      ['p1', 'Pão francês', 'paes', 'KG', 16.9, 'producao', [['i1', .62], ['i3', .012], ['i4', .012], ['i2', .012], ['i5', .02], ['i23', 2]], 26, true],
      ['p2', 'Pão de leite (pacote 10 un)', 'paes', 'UN', 9.9, 'producao', [['i1', .35], ['i7', .1], ['i2', .05], ['i6', .03], ['i8', 1], ['i3', .008]], 9, true],
      ['p3', 'Pão de forma caseiro', 'paes', 'UN', 12.9, 'producao', [['i1', .45], ['i7', .1], ['i2', .03], ['i5', .04], ['i3', .01], ['i4', .008]], 6, true],
      ['p4', 'Pão doce de coco', 'paes', 'UN', 3.5, 'producao', [['i1', .06], ['i2', .015], ['i20', .012], ['i5', .008], ['i8', .2], ['i3', .002]], 26, true],
      ['p5', 'Pão de queijo', 'paes', 'KG', 39.9, 'producao', [['i9', .45], ['i10', .25], ['i8', 6], ['i7', .2], ['i17', .1], ['i4', .01]], 2.6, true],
      ['p6', 'Baguete', 'paes', 'UN', 7.5, 'producao', [['i1', .2], ['i3', .004], ['i4', .004]], 8, true],
      ['p7', 'Coxinha', 'salgados', 'UN', 7, 'producao', [['i1', .04], ['i11', .05], ['i17', .02], ['i7', .03], ['i8', .1]], 34, true],
      ['p8', 'Esfiha de carne', 'salgados', 'UN', 6.5, 'producao', [['i1', .05], ['i12', .04], ['i17', .005]], 20, true],
      ['p9', 'Enroladinho de salsicha', 'salgados', 'UN', 6, 'producao', [['i1', .05], ['i13', .04], ['i5', .005]], 18, true],
      ['p10', 'Misto quente', 'salgados', 'UN', 9, 'na_hora', [['i1', .1], ['i21', .03], ['i22', .03], ['i5', .01]], 14, false],
      ['p11', 'Sonho de creme', 'doces', 'UN', 6.5, 'producao', [['i1', .05], ['i16', .05], ['i2', .02], ['i17', .03], ['i8', .2]], 14, true],
      ['p12', 'Croissant', 'doces', 'UN', 8.5, 'producao', [['i1', .05], ['i6', .09], ['i2', .008], ['i8', .2], ['i3', .002]], 12, true],
      ['p13', 'Bolo de cenoura (fatia)', 'doces', 'UN', 7, 'producao', [['i1', .03], ['i15', .03], ['i2', .03], ['i17', .015], ['i8', .4], ['i14', .015]], 16, false],
      ['p14', 'Bolo de chocolate inteiro', 'doces', 'UN', 65, 'producao', [['i1', .4], ['i2', .4], ['i8', 6], ['i14', .3], ['i7', .3], ['i17', .15], ['i6', .2]], 1, true],
      ['p15', 'Torta de frango (fatia)', 'salgados', 'UN', 9.5, 'producao', [['i1', .04], ['i11', .06], ['i8', .2], ['i7', .04], ['i5', .01]], 10, true],
      ['p16', 'Café coado (copo)', 'bebidas', 'UN', 4, 'na_hora', [['i18', .012], ['i2', .008]], 48, false],
      ['p17', 'Café com leite', 'bebidas', 'UN', 6, 'na_hora', [['i18', .008], ['i7', .12], ['i2', .008]], 34, false],
      ['p18', 'Suco de laranja 300 ml', 'bebidas', 'UN', 8, 'na_hora', [['i19', .7]], 11, false],
      ['p19', 'Leite integral 1 L', 'mercearia', 'UN', 6.29, 'revenda', 4.59, 20, false, [60, 24]],
      ['p20', 'Manteiga 200 g', 'mercearia', 'UN', 13.9, 'revenda', 10.2, 4, false, [5, 6]],
      ['p21', 'Refrigerante lata', 'bebidas', 'UN', 5.5, 'revenda', 3.2, 14, false, [72, 24]],
      ['p22', 'Água mineral 500 ml', 'bebidas', 'UN', 3, 'revenda', 1.1, 12, false, [40, 24]],
      ['p23', 'Queijo muçarela fatiado', 'mercearia', 'KG', 54.9, 'revenda', 38, 2, false, [6.4, 3]],
      ['p24', 'Presunto fatiado', 'mercearia', 'KG', 44.9, 'revenda', 29, 1.6, false, [1.8, 2]],
      ['p25', 'Mortadela fatiada', 'mercearia', 'KG', 29.9, 'revenda', 18, 1.2, false, [4.2, 2]]
    ];
    const BASE = {};
    PR.forEach(([id, nome, categoria, unidade, preco, tipo, ficha, base, enc, extra]) => {
      const p = { id, nome, categoria, unidade, preco, tipo, encomenda: !!enc, ativo: true, ficha: [], custo: 0, estoque: 0, estoque_minimo: 0 };
      if (tipo === 'revenda') { p.custo = ficha; p.estoque = 9999; p.estoque_minimo = extra[1]; p.estoque_final = extra[0]; }
      else p.ficha = ficha.map(([i, q]) => ({ insumo_id: i, qtd: q }));
      S.produtos.push(p);
      BASE[id] = base * 0.72;
    });

    // clientes
    const NOMES = ['Ana', 'Beatriz', 'Carla', 'Daniela', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Karina', 'Larissa', 'Mariana', 'Natália', 'Patrícia', 'Renata', 'Sandra', 'Tatiane', 'Vanessa', 'Aline', 'Cristina', 'Lúcia', 'Rosa', 'Teresa', 'Vera',
      'Antônio', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Fábio', 'Gustavo', 'Henrique', 'João', 'José', 'Luiz', 'Marcelo', 'Paulo', 'Ricardo', 'Sérgio', 'Thiago', 'Vítor', 'Wagner', 'Roberto', 'Francisco', 'Manoel', 'Sebastião'];
    const SOBRE = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Ferreira', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Ribeiro', 'Barbosa', 'Moreira', 'Teixeira'];
    const usados = new Set();
    for (let k = 0; k < 110; k++) {
      let nome;
      do { nome = pick(NOMES) + ' ' + pick(SOBRE); } while (usados.has(nome));
      usados.add(nome);
      const fiado = k < 24;
      S.clientes.push({ id: 'c' + (k + 1), nome, whatsapp: '249' + String(88000000 + entre(0, 11999999)).padStart(8, '0'), aceita_fiado: fiado,
        limite_fiado: fiado ? pick([150, 200, 250, 300, 400]) : 0, obs: k === 3 ? 'Leva 1 kg de pão francês todo dia às 6h30' : k === 7 ? 'Prefere pão bem moreno' : '', criado_em: null, origem: 'balcao' });
    }
    // perfil de pagamento do fiado: a maioria acerta todo mês; alguns atrasam
    const devedores = new Set(['c2', 'c5', 'c11', 'c17']);
    const regulares = S.clientes.slice(0, 24).map(c => c.id);

    // ---------- vendas dos últimos 45 dias + hoje até agora
    const DIAS_HIST = 30;
    const fatorDow = [0.75, 0.9, 1, 1, 1.02, 1.08, 1.2];
    // Mais movimento cedo e no fim da tarde
    const perfilHora = { 6: 13, 7: 15, 8: 10, 9: 6, 10: 5, 11: 6, 12: 6, 13: 4, 14: 3, 15: 4, 16: 7, 17: 10, 18: 9, 19: 5 };
    const perfilDom = { 6: 12, 7: 18, 8: 18, 9: 15, 10: 13, 11: 12, 12: 10 };
    const nowM = agoraMin();
    const prodIds = PR.map(x => x[0]);
    // peso de cada produto no carrinho e a quantidade típica
    const qtdTipica = { p1: () => pick([0.25, 0.3, 0.4, 0.5, 0.5, 0.6, 0.75, 1]), p5: () => pick([0.1, 0.15, 0.2, 0.25, 0.3]), p23: () => pick([0.15, 0.2, 0.25, 0.3]), p24: () => pick([0.1, 0.15, 0.2, 0.25]), p25: () => pick([0.15, 0.2, 0.3]) };
    const vendidoSeed = {}; // data|pid -> qtd
    for (let off = -DIAS_HIST; off <= 0; off++) {
      const data = F.addDias(H, off), dow = F.parseData(data).getDay();
      const hd = horarioDia(data);
      if (!hd) continue;
      const perfil = dow === 0 ? perfilDom : perfilHora;
      // quantidade alvo de cada produto no dia
      const alvo = {};
      prodIds.forEach(pid => {
        let f = fatorDow[dow] * (0.88 + R() * 0.24);
        if (pid === 'p14' && (dow === 6 || dow === 0)) f *= 2;
        if (['p16', 'p17', 'p10'].includes(pid) && dow === 0) f *= 1.15;
        alvo[pid] = BASE[pid] * f;
      });
      // quebra o volume do dia em cupons
      const horas = Object.keys(perfil).map(Number);
      const totPeso = horas.reduce((s, h) => s + perfil[h], 0);
      horas.forEach(h => {
        const frac = perfil[h] / totPeso;
        const fila = [];
        prodIds.forEach(pid => {
          let q = alvo[pid] * frac;
          const qt = qtdTipica[pid];
          while (q > 0.001) {
            const un = qt ? qt() : (pid === 'p2' || pid === 'p3' || pid === 'p14' ? 1 : pick([1, 1, 1, 2, 2, 3]));
            if (!qt && q < 1 && R() > q) break;
            fila.push({ produto_id: pid, qtd: qt ? F.r3(Math.min(un, Math.max(q, 0.1))) : un });
            q -= un;
          }
        });
        // embaralha e agrupa em cupons de 1 a 4 itens
        fila.sort(() => R() - 0.5);
        while (fila.length) {
          const n = Math.min(fila.length, pick([1, 1, 2, 2, 2, 3, 3, 4]));
          const itens = fila.splice(0, n);
          const min = h * 60 + entre(0, 59);
          if (min < hd.abre || min >= hd.fecha) continue;
          if (off === 0 && min > nowM) continue;
          const tot = itens.reduce((s, i) => s + F.r2(produto(i.produto_id).preco * i.qtd), 0);
          const r = R();
          let forma = r < 0.38 ? 'pix' : r < 0.6 ? 'dinheiro' : r < 0.85 ? 'cartao_debito' : 'cartao_credito';
          let cli = null;
          if (R() < 0.06) { cli = pick(regulares); forma = 'fiado'; }
          else if (R() < 0.04) cli = 'c' + entre(25, 110);
          const v = finalizarVenda({ data, hora: F.hm(min), itens, pagamentos: [{ forma, valor: F.r2(tot) }], cliente: cli ? { id: cli } : null, usuario_id: pick(['u2', 'u3', 'u2', 'u1']) });
          v.itens.forEach(i => { const k = data + '|' + i.produto_id; vendidoSeed[k] = (vendidoSeed[k] || 0) + i.qtd; });
        }
      });
    }
    // quem deixa a caderneta acumular: compras fiado há mais de 30 dias
    ['c2', 'c5', 'c11', 'c17'].forEach((cid, n) => {
      for (let k = 0; k < 3 + n % 2; k++) {
        const data = F.addDias(H, -44 + k * 3 + n);
        if (!horarioDia(data)) continue;
        const itens = [{ produto_id: 'p1', qtd: pick([0.5, 1]) }, { produto_id: pick(['p19', 'p7', 'p13', 'p2']), qtd: pick([1, 2]) }, { produto_id: pick(['p24', 'p23']), qtd: 0.2 }];
        const tot = itens.reduce((s, i) => s + F.r2(produto(i.produto_id).preco * i.qtd), 0);
        finalizarVenda({ data, hora: F.hm(entre(7 * 60, 11 * 60)), itens, pagamentos: [{ forma: 'fiado', valor: F.r2(tot) }], cliente: { id: cid }, usuario_id: 'u2' });
      }
    });
    S.vendas.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    S.vendas.forEach((v, k) => { v.numero = k + 1; });
    S.seq_venda = S.vendas.length;

    // ---------- produção e sobras (produzido = vendido + sobra; sobra maior em alguns produtos/dias)
    const sobraBase = { p1: .07, p2: .06, p3: .08, p4: .1, p5: .06, p6: .12, p7: .07, p8: .08, p9: .09, p11: .2, p12: .1, p13: .08, p14: .15, p15: .09 };
    for (let off = -DIAS_HIST; off <= 0; off++) {
      const data = F.addDias(H, off), dow = F.parseData(data).getDay();
      if (!horarioDia(data)) continue;
      produzidos().forEach(p => {
        const vend = vendidoSeed[data + '|' + p.id] || 0;
        let s = sobraBase[p.id] || .08;
        if (p.id === 'p1' && dow === 1) s = .3;        // segunda: produz como se fosse sábado
        if (p.id === 'p11' && dow === 0) s = .32;
        s *= 0.6 + R() * 0.8;
        if (off === 0) {
          cache = {};
          // hoje: produção da manhã registrada; sobra só no fechamento
          const sug = sugestaoProducao(p, data).sugestao || Math.ceil(BASE[p.id] * fatorDow[dow]);
          S.producoes.push({ id: 'pr' + (S.producoes.length + 1), data, produto_id: p.id, produzido: Math.max(sug, porKg(p) ? Math.ceil(vend) : Math.ceil(vend)), sobra: null, destino: null, usuario_id: 'u4' });
          return;
        }
        let prod = vend * (1 + s);
        prod = porKg(p) ? Math.ceil(prod * 2) / 2 : Math.ceil(prod);
        const sobra = F.r3(prod - vend);
        const semRegistro = off === -1 && ['p4', 'p6', 'p13'].includes(p.id);
        const dest = sobra <= 0 ? null : (p.id === 'p1' && R() < 0.4) ? 'doacao' : p.id === 'p1' || p.id === 'p6' || p.id === 'p3' ? 'reaproveitado' : (p.categoria === 'doces' || p.id === 'p4') && R() < 0.5 ? 'doacao' : 'descarte';
        S.producoes.push({ id: 'pr' + (S.producoes.length + 1), data, produto_id: p.id, produzido: prod, sobra: semRegistro ? null : (porKg(p) ? sobra : Math.round(sobra)), destino: semRegistro ? null : dest, usuario_id: 'u4' });
      });
    }
    cache = {};

    // ---------- fiado: pagamentos (regulares acertam no início do mês ou a cada ~15 dias; devedores não pagam há tempo)
    regulares.forEach(cid => {
      const ciclo = devedores.has(cid) ? 999 : pick([7, 10, 14, 15, 20]);
      let cursor = F.addDias(H, -DIAS_HIST - entre(0, Math.min(ciclo, 30)));
      while (true) {
        cursor = F.addDias(cursor, ciclo + entre(-2, 2));
        if (cursor >= H) break;
        const devido = S.fiado.filter(m => m.cliente_id === cid && m.data < cursor).reduce((s, m) => s + (m.tipo === 'compra' ? m.valor : -m.valor), 0);
        if (devido > 1) S.fiado.push({ id: 'fi' + (S.fiado.length + 1), cliente_id: cid, data: cursor, hora: F.hm(entre(7 * 60, 19 * 60)), tipo: 'pagamento', valor: F.r2(devido), forma: pick(['pix', 'pix', 'dinheiro']), usuario_id: 'u2' });
      }
    });
    // devedores: compras antigas extras e nenhuma após 25 dias atrás, para aparecer como vencido
    devedores.forEach(cid => {
      S.fiado.filter(m => m.cliente_id === cid && m.tipo === 'compra' && m.data > F.addDias(H, -26)).forEach(m => { m._rm = true; });
      S.fiado = S.fiado.filter(m => !m._rm);
      S.vendas.forEach(v => { if (v.cliente_id === cid && v.data > F.addDias(H, -26) && v.pagamentos[0].forma === 'fiado') v.pagamentos[0].forma = 'dinheiro'; });
    });
    // respeita o limite: se passou, considera que pagou parte
    S.clientes.slice(0, 24).forEach(c => {
      cache = {};
      const s = saldoFiado(c.id);
      if (s > c.limite_fiado) c.limite_fiado = Math.ceil((s + 60) / 50) * 50;
    });

    // ---------- encomendas: entregues no passado, futuras e de hoje
    const OBS = ['Escrever "Parabéns, Ana!" em cima', 'Sem coco, por favor', 'Para festa de criança, 20 pessoas', 'Retirar no balcão lateral', '', '', '', 'Bem assado'];
    const kits = [
      () => [{ produto_id: 'p7', qtd: pick([25, 50, 100]) }, { produto_id: 'p8', qtd: pick([25, 50]) }],
      () => [{ produto_id: 'p14', qtd: 1 }],
      () => [{ produto_id: null, descricao: 'Bolo de aniversário 2 kg, recheio de brigadeiro', qtd: 1, preco: 140 }],
      () => [{ produto_id: 'p5', qtd: pick([1, 2]) }, { produto_id: 'p4', qtd: pick([12, 20]) }],
      () => [{ produto_id: 'p1', qtd: pick([2, 3, 5]) }],
      () => [{ produto_id: 'p9', qtd: 50 }, { produto_id: 'p7', qtd: 50 }],
      () => [{ produto_id: null, descricao: 'Torta salgada de frango inteira', qtd: 1, preco: 85 }],
      () => [{ produto_id: 'p11', qtd: 20 }, { produto_id: 'p12', qtd: 12 }]
    ];
    const novaEnc = (off, status) => {
      const data = F.addDias(H, off);
      if (!horarioDia(data)) return null;
      const itens = pick(kits)();
      const tot = itens.reduce((s, i) => s + (i.preco || produto(i.produto_id).preco) * i.qtd, 0);
      const criadoOff = Math.min(off - entre(1, 4), -1);
      const sinal = tot >= 100 ? F.r2(Math.ceil(tot * 0.5 / 5) * 5) : (R() < 0.3 ? F.r2(Math.ceil(tot * 0.3)) : 0);
      const criado = F.addDias(H, Math.min(criadoOff, 0));
      const hd = horarioDia(criado);
      const hdR = horarioDia(data);
      const opcoes = ['08:00', '09:30', '10:00', '11:00', '15:00', '16:30', '17:00', '18:00'].filter(x => F.min(x) <= hdR.fecha - 30);
      let hr = pick(opcoes);
      if (data === H) { const fim = hdR.fecha - 30; let t = Math.max(nowM + 60, F.min(hr)); t = Math.min(fim, t - (t % 30)); hr = F.hm(Math.max(hdR.abre + 60, t)); }
      const en = criarEncomenda({ cliente: { id: 'c' + entre(1, 110) }, itens, retirada_data: data, retirada_hora: hr,
        obs: pick(OBS), sinal, sinal_forma: sinal ? pick(['pix', 'pix', 'dinheiro']) : null, origem: pick(['whatsapp', 'whatsapp', 'balcao', 'link']),
        criado_em: criado + 'T12:00:00', hora: hd ? F.hm(Math.min(hd.fecha - 60, 10 * 60 + entre(0, 400))) : '10:00' });
      en.status = status;
      return en;
    };
    for (let off = -DIAS_HIST + 3; off < 0; off++) {
      const n = R() < 0.55 ? 1 : R() < 0.5 ? 2 : 0;
      for (let k = 0; k < n; k++) {
        const en = novaEnc(off, 'pendente');
        if (!en) continue;
        if (R() < 0.05) { en.status = 'cancelada'; en.cancel_motivo = 'Cliente desistiu'; continue; }
        const data = en.retirada_data;
        const itens = en.itens.map(i => { const p = i.produto_id && produto(i.produto_id); return p ? { produto_id: p.id, qtd: i.qtd, preco: i.preco, custo: custoProduto(p) } : { produto_id: null, nome: i.descricao, qtd: i.qtd, preco: i.preco, custo: F.r2(i.preco * 0.42) }; });
        const rest = restanteEncomenda(en);
        const v = finalizarVenda({ data, hora: en.retirada_hora, desconto: en.sinal, pagamentos: rest > 0 ? [{ forma: pick(['pix', 'dinheiro', 'cartao_debito']), valor: rest }] : [], cliente: { id: en.cliente_id }, usuario_id: 'u2' },
          { tipo: 'encomenda', encomenda: en.id, itens_prontos: itens });
        en.status = 'entregue'; en.entregue_em = data + 'T' + en.retirada_hora + ':00'; en.venda_entrega_id = v.id;
      }
    }
    // hoje: uma pronta, uma em produção; amanhã e próximos dias: pendentes
    [[0, 'pronta'], [0, 'em_producao'], [1, 'pendente'], [1, 'pendente'], [1, 'em_producao'], [2, 'pendente'], [3, 'pendente'], [4, 'pendente'], [5, 'pendente'], [6, 'pendente'], [8, 'pendente']]
      .forEach(([off, st]) => { const en = novaEnc(off, st); if (en && off === 0) en.obs = en.obs || 'Cliente vem buscar de carro'; });
    S.vendas.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));

    // estoque atual de revenda (dois abaixo do mínimo para aparecer o alerta)
    S.produtos.forEach(p => { if (p.tipo === 'revenda') { p.estoque = p.estoque_final; delete p.estoque_final; } });

    // ---------- despesas fixas e compras (2 meses + o atual)
    const mes1 = H.slice(0, 8) + '01';
    const comps = [F.addMeses(mes1, -2), F.addMeses(mes1, -1), mes1].map(x => x.slice(0, 7));
    const DESP = [['Aluguel', 'Aluguel', 2800, 5], ['Folha de pagamento (4 funcionários)', 'Pessoal', 8400, 5], ['Energia elétrica (forno e câmara)', 'Contas', 1850, 12], ['Gás', 'Contas', 640, 18],
      ['Água', 'Contas', 260, 15], ['Internet e maquininha', 'Contas', 189, 10], ['Contador', 'Serviços', 450, 10], ['Embalagens e descartáveis', 'Insumos', 380, 8],
      ['Manutenção do forno', 'Manutenção', 300, 22], ['Sistema Datalyse (plano Completo)', 'Serviços', 149, 10]];
    comps.forEach(comp => {
      DESP.forEach(([desc, cat, v, d]) => {
        const data = comp + '-' + String(d).padStart(2, '0');
        if (data <= H) S.despesas.push({ id: 'desp' + (S.despesas.length + 1), data, descricao: desc, categoria: cat, valor: cat === 'Contas' ? F.r2(v * (0.9 + R() * 0.2)) : v });
      });
      // compras semanais de insumos e de revenda, proporcionais ao custo do que foi vendido
      [3, 10, 17, 24].forEach(d => {
        const data = comp + '-' + String(d).padStart(2, '0');
        if (data > H) return;
        const de = F.addDias(data, -7);
        const f = faturamento(de, F.addDias(data, -1));
        S.despesas.push({ id: 'desp' + (S.despesas.length + 1), data, descricao: 'Compra semanal de insumos e mercadorias (atacadista)', categoria: 'Insumos', valor: F.r2(f.cmv * (1.02 + R() * 0.1)) });
      });
    });

    // ---------- caixas fechados (dias anteriores), pequenas diferenças
    for (let off = -DIAS_HIST; off < 0; off++) {
      const data = F.addDias(H, off);
      if (!horarioDia(data)) continue;
      cache = {};
      const r = resumoCaixa(data);
      const dif = R() < 0.75 ? 0 : F.r2(pick([-12.5, -5, -2.3, 1.5, 3, 7.25]));
      S.fechamentos.push({ id: 'fc' + (S.fechamentos.length + 1), data, contado: F.r2(r.esperado_dinheiro + dif), esperado: r.esperado_dinheiro, diferenca: dif, total: r.total,
        obs: Math.abs(dif) > 5 ? 'Troco errado em algum momento do dia' : '', usuario_id: pick(['u2', 'u3']), fechado_em: data + 'T20:10:00', reaberto_em: null });
    }

    S.clientes.forEach(c => { if (!c.criado_em) c.criado_em = F.addDias(H, -entre(50, 400)) + 'T10:00:00'; });

    // ---------- histórico resumido dos meses anteriores (um registro por dia aberto), para o painel do mês
    cache = {};
    S.detalhe_desde = F.addDias(H, -DIAS_HIST);
    const porDow = {};
    for (let off = -DIAS_HIST; off < 0; off++) {
      const d = F.addDias(H, off); if (!horarioDia(d)) continue;
      const w = F.parseData(d).getDay(), f = faturamento(d, d), pe = perdas(d, d);
      const a = porDow[w] = porDow[w] || { n: 0, fat: 0, vendas: 0, cmv: 0, perda: 0, formas: {}, cat: {} };
      a.n++; a.fat += f.total; a.vendas += f.vendas; a.cmv += f.cmv; a.perda += pe.perda;
      Object.entries(f.formas).forEach(([k, v]) => { a.formas[k] = (a.formas[k] || 0) + v; });
      Object.entries(f.por_cat).forEach(([k, v]) => { a.cat[k] = (a.cat[k] || 0) + v; });
    }
    const mixBase = {};
    const mv = maisVendidos(S.detalhe_desde, F.addDias(H, -1)), totMv = mv.reduce((t, x) => t + x.valor, 0);
    mv.forEach(x => { mixBase[x.p.id] = { share: x.valor / totMv, lucro: x.lucro / x.valor }; });
    S.historico = []; S.mix_mes = {};
    const CATS = ['paes', 'salgados', 'doces', 'bebidas', 'mercearia'];
    for (let off = -185; off < -DIAS_HIST; off++) {
      const d = F.addDias(H, off), w = F.parseData(d).getDay(), a = porDow[w];
      if (!horarioDia(d) || !a) continue;
      const meses = -off / 30;
      const cresc = 1 - 0.022 * meses;                       // padaria vem crescendo devagar
      const ruido = 0.9 + R() * 0.2;
      const ym = d.slice(0, 7);
      if (!S.mix_mes[ym]) { // variação do mix de categorias mês a mês (salgados crescendo, doces oscilando)
        S.mix_mes[ym] = { paes: 1 + (R() - 0.5) * 0.06, salgados: 1 - meses * 0.03, doces: 1 + (R() - 0.5) * 0.16, bebidas: 1 + (R() - 0.5) * 0.08, mercearia: 1 + (R() - 0.5) * 0.1 };
      }
      const mm = S.mix_mes[ym];
      const fat = a.fat / a.n * cresc * ruido;
      const k = fat / (a.fat / a.n);
      const cat = {}; let somaCat = 0;
      CATS.forEach(c => { cat[c] = (a.cat[c] || 0) / a.n * k * mm[c]; somaCat += cat[c]; });
      const ajuste = fat / Math.max(1, somaCat); CATS.forEach(c => { cat[c] = F.r2(cat[c] * ajuste); });
      const formas = {}; Object.entries(a.formas).forEach(([f, v]) => { formas[f] = F.r2(v / a.n * k * (f === 'pix' ? 1 - meses * 0.025 : f === 'dinheiro' ? 1 + meses * 0.04 : 1)); });
      const fz = Object.values(formas).reduce((t, v) => t + v, 0); Object.keys(formas).forEach(f => { formas[f] = F.r2(formas[f] * fat / fz); });
      S.historico.push({ data: d, fat: F.r2(fat), vendas: Math.round(a.vendas / a.n * k * (0.97 + R() * 0.06)), cmv: F.r2(a.cmv / a.n * k * (1.01 + meses * 0.008)),
        perda: F.r2(a.perda / a.n * k * (1 + meses * 0.09) * (0.8 + R() * 0.4)), formas, cat });
    }
    S.mix_prod = mixBase;
    semeando = false;
    cache = {};
    return S;
  }

  carregar();

  return {
    get S() { return S; }, ErroNegocio, salvar, restaurarDemo, exportarBackup, importarBackup, CATEGORIAS, DESTINOS, STATUS_ENC,
    hoje, agoraMin, usuario, trocarUsuario, pode, horarioDia, nomeCategoria, porKg, qtdTxt, nomeItem, qtdItem, itemEnc,
    produto, insumo, cliente, venda, encomenda, produtosAtivos, insumosAtivos, produzidos,
    custoProduto, margem, finalizarVenda, cancelarVenda, vendasDoDia, caixaFechado,
    salvarCliente, buscarClientes, historicoCliente, saldoFiado, vwFiado, receberFiado,
    registroProducao, vendidoNoDia, encomendadoNoDia, sugestaoProducao, registrarProducao, registrarSobra, perdas, sobraPorDiaSemana,
    situacaoEstoque, insumosBaixos, revendaBaixa, consumoMedio, entradaInsumo, ajustarEstoque, entradaProduto,
    totalEncomenda, restanteEncomenda, criarEncomenda, mudarStatusEncomenda, entregarEncomenda, encomendasDoDia, encomendaAtrasada, horariosRetirada,
    resumoCaixa, fecharCaixa, reabrirCaixa,
    salvarProduto, salvarFicha, salvarInsumo, lancarDespesa, excluirDespesa, salvarLoja, salvarHorarios, salvarUsuario,
    faturamento, vendasPorDia, maisVendidos, temHistorico, resumoDia, resumoPeriodo, produtosPeriodo, diasAbertos, metaMes, definirMeta, ritmoHoras, vendasPorHoraHoje, heatmap, resumoPainel, recomendacoes,
    quando, mensagem, msgEncomenda, msgFiado
  };
})();

// Dados do protótipo Datacel: assistência (OS), seminovos, PDV, estoque, caixa e financeiro.
// Tudo fica salvo neste navegador (localStorage). Na versão final, vai para o banco.
window.DB = (function () {
  const KEY = 'datacel-demo-v1';
  const KEY_SESSAO = 'datacel-sessao';
  const VERSAO = 3; // 2: 3 meses anteriores completos · 3: termo de risco e comissão/meta de OS para quem abre no balcão

  class ErroNegocio extends Error {}
  const erro = m => { throw new ErroNegocio(m); };

  let S = null;       // estado salvo
  let U = null;       // usuário logado
  const hoje = () => F.hojeISO();
  const agoraISO = () => new Date().toISOString();
  const uid = p => p + Math.random().toString(36).slice(2, 9);
  const r2 = F.r2;

  // ------------------------------------------------------------ armazenamento
  function carregar() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.versao === VERSAO && (d.alterado || d.gerado_em === hoje())) { S = d; if (migrar()) salvar(); return; }
      }
    } catch (e) { /* sem armazenamento */ }
    S = Seed.gerar(); salvar();
  }
  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Não foi possível salvar.', e); }
  }
  function mudou() { S.alterado = true; salvar(); }
  // Dados salvos antes desta versão: token de acompanhamento nas OS e novos dados da loja
  function migrar() {
    let m = false;
    S.os.forEach(o => { if (!o.token) { o.token = F.token(); m = true; } });
    const L = S.cfg.loja;
    if (L.endereco === 'Rua Dr. Mário Ramos, 210 · Centro · Volta Redonda/RJ') { L.endereco = 'Rua do Comércio, 120 · Centro · Angra dos Reis/RJ'; m = true; }
    if (L.instagram === '@datacel.vr') { L.instagram = '@datacel.angra'; m = true; }
    if (L.horario == null) { L.horario = 'Seg a sex, 9h às 18h · Sáb, 9h às 13h'; m = true; }
    return m;
  }

  // ------------------------------------------------------------ usuários, sessão e permissões
  const PERFIS = { adm: 'Dono (ADM)', atendente: 'Atendente', tecnico: 'Técnico' };
  const PERM = {
    painelCompleto: ['adm'], custo: ['adm'], vender: ['adm', 'atendente'], abrirOS: ['adm', 'atendente', 'tecnico'],
    orcamento: ['adm', 'atendente', 'tecnico'], moverOS: ['adm', 'atendente', 'tecnico'], entregar: ['adm', 'atendente'],
    avaliar: ['adm', 'atendente'], checklistTecnico: ['adm', 'atendente', 'tecnico'], estoqueEditar: ['adm'],
    caixa: ['adm', 'atendente'], financeiro: ['adm'], cancelarVenda: ['adm'], ajustes: ['adm'], descontoLivre: ['adm'],
    mensagemCliente: ['adm', 'atendente']   // quem fala com o cliente (WhatsApp, link do cliente)
  };
  const usuario = id => S.usuarios.find(u => u.id === id);
  const usuariosAtivos = () => S.usuarios.filter(u => u.ativo !== false);
  const tecnicos = () => usuariosAtivos().filter(u => u.perfil === 'tecnico' || (u.perfil === 'adm' && u.fazReparo));
  function pode(acao, u) { u = u || U; return !!u && (PERM[acao] || []).includes(u.perfil); }
  function exigir(acao, msg) { if (!pode(acao)) erro(msg || 'Seu perfil não tem permissão para isso.'); }
  function entrar(id, pin) {
    const u = usuario(id);
    if (!u || u.ativo === false) erro('Usuário não encontrado.');
    if (String(pin) !== String(u.pin)) erro('PIN incorreto. Tente de novo.');
    U = u;
    try { localStorage.setItem(KEY_SESSAO, u.id); } catch (e) { /* */ }
    return u;
  }
  function sair() { U = null; try { localStorage.removeItem(KEY_SESSAO); } catch (e) { /* */ } }
  function restaurarSessao() {
    try { const id = localStorage.getItem(KEY_SESSAO); const u = id && usuario(id); if (u && u.ativo !== false) U = u; } catch (e) { /* */ }
    return U;
  }
  // Confere o PIN de qualquer ADM (autorização de desconto, cancelamento)
  function pinDono(pin) { return S.usuarios.some(u => u.perfil === 'adm' && u.ativo !== false && String(u.pin) === String(pin)); }

  // ------------------------------------------------------------ consultas básicas
  const cliente = id => S.clientes.find(c => c.id === id);
  const fornecedor = id => S.fornecedores.find(f => f.id === id);
  const aparelho = id => S.aparelhos.find(a => a.id === id);
  const peca = id => S.pecas.find(p => p.id === id);
  const acessorio = id => S.acessorios.find(a => a.id === id);
  const os = id => S.os.find(o => o.id === id);
  const osPorNum = n => S.os.find(o => String(o.num) === String(n));
  const venda = id => S.vendas.find(v => v.id === id);
  const avaliacao = id => S.avaliacoes.find(a => a.id === id);
  const conta = id => S.contasPagar.find(c => c.id === id);
  const nota = id => S.notas.find(n => n.id === id);
  const nomeCliente = id => { const c = cliente(id); return c ? c.nome : 'Cliente não informado'; };
  const nomeUsuario = id => { const u = usuario(id); return u ? u.nome : '—'; };
  const descAparelho = a => [a.marca, a.modelo, a.armazenamento].filter(Boolean).join(' ');

  // ------------------------------------------------------------ catálogo de referência (autocompletar e sugestão de valor)
  const MODELOS = [
    ['Apple', 'iPhone XR', 1150], ['Apple', 'iPhone 11', 1650], ['Apple', 'iPhone 12', 2250], ['Apple', 'iPhone 12 Pro', 2750],
    ['Apple', 'iPhone 13', 2950], ['Apple', 'iPhone 13 Pro', 3500], ['Apple', 'iPhone 14', 3600],
    ['Samsung', 'Galaxy A15', 750], ['Samsung', 'Galaxy A34', 1200], ['Samsung', 'Galaxy A54', 1550], ['Samsung', 'Galaxy S21 FE', 1700],
    ['Samsung', 'Galaxy S22', 2100], ['Motorola', 'Moto G84', 1150], ['Motorola', 'Edge 30', 1400], ['Motorola', 'Moto G54', 900],
    ['Xiaomi', 'Redmi Note 13', 1050], ['Xiaomi', 'Redmi Note 12', 850], ['Xiaomi', 'Poco X6', 1500]
  ];
  function modelosConhecidos() {
    const set = new Map();
    MODELOS.forEach(([m, mo]) => set.set(mo, m));
    S.os.forEach(o => o.aparelho && o.aparelho.modelo && set.set(o.aparelho.modelo, o.aparelho.marca));
    S.aparelhos.forEach(a => set.set(a.modelo, a.marca));
    return Array.from(set.entries()).map(([modelo, marca]) => ({ marca, modelo })).sort((a, b) => a.modelo.localeCompare(b.modelo));
  }
  const marcaDoModelo = mod => { const m = modelosConhecidos().find(x => F.semAcento(x.modelo) === F.semAcento(mod)); return m ? m.marca : ''; };

  // ------------------------------------------------------------ estoque: peças e acessórios
  function giro30(itemTipo, itemId) {
    const lim = F.addDias(hoje(), -30);
    return S.movEstoque.filter(m => m.itemTipo === itemTipo && m.itemId === itemId && (m.tipo === 'saida_os' || m.tipo === 'saida_venda') && F.diaLocal(m.dt) > lim)
      .reduce((s, m) => s + Math.abs(m.qtd), 0);
  }
  // Peças reservadas = peças do orçamento das OS que estão em reparo e ainda não baixaram
  function reservada(pecaId, ignorarOsId) {
    return S.os.filter(o => o.status === 'em_reparo' && !o.pecasBaixadas && o.id !== ignorarOsId && o.orcamento)
      .reduce((s, o) => s + o.orcamento.itens.filter(i => i.tipo === 'peca' && i.pecaId === pecaId).reduce((t, i) => t + i.qtd, 0), 0);
  }
  const disponivel = (pecaId, ignorarOsId) => { const p = peca(pecaId); return p ? p.qtd - reservada(pecaId, ignorarOsId) : 0; };
  function movimentar(tipo, itemTipo, itemId, qtd, custo, ref) {
    S.movEstoque.push({ id: uid('mv'), dt: agoraISO(), tipo, itemTipo, itemId, qtd, custo: r2(custo || 0), ref: ref || '', usuario: U ? U.id : null });
  }
  function pecasCompativeis(modelo) {
    const q = F.semAcento(modelo || '').trim();
    if (!q) return S.pecas.slice();
    return S.pecas.filter(p => p.compativel.some(c => F.semAcento(c) === q || F.semAcento(c).includes(q) || q.includes(F.semAcento(c))));
  }
  function itemEstoque(tipo, id) { return tipo === 'peca' ? peca(id) : tipo === 'acessorio' ? acessorio(id) : aparelho(id); }
  function nomeItem(tipo, id) { const i = itemEstoque(tipo, id); return !i ? '—' : tipo === 'aparelho' ? descAparelho(i) : i.nome; }

  // ------------------------------------------------------------ ordens de serviço
  const OS_ST = {
    analise: 'Aguardando análise', orcamento: 'Orçamento enviado', aprovado: 'Aprovado', aguardando_peca: 'Aguardando peça',
    em_reparo: 'Em reparo', pronto: 'Pronto p/ retirada', entregue: 'Entregue'
  };
  const OS_ABERTAS = ['analise', 'orcamento', 'aprovado', 'aguardando_peca', 'em_reparo', 'pronto'];
  // Termo de responsabilidade: riscos que o cliente assina na abertura da OS
  const RISCOS = ['Tela pode trincar ou soltar ao desmontar', 'Tampa traseira de vidro pode trincar', 'Aparelho chegou molhado ou oxidado', 'Aparelho não liga: funções não testadas na entrada', 'Face ID, biometria ou câmera podem parar de funcionar', 'Risco de perder os dados do aparelho'];
  const DEFEITOS = ['Tela quebrada', 'Não carrega', 'Bateria viciada', 'Não liga', 'Molhou', 'Sem áudio', 'Câmera', 'Botão', 'Software'];
  const CHECK_ENTRADA = ['Liga', 'Tela', 'Touch', 'Câmera frontal', 'Câmera traseira', 'Alto-falante', 'Microfone', 'Carregamento', 'Wi-Fi', 'Bluetooth', 'Biometria/Face ID', 'Botões', 'Sinais de umidade', 'Tampa traseira'];
  const ACESS_DEIXADOS = ['Chip', 'Cartão de memória', 'Capinha', 'Carregador', 'Caixa', 'Outro'];
  const osAbertas = () => S.os.filter(o => OS_ABERTAS.includes(o.status));
  const descOS = o => [o.aparelho.marca, o.aparelho.modelo].filter(Boolean).join(' ');
  function ultimaEntrada(o, st) { const h = (o.historico || []).filter(x => x.para === st); return h.length ? h[h.length - 1].dt : null; }
  const desdeStatus = o => { const h = o.historico || []; return h.length ? h[h.length - 1].dt : o.dt; };
  function valorOS(o) {
    if (o.garantiaDe || o.interna) return 0;
    if (o.semReparo) return r2(o.taxaDiagnostico || 0);
    return o.orcamento ? r2(o.orcamento.total) : 0;
  }
  const maoDeObraOS = o => o.semReparo || !o.orcamento ? 0 : o.orcamento.itens.filter(i => i.tipo === 'mao_obra').reduce((s, i) => s + i.valor * i.qtd, 0);
  const custoPecasOS = o => !o.orcamento || o.semReparo ? 0 : o.orcamento.itens.filter(i => i.tipo === 'peca').reduce((s, i) => s + (i.custo || 0) * i.qtd, 0);

  // pelo: 'cliente' quando a ação veio do link ou da área do cliente (sem usuário da loja)
  function status(o, para, obs, pelo) {
    const de = o.status;
    o.status = para;
    const h = { dt: agoraISO(), de, para, usuarioId: pelo === 'cliente' || !U ? null : U.id, obs: obs || '' };
    if (pelo === 'cliente') h.cliente = true;
    o.historico.push(h);
  }
  const CANAIS = { link: 'pelo link', cliente: 'pela área do cliente', whatsapp: 'pelo WhatsApp', balcao: 'no balcão' };
  const doCliente = canal => canal === 'link' || canal === 'cliente';
  function checarDono(o) {
    if (U && U.perfil === 'tecnico' && o.tecnicoId !== U.id) erro(`A OS #${o.num} está com ${nomeUsuario(o.tecnicoId)}. Técnicos só movem as OS deles.`);
  }

  function abrirOS(d) {
    exigir('abrirOS');
    let clienteId = d.clienteId || null;
    if (!d.interna) {
      if (!clienteId && d.clienteNovo) clienteId = salvarCliente({ nome: d.clienteNovo.nome, telefone: d.clienteNovo.telefone, cpfCnpj: d.clienteNovo.cpf }).id;
      if (!clienteId || !cliente(clienteId)) erro('Escolha ou cadastre o cliente.');
    }
    const ap = d.aparelho || {};
    if (!String(ap.modelo || '').trim()) erro('Informe o modelo do aparelho.');
    if (!String(d.defeitoRelatado || '').trim() && !(d.defeitos || []).length) erro('Descreva o defeito relatado.');
    if (!d.tecnicoId || !usuario(d.tecnicoId)) erro('Escolha o técnico responsável.');
    let garantiaAte = null;
    if (d.garantiaDe) {
      const orig = os(d.garantiaDe);
      if (!orig || orig.status !== 'entregue') erro('A OS original precisa estar entregue.');
      if (!orig.garantiaAte || orig.garantiaAte < hoje()) erro(`A garantia da OS #${orig.num} acabou em ${F.data(orig.garantiaAte)}.`);
      clienteId = orig.clienteId;
    }
    const o = {
      id: uid('os'), num: S.seq.os++, token: F.token(), dt: agoraISO(), clienteId,
      aparelho: { marca: ap.marca || marcaDoModelo(ap.modelo), modelo: String(ap.modelo).trim(), cor: ap.cor || '', imei: String(ap.imei || '').replace(/\D/g, '') },
      senha: d.senha || '', padraoDesenho: d.padraoDesenho || '', defeitoRelatado: String(d.defeitoRelatado || '').trim(), defeitos: d.defeitos || [],
      checklistEntrada: d.checklistEntrada || {}, acessoriosDeixados: d.acessoriosDeixados || [], fotosEntrada: (d.fotosEntrada || []).slice(0, 4),
      tecnicoId: d.tecnicoId, atendenteId: U ? U.id : null, prioridade: d.prioridade === 'urgente' ? 'urgente' : 'normal',
      previsao: d.previsao || F.addDias(hoje(), 2), taxaDiagnostico: r2(d.taxaDiagnostico || 0),
      diagnostico: '', orcamento: null, aprovacao: null, status: 'analise', historico: [],
      pecasAguardando: [], garantiaDe: d.garantiaDe || null, garantiaAte: null, vendaId: null, entregueEm: null,
      interna: !!d.interna, internaAparelhoId: d.interna ? d.aparelhoId : null, semReparo: false, pecasBaixadas: false
    };
    if (garantiaAte) o.garantiaAte = garantiaAte;
    o.termoRisco = null;
    if (d.termoRisco) {
      const t = d.termoRisco, riscos = (t.riscos || []).filter(Boolean);
      if (!riscos.length && !String(t.obs || '').trim()) erro('Marque qual é o risco do reparo no termo de responsabilidade.');
      const tela = t.forma === 'tela';
      if (tela && !t.assinatura) erro('Peça para o cliente assinar o termo na tela.');
      o.termoRisco = { riscos, obs: String(t.obs || '').trim(), forma: tela ? 'tela' : 'papel', assinatura: tela ? t.assinatura : null,
        em: o.dt, usuarioId: U ? U.id : null, assinadoEm: tela ? o.dt : null, assinadoPor: tela ? (U ? U.id : null) : null, ocorrido: null };
    }
    o.historico.push({ dt: o.dt, de: null, para: 'analise', usuarioId: U ? U.id : null, obs: d.garantiaDe ? `Retorno em garantia da OS #${os(d.garantiaDe).num}` : d.interna ? 'OS interna de revisão' : 'OS aberta no balcão' });
    S.os.push(o);
    if (d.interna) {
      const a = aparelho(d.aparelhoId);
      if (a) a.historico.push({ dt: o.dt, txt: `OS interna #${o.num} aberta: ${o.defeitoRelatado || o.defeitos.join(', ')}` });
    }
    mudou(); return o;
  }
  // termo impresso: o atendente confirma que o cliente assinou o papel
  function confirmarTermoPapel(id) {
    const o = os(id); if (!o || !o.termoRisco) erro('Essa OS não tem termo de responsabilidade.');
    if (o.termoRisco.assinadoEm) return o;
    Object.assign(o.termoRisco, { assinadoEm: agoraISO(), assinadoPor: U ? U.id : null });
    mudou(); return o;
  }
  // o risco avisado aconteceu (ex.: a tela trincou ao desmontar): fica registrado e o dono é avisado
  function registrarRiscoOcorrido(id, obs) {
    const o = os(id); if (!o || !o.termoRisco) erro('Essa OS não tem termo de responsabilidade.');
    if (!String(obs || '').trim()) erro('Conte o que aconteceu.');
    o.termoRisco.ocorrido = { em: agoraISO(), obs: String(obs).trim(), usuarioId: U ? U.id : null };
    evento('risco', `OS #${o.num}: ${String(obs).trim()} (risco avisado no termo${o.termoRisco.assinadoEm ? ' assinado' : ''})`, o.id);
    mudou(); return o;
  }
  function editarOS(id, d) {
    const o = os(id); if (!o) erro('OS não encontrada.');
    ['tecnicoId', 'prioridade', 'previsao', 'diagnostico', 'senha', 'defeitoRelatado'].forEach(k => { if (d[k] != null) o[k] = d[k]; });
    mudou(); return o;
  }
  function salvarOrcamento(id, { itens, validadeDias, diagnostico }) {
    exigir('orcamento');
    const o = os(id); if (!o) erro('OS não encontrada.');
    if (!['analise', 'orcamento'].includes(o.status)) erro('O orçamento só pode ser alterado antes da aprovação.');
    itens = (itens || []).filter(i => i.desc || i.pecaId);
    if (!itens.length) erro('Adicione pelo menos uma peça ou mão de obra.');
    const zero = o.garantiaDe || o.interna;
    const lista = itens.map(i => {
      const p = i.tipo === 'peca' ? peca(i.pecaId) : null;
      if (i.tipo === 'peca' && !p) erro('Escolha a peça do estoque.');
      const qtd = Math.max(1, Math.round(i.qtd || 1));
      const valor = zero ? 0 : r2(i.valor);
      if (isNaN(valor) || valor < 0) erro('Confira os valores do orçamento.');
      return { tipo: i.tipo, pecaId: p ? p.id : null, desc: p ? p.nome : String(i.desc || 'Mão de obra').trim(), qtd, valor, custo: p ? p.custo : 0 };
    });
    const total = r2(lista.reduce((s, i) => s + i.valor * i.qtd, 0));
    o.orcamento = Object.assign(o.orcamento || {}, { itens: lista, total, validadeDias: Number(validadeDias) || 7 });
    if (diagnostico != null) o.diagnostico = diagnostico;
    mudou(); return o;
  }
  function enviarOrcamento(id) {
    const o = os(id); if (!o) erro('OS não encontrada.');
    if (!o.orcamento || !o.orcamento.itens.length) erro('Monte o orçamento antes de enviar.');
    if (o.status === 'analise') status(o, 'orcamento', 'Orçamento enviado ao cliente');
    o.orcamento.enviadoEm = agoraISO();
    if (!o.orcamento.linkToken) o.orcamento.linkToken = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
    o.aprovacao = { status: 'pendente', em: null, canal: null, motivoRecusa: '' };
    if (o.garantiaDe || o.interna) aprovar(o.id, 'balcao', true);
    mudou(); return o;
  }
  // Aprovação: se faltar peça, vai para "Aguardando peça"; senão, "Aprovado" (fila da bancada)
  function aprovar(id, canal, interno) {
    const o = os(id); if (!o) erro('OS não encontrada.');
    if (o.status !== 'orcamento') erro('Essa OS não está aguardando aprovação.');
    o.aprovacao = { status: 'aprovado', em: agoraISO(), canal: canal || 'balcao', motivoRecusa: '' };
    const pelo = doCliente(canal) ? 'cliente' : null;
    status(o, 'aprovado', interno ? 'Aprovado (sem custo para o cliente)' : `Orçamento aprovado (${CANAIS[canal] || canal})`, pelo);
    const faltam = o.orcamento.itens.filter(i => i.tipo === 'peca' && disponivel(i.pecaId) < i.qtd);
    if (faltam.length) {
      o.pecasAguardando = faltam.map(i => { const p = peca(i.pecaId), f = fornecedor(p.fornecedorId); return { pecaId: i.pecaId, desc: i.desc, pedidoEm: hoje(), previsao: F.addDias(hoje(), f ? f.prazoEntregaDias : 3) }; });
      status(o, 'aguardando_peca', 'Sem estoque: ' + faltam.map(i => i.desc).join(', '), pelo);
    }
    if (pelo) evento('aprovacao', `Cliente aprovou o orçamento da OS #${o.num} (${descOS(o)}) ${CANAIS[canal]}.`, o.id);
    mudou(); return o;
  }
  function recusar(id, motivo, canal) {
    const o = os(id); if (!o) erro('OS não encontrada.');
    if (o.status !== 'orcamento') erro('Essa OS não está aguardando aprovação.');
    o.aprovacao = { status: 'recusado', em: agoraISO(), canal: canal || 'balcao', motivoRecusa: motivo || '' };
    o.semReparo = true;
    const pelo = doCliente(canal) ? 'cliente' : null;
    status(o, 'pronto', 'Orçamento recusado' + (pelo ? ' ' + CANAIS[canal] : '') + (motivo ? ': ' + motivo : '') + ' · devolução sem reparo' + (o.taxaDiagnostico ? ` (taxa de diagnóstico ${F.moeda(o.taxaDiagnostico)})` : ''), pelo);
    if (pelo) evento('recusa', `Cliente recusou o orçamento da OS #${o.num} ${CANAIS[canal]}${motivo ? ': ' + motivo : ''}.`, o.id);
    mudou(); return o;
  }
  const osPorToken = t => S.os.find(o => o.orcamento && o.orcamento.linkToken === t);

  // ------------------------------------------------------------ área do cliente (acompanhamento público da OS)
  // Só abre com o token da OS ou com nº da OS + 4 últimos dígitos do telefone. 5 erros bloqueiam a busca por 5 minutos.
  const KEY_ACOMP = 'datacel-acompanhar', TENTATIVAS = 5, BLOQUEIO_MIN = 5;
  let acompMem = { erros: 0, ate: 0 };
  function lerAcomp() { try { return JSON.parse(localStorage.getItem(KEY_ACOMP)) || { erros: 0, ate: 0 }; } catch (e) { return acompMem; } }
  function gravarAcomp(x) { acompMem = x; try { localStorage.setItem(KEY_ACOMP, JSON.stringify(x)); } catch (e) { /* sem armazenamento */ } }
  const osAcompanhavel = o => !!o && !o.interna && !!o.clienteId;
  const osPorAcompanhar = t => { const o = t && S.os.find(x => x.token === t); return osAcompanhavel(o) ? o : null; };
  function bloqueioAcompanhar() { const x = lerAcomp(); return x.ate > Date.now() ? x.ate : 0; }
  function buscarAcompanhamento(num, fimTelefone) {
    const b = bloqueioAcompanhar();
    if (b) erro(`Muitas tentativas erradas. Tente de novo em ${Math.ceil((b - Date.now()) / 60000)} minuto(s).`);
    const n = String(num || '').replace(/\D/g, ''), f = String(fimTelefone || '').replace(/\D/g, '');
    if (!n || f.length !== 4) erro('Digite o número da OS e os 4 últimos dígitos do telefone.');
    const o = S.os.find(x => String(x.num) === n);
    const c = osAcompanhavel(o) && cliente(o.clienteId);
    if (!c || !c.telefone || c.telefone.slice(-4) !== f) {
      const x = lerAcomp(), erros = (x.ate ? 0 : x.erros) + 1;
      if (erros >= TENTATIVAS) { gravarAcomp({ erros: 0, ate: Date.now() + BLOQUEIO_MIN * 60000 }); erro(`OS não encontrada. Por segurança, a busca ficou bloqueada por ${BLOQUEIO_MIN} minutos.`); }
      gravarAcomp({ erros, ate: 0 });
      erro('OS não encontrada. Confira o número e o telefone.');
    }
    gravarAcomp({ erros: 0, ate: 0 });
    if (!o.token) { o.token = F.token(); salvar(); }
    return o;
  }
  const baseURL = () => location.href.split('#')[0];
  const linkAcompanhar = o => baseURL() + '#/acompanhar/' + o.token;

  function moverOS(id, para, obs) {
    exigir('moverOS');
    const o = os(id); if (!o) erro('OS não encontrada.');
    checarDono(o);
    if (o.status === para) return o;
    if (para === 'em_reparo') {
      const ok = ['aprovado', 'aguardando_peca'].includes(o.status) || (o.status === 'analise' && (o.garantiaDe || o.interna));
      if (!ok) erro(o.status === 'analise' ? 'Primeiro faça o orçamento e espere a aprovação do cliente.' : o.status === 'orcamento' ? 'O cliente ainda não aprovou o orçamento.' : 'Essa OS não pode voltar para o reparo.');
      if (o.status === 'analise') { if (!o.orcamento) o.orcamento = { itens: [], total: 0, validadeDias: 7 }; o.aprovacao = { status: 'aprovado', em: agoraISO(), canal: 'balcao', motivoRecusa: '' }; }
      const falta = (o.orcamento ? o.orcamento.itens : []).filter(i => i.tipo === 'peca' && disponivel(i.pecaId, o.id) < i.qtd);
      if (falta.length) erro(`Falta no estoque: ${falta.map(i => i.desc).join(', ')}. Deixe a OS em "Aguardando peça" e dê entrada quando chegar.`);
      o.pecasAguardando = [];
      status(o, 'em_reparo', obs || (o.orcamento && o.orcamento.itens.some(i => i.tipo === 'peca') ? 'Peças reservadas para o reparo' : ''));
    } else if (para === 'aguardando_peca') {
      if (!['aprovado', 'em_reparo'].includes(o.status)) erro('Só OS aprovadas podem aguardar peça.');
      status(o, 'aguardando_peca', obs || 'Aguardando peça');
    } else if (para === 'pronto') {
      if (o.status !== 'em_reparo') erro('Só OS em reparo podem ir para "Pronto".');
      concluirReparo(o, obs);
    } else if (para === 'analise') {
      if (o.status !== 'orcamento') erro('Essa OS não pode voltar para análise.');
      o.aprovacao = null;
      status(o, 'analise', obs || 'Orçamento em revisão');
    } else if (para === 'aprovado') {
      if (o.status !== 'orcamento') erro('Use "Aprovar" na OS para registrar a aprovação.');
      return aprovar(id, 'balcao');
    } else if (para === 'entregue') {
      erro('Para entregar, use "Entregar e receber": a OS vai para o caixa.');
    } else erro('Movimento não permitido.');
    mudou(); return o;
  }
  // Conclui o reparo: baixa as peças do estoque (saida_os). OS interna soma o custo ao aparelho e já é finalizada.
  function concluirReparo(o, obs) {
    (o.orcamento ? o.orcamento.itens : []).filter(i => i.tipo === 'peca').forEach(i => {
      const p = peca(i.pecaId); if (!p) return;
      p.qtd = Math.max(0, p.qtd - i.qtd);
      movimentar('saida_os', 'peca', p.id, -i.qtd, p.custo, 'OS #' + o.num);
      i.custo = p.custo;
    });
    o.pecasBaixadas = true;
    status(o, 'pronto', obs || 'Reparo concluído');
    if (o.interna) {
      const a = aparelho(o.internaAparelhoId), custo = custoPecasOS(o);
      if (a) {
        a.custoRevisao = r2((a.custoRevisao || 0) + custo);
        a.historico.push({ dt: agoraISO(), txt: `Revisão concluída na OS #${o.num}${custo ? ` (peças: ${F.moeda(custo)})` : ''}` });
      }
      o.entregueEm = agoraISO();
      status(o, 'entregue', 'Revisão interna concluída: aparelho liberado para venda');
    }
  }
  // Quando chega peça: OS em "Aguardando peça" que já podem ir para o reparo
  function osComPecaDisponivel() {
    return S.os.filter(o => o.status === 'aguardando_peca' && o.orcamento && o.orcamento.itens.filter(i => i.tipo === 'peca').every(i => disponivel(i.pecaId, o.id) >= i.qtd));
  }
  function historicoIMEI(imei) {
    const d = String(imei || '').replace(/\D/g, '');
    if (d.length < 6) return [];
    return S.os.filter(o => o.aparelho.imei && o.aparelho.imei === d).sort((a, b) => b.dt.localeCompare(a.dt));
  }

  // ------------------------------------------------------------ eventos (alertas que chegam no painel)
  function evento(tipo, txt, osId) { S.eventos.unshift({ id: uid('ev'), dt: agoraISO(), tipo, txt, osId: osId || null, lido: false }); S.eventos = S.eventos.slice(0, 40); }
  function marcarEventosLidos() { S.eventos.forEach(e => { e.lido = true; }); salvar(); }

  // ------------------------------------------------------------ mensagens de WhatsApp
  const MSG_PADRAO = {
    recebido: 'Olá, {cliente}! Recebemos seu {aparelho} na {loja}. Sua OS é a nº {os}. Assim que tivermos o orçamento, avisamos por aqui. Acompanhe o conserto: {acompanhar}',
    orcamento: 'Olá, {cliente}! O orçamento do seu {aparelho} (OS {os}) ficou em {valor}, com garantia de {garantia} dias. Para aprovar, é só acessar: {link} Acompanhe o conserto: {acompanhar}',
    aguardando_peca: 'Olá, {cliente}! Seu orçamento da OS {os} foi aprovado e a peça foi encomendada, com previsão para {previsao}. Avisamos assim que chegar.',
    pronto: 'Olá, {cliente}! Seu {aparelho} está pronto para retirada 🎉 Valor: {valor}. Te esperamos na {loja}! Detalhes e horário: {acompanhar}',
    entregue: 'Obrigado pela confiança, {cliente}! Seu serviço tem garantia de {garantia} dias. Qualquer coisa, é só chamar a {loja}.',
    lembrete: 'Olá, {cliente}! Seu {aparelho} (OS {os}) está pronto e te esperando aqui na {loja} desde {previsao}. Valor: {valor}. Podemos separar para hoje?'
  };
  const MSG_NOMES = { recebido: 'Recebido', orcamento: 'Orçamento', aguardando_peca: 'Aguardando peça', pronto: 'Pronto', entregue: 'Entregue', lembrete: 'Lembrete de retirada' };
  function linkAprovacao(o) { return baseURL() + '#aprovar/' + (o.orcamento && o.orcamento.linkToken || ''); }
  function msgOS(tipo, o) {
    const c = cliente(o.clienteId) || { nome: '' };
    const prev = tipo === 'aguardando_peca' && o.pecasAguardando.length ? o.pecasAguardando[0].previsao : tipo === 'lembrete' ? F.diaLocal(ultimaEntrada(o, 'pronto') || o.previsao) : o.previsao;
    const vars = {
      cliente: F.primeiro(c.nome), aparelho: descOS(o), os: o.num, valor: F.moeda(valorOS(o)), link: linkAprovacao(o), acompanhar: linkAcompanhar(o),
      previsao: F.data(prev), garantia: S.cfg.garantia.servicoDias, loja: S.cfg.loja.nome
    };
    return String(S.cfg.msgs[tipo] || MSG_PADRAO[tipo] || '').replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
  }
  function whatsOS(tipo, o) {
    const c = cliente(o.clienteId);
    if (tipo === 'orcamento' && o.status === 'orcamento') { o.orcamento.enviadoEm = agoraISO(); mudou(); }
    return c ? 'https://wa.me/55' + String(c.telefone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(msgOS(tipo, o)) : null;
  }

  // ------------------------------------------------------------ clientes
  function salvarCliente(d) {
    const nome = String(d.nome || '').trim(), tel = String(d.telefone || '').replace(/\D/g, ''), docu = String(d.cpfCnpj || '').replace(/\D/g, '');
    if (nome.length < 2) erro('Digite o nome do cliente.');
    if (tel && tel.length < 10) erro('Telefone com DDD, por favor (ex.: 24 99999-9999).');
    if (docu && ![11, 14].includes(docu.length)) erro('CPF com 11 dígitos ou CNPJ com 14.');
    const dupTel = tel && S.clientes.find(c => c.id !== d.id && c.telefone === tel);
    if (dupTel) erro(`Esse telefone já é do cliente ${dupTel.nome}.`);
    const dupDoc = docu && S.clientes.find(c => c.id !== d.id && c.cpfCnpj === docu);
    if (dupDoc) erro(`Esse CPF/CNPJ já é do cliente ${dupDoc.nome}.`);
    let c = d.id && cliente(d.id);
    const campos = { nome, telefone: tel, cpfCnpj: docu, email: d.email || '', endereco: d.endereco || '', nascimento: d.nascimento || '', obs: d.obs || '' };
    if (c) Object.assign(c, campos); else { c = Object.assign({ id: uid('cl'), criadoEm: hoje() }, campos); S.clientes.push(c); }
    mudou(); return c;
  }
  function buscarClientes(q, lim = 8) {
    const t = F.semAcento(String(q || '').trim()), dg = String(q || '').replace(/\D/g, '');
    if (!t) return [];
    return S.clientes.filter(c => F.semAcento(c.nome).includes(t) || (dg.length >= 3 && (c.telefone.includes(dg) || (c.cpfCnpj || '').includes(dg)))).slice(0, lim);
  }
  function statsCliente(id) {
    const vs = S.vendas.filter(v => v.clienteId === id && v.status === 'ok');
    const oss = S.os.filter(o => o.clienteId === id);
    const avs = S.avaliacoes.filter(a => a.clienteId === id);
    const H = hoje();
    const garantias = [];
    S.aparelhos.filter(a => a.status === 'vendido' && a.garantiaAte >= H && vs.some(v => v.id === a.vendaId)).forEach(a => garantias.push({ tipo: 'Aparelho', desc: descAparelho(a), ate: a.garantiaAte, ref: a.id }));
    oss.filter(o => o.status === 'entregue' && o.garantiaAte >= H).forEach(o => garantias.push({ tipo: 'Serviço', desc: `OS #${o.num} · ${descOS(o)}`, ate: o.garantiaAte, ref: o.id }));
    const datas = vs.map(v => v.dt).concat(oss.map(o => o.dt)).sort();
    return {
      total: r2(vs.reduce((s, v) => s + v.total, 0)), compras: vs.length, ultima: datas.length ? datas[datas.length - 1] : null,
      osAbertas: oss.filter(o => OS_ABERTAS.includes(o.status)).length, garantias,
      vendeuParaLoja: avs.filter(a => a.status === 'aceita').length, vendas: vs, oss, avs
    };
  }

  // ------------------------------------------------------------ seminovos: avaliação, revisão e venda
  const CHECK_AVAL = ['Tela (sem manchas/trincos, touch ok)', 'Câmeras', 'Face ID / biometria', 'Alto-falante', 'Microfone', 'Botões', 'Carregamento', 'Sinal / chip', 'Wi-Fi', 'Sem sinais de abertura ou umidade'];
  const CONDICOES = ['Excelente', 'Muito bom', 'Bom', 'Com marcas de uso'];
  const AP_ST = { em_revisao: 'Em revisão', a_venda: 'À venda', reservado: 'Reservado', vendido: 'Vendido', devolvido: 'Devolvido' };
  // Sugestão: preço médio de venda do modelo × fator de compra, menos um % por defeito e por bateria fraca
  function sugerirValor(ap, checklist) {
    const mod = F.semAcento(ap.modelo || '');
    const iguais = S.aparelhos.filter(a => F.semAcento(a.modelo) === mod && a.preco > 0 && (!ap.armazenamento || a.armazenamento === ap.armazenamento));
    const ref = MODELOS.find(m => F.semAcento(m[1]) === mod);
    const base = iguais.length ? iguais.reduce((s, a) => s + a.preco, 0) / iguais.length : ref ? ref[2] : 0;
    if (!base) return null;
    const cfg = S.cfg.avaliacao;
    const defeitos = Object.values((checklist && checklist.itens) || {}).filter(v => v === 'defeito').length;
    let fator = (100 - cfg.margemCompraPct) / 100;
    fator *= Math.max(0.2, 1 - defeitos * cfg.descontoDefeitoPct / 100);
    const bat = Number(checklist && checklist.bateria) || 100;
    if (bat < 80) fator *= 1 - cfg.descontoBateriaPct / 100;
    if (checklist && !checklist.caixa) fator *= 0.97;
    const meio = Math.round(base * fator / 10) * 10;
    return { base: r2(base), min: Math.round(meio * 0.92 / 10) * 10, max: Math.round(meio * 1.06 / 10) * 10, meio, defeitos, fonte: iguais.length ? `média de ${iguais.length} ${descAparelho({ modelo: ap.modelo })} no estoque` : 'tabela de referência' };
  }
  function salvarAvaliacao(d) {
    exigir('avaliar', 'Só o dono e a atendente podem comprar ou aceitar aparelhos.');
    let clienteId = d.clienteId;
    const ap = d.aparelho || {};
    if (!String(ap.modelo || '').trim()) erro('Informe o modelo do aparelho.');
    const ck = d.checklist || {};
    const status_ = d.status;
    if (status_ === 'aceita') {
      const c0 = clienteId && cliente(clienteId);
      if (!c0 && !(d.clienteNovo && String(d.clienteNovo.nome || '').trim())) erro('Informe quem está vendendo o aparelho.');
      const cpfInf = String((c0 ? (c0.cpfCnpj && c0.cpfCnpj.length === 11 ? c0.cpfCnpj : d.cpf) : d.clienteNovo.cpf) || '').replace(/\D/g, '');
      if (cpfInf.length !== 11) erro('O CPF do vendedor é obrigatório para comprar ou aceitar o aparelho.');
      if (String(ap.imei || '').replace(/\D/g, '').length !== 15) erro('Informe o IMEI 1 com 15 dígitos (disque *#06#).');
      if (!ck.imeiConferido) erro('Confira o IMEI (*#06#) com a caixa/nota antes de aceitar.');
      if (!ck.semRestricao) erro('Consulte se o IMEI tem restrição ou bloqueio antes de aceitar.');
      if (!ck.contaDesvinculada) erro('Bloqueado: o iCloud / conta Google precisa estar desvinculado para aceitar o aparelho.');
      if (!(d.valorFinal > 0)) erro('Informe o valor ofertado.');
      if (S.aparelhos.some(a => a.imei === String(ap.imei).replace(/\D/g, '') && a.status !== 'vendido')) erro('Esse IMEI já está no estoque.');
      if (d.tipo === 'compra' && d.pagamento === 'dinheiro' && !caixaAberto()) erro('Abra o caixa para pagar em dinheiro, ou pague por Pix.');
      if (c0) { if (!c0.cpfCnpj || c0.cpfCnpj.length !== 11) { if (S.clientes.some(x => x.id !== c0.id && x.cpfCnpj === cpfInf)) erro('Esse CPF já é de outro cliente.'); c0.cpfCnpj = cpfInf; } }
      else clienteId = salvarCliente({ nome: d.clienteNovo.nome, telefone: d.clienteNovo.telefone, cpfCnpj: cpfInf }).id;
    } else if (status_ === 'recusada') {
      if (!String(d.motivoRecusa || '').trim()) erro('Informe o motivo da recusa.');
    }
    if (!clienteId && d.clienteNovo && String(d.clienteNovo.nome || '').trim()) clienteId = salvarCliente({ nome: d.clienteNovo.nome, telefone: d.clienteNovo.telefone, cpfCnpj: d.clienteNovo.cpf }).id;
    const av = {
      id: uid('av'), num: S.seq.avaliacao++, dt: agoraISO(), clienteId: clienteId || null,
      aparelho: { marca: ap.marca || marcaDoModelo(ap.modelo), modelo: String(ap.modelo).trim(), armazenamento: ap.armazenamento || '', cor: ap.cor || '', imei: String(ap.imei || '').replace(/\D/g, ''), imei2: String(ap.imei2 || '').replace(/\D/g, '') },
      checklist: ck, bateria: Number(ck.bateria) || null, valorOfertado: r2(d.valorOfertado || d.valorFinal || 0), valorFinal: r2(d.valorFinal || 0),
      tipo: d.tipo === 'troca' ? 'troca' : 'compra', status: status_ || 'aberta', motivoRecusa: d.motivoRecusa || '', docFoto: d.docFoto || null,
      termoAceite: status_ === 'aceita', aparelhoId: null, vendaId: null, usuarioId: U ? U.id : null, pagamento: d.tipo === 'compra' ? (d.pagamento || 'pix') : null
    };
    S.avaliacoes.push(av);
    if (status_ === 'aceita') {
      const a = {
        id: uid('ap'), marca: av.aparelho.marca, modelo: av.aparelho.modelo, armazenamento: av.aparelho.armazenamento, cor: av.aparelho.cor,
        imei: av.aparelho.imei, imei2: av.aparelho.imei2, serie: '', bateriaSaude: av.bateria, condicao: d.condicao || 'Bom', ncm: '85171300',
        origem: av.tipo, origemRef: av.id, fornecedorId: null, clienteOrigemId: av.clienteId, custo: av.valorFinal, custoRevisao: 0, preco: 0, precoMinimo: 0,
        status: 'em_revisao', checklist: ck, fotos: [], entrada: hoje(), vendaId: null, garantiaAte: null, obs: '',
        historico: [{ dt: av.dt, txt: `${av.tipo === 'troca' ? 'Recebido na troca' : 'Comprado'} de ${nomeCliente(av.clienteId)} por ${F.moeda(av.valorFinal)} (avaliação #${av.num})` }]
      };
      S.aparelhos.push(a); av.aparelhoId = a.id;
      if (av.tipo === 'compra') {
        if (av.pagamento === 'dinheiro') { const cx = caixaAberto(); cx.sangrias.push({ dt: av.dt, valor: av.valorFinal, motivo: `Compra de seminovo · ${descAparelho(a)} (aval. #${av.num})`, usuarioId: U ? U.id : null, tipo: 'compra_seminovo' }); }
      }
    }
    mudou(); return av;
  }
  function colocarAVenda(id, { preco, precoMinimo, condicao, bateriaSaude, fotos, obs }) {
    const a = aparelho(id); if (!a) erro('Aparelho não encontrado.');
    if (!['em_revisao', 'a_venda', 'reservado'].includes(a.status)) erro('Esse aparelho não está disponível.');
    if (!(preco > 0)) erro('Informe o preço de venda.');
    const pendente = S.os.find(o => o.interna && o.internaAparelhoId === id && OS_ABERTAS.includes(o.status));
    if (pendente) erro(`A OS interna #${pendente.num} ainda está aberta. Conclua a revisão antes.`);
    const custoTotal = (a.custo || 0) + (a.custoRevisao || 0);
    if (precoMinimo && precoMinimo > preco) erro('O preço mínimo não pode ser maior que o de venda.');
    const antes = a.preco;
    a.preco = r2(preco);
    if (pode('custo')) a.precoMinimo = r2(precoMinimo || Math.max(custoTotal * 1.1, preco * 0.9));
    if (condicao) a.condicao = condicao;
    if (bateriaSaude) a.bateriaSaude = Number(bateriaSaude);
    if (fotos) a.fotos = fotos.slice(0, 4);
    if (obs != null) a.obs = obs;
    if (a.status === 'em_revisao') { a.status = 'a_venda'; a.aVendaEm = hoje(); a.historico.push({ dt: agoraISO(), txt: `Colocado à venda por ${F.moeda(a.preco)}` }); }
    else if (antes !== a.preco) a.historico.push({ dt: agoraISO(), txt: `Preço alterado de ${F.moeda(antes)} para ${F.moeda(a.preco)}` });
    mudou(); return a;
  }
  function salvarAparelho(d) {
    exigir('estoqueEditar', 'Só o dono pode cadastrar aparelhos de fornecedor.');
    if (!String(d.modelo || '').trim()) erro('Informe o modelo.');
    const imei = String(d.imei || '').replace(/\D/g, '');
    if (imei.length !== 15) erro('IMEI com 15 dígitos.');
    if (S.aparelhos.some(a => a.imei === imei && a.id !== d.id)) erro('Esse IMEI já está cadastrado.');
    if (!(d.custo > 0)) erro('Informe o custo.');
    const a = {
      id: uid('ap'), marca: d.marca || marcaDoModelo(d.modelo), modelo: d.modelo.trim(), armazenamento: d.armazenamento || '', cor: d.cor || '', imei, imei2: '', serie: '',
      bateriaSaude: Number(d.bateriaSaude) || 100, condicao: d.condicao || 'Excelente', ncm: '85171300', origem: 'fornecedor', origemRef: null, fornecedorId: d.fornecedorId || null,
      clienteOrigemId: null, custo: r2(d.custo), custoRevisao: 0, preco: r2(d.preco || 0), precoMinimo: r2(d.precoMinimo || 0),
      status: d.preco > 0 ? 'a_venda' : 'em_revisao', checklist: {}, fotos: [], entrada: hoje(), aVendaEm: d.preco > 0 ? hoje() : null, vendaId: null, garantiaAte: null, obs: '',
      historico: [{ dt: agoraISO(), txt: `Entrada do fornecedor ${fornecedor(d.fornecedorId) ? fornecedor(d.fornecedorId).nome : ''} por ${F.moeda(d.custo)}` }]
    };
    S.aparelhos.push(a);
    movimentar('entrada', 'aparelho', a.id, 1, a.custo, 'Entrada de aparelho');
    mudou(); return a;
  }
  const diasNaLoja = a => F.diasEntre(a.entrada, a.status === 'vendido' && a.vendaId && venda(a.vendaId) ? F.diaLocal(venda(a.vendaId).dt) : hoje());
  const diasAVenda = a => F.diasEntre(a.aVendaEm || a.entrada, hoje());
  const custoTotalAparelho = a => r2((a.custo || 0) + (a.custoRevisao || 0));
  function buscarAparelhoIMEI(imei) { const d = String(imei).replace(/\D/g, ''); return S.aparelhos.find(a => a.imei === d || a.imei2 === d); }

  // ------------------------------------------------------------ caixa
  const caixaAberto = () => S.caixas.find(c => !c.fechadoEm);
  function abrirCaixa(valorInicial) {
    exigir('caixa');
    if (caixaAberto()) erro('Já existe um caixa aberto.');
    if (isNaN(valorInicial) || valorInicial < 0) erro('Informe o valor inicial (troco).');
    const c = { id: uid('cx'), abertoEm: agoraISO(), abertoPor: U.id, valorInicial: r2(valorInicial), sangrias: [], suprimentos: [], fechadoEm: null, fechadoPor: null, contado: null, esperado: null, diferenca: null };
    S.caixas.push(c); mudou(); return c;
  }
  function movCaixa(tipo, valor, motivo) {
    exigir('caixa');
    const c = caixaAberto(); if (!c) erro('Abra o caixa primeiro.');
    if (!(valor > 0)) erro('Informe o valor.');
    if (!String(motivo || '').trim()) erro('Informe o motivo.');
    if (tipo === 'sangria' && valor > resumoCaixa(c).esperadoDinheiro + 0.001) erro('A sangria é maior que o dinheiro na gaveta.');
    c[tipo === 'sangria' ? 'sangrias' : 'suprimentos'].push({ dt: agoraISO(), valor: r2(valor), motivo: motivo.trim(), usuarioId: U.id, tipo });
    mudou(); return c;
  }
  function resumoCaixa(c) {
    const vs = S.vendas.filter(v => v.caixaId === c.id && v.status === 'ok');
    const porForma = { dinheiro: 0, pix: 0, debito: 0, credito: 0 };
    vs.forEach(v => v.pagamentos.forEach(p => { porForma[p.forma] = r2((porForma[p.forma] || 0) + p.valor); }));
    const sang = c.sangrias.filter(s => s.tipo !== 'compra_seminovo').reduce((s, x) => s + x.valor, 0);
    const compras = c.sangrias.filter(s => s.tipo === 'compra_seminovo').reduce((s, x) => s + x.valor, 0);
    const sup = c.suprimentos.reduce((s, x) => s + x.valor, 0);
    const esperadoDinheiro = r2(c.valorInicial + porForma.dinheiro + sup - sang - compras);
    return { vendas: vs, n: vs.length, total: r2(vs.reduce((s, v) => s + v.total - (v.trocaAbatimento ? v.trocaAbatimento.valor : 0), 0)), porForma, sangrias: r2(sang), compras: r2(compras), suprimentos: r2(sup), esperadoDinheiro };
  }
  function fecharCaixa(contadoDinheiro, obs) {
    exigir('caixa');
    const c = caixaAberto(); if (!c) erro('Não há caixa aberto.');
    if (isNaN(contadoDinheiro) || contadoDinheiro < 0) erro('Conte o dinheiro da gaveta e informe o valor.');
    const r = resumoCaixa(c);
    Object.assign(c, { fechadoEm: agoraISO(), fechadoPor: U.id, contado: { dinheiro: r2(contadoDinheiro) }, esperado: Object.assign({}, r.porForma, { dinheiroGaveta: r.esperadoDinheiro }), diferenca: r2(contadoDinheiro - r.esperadoDinheiro), obs: obs || '' });
    mudou(); return c;
  }

  // ------------------------------------------------------------ vendas (PDV)
  const AREA = { aparelho: 'aparelhos', acessorio: 'acessorios', peca: 'assistencia', servico: 'assistencia', os: 'assistencia' };
  const AREAS = { aparelhos: 'Aparelhos', assistencia: 'Assistência', acessorios: 'Acessórios' };
  function taxaPct(forma, parcelas) {
    const t = S.cfg.taxas;
    if (forma === 'credito') return parcelas > 1 ? (t.parcelado[parcelas] || 0) : t.credito;
    return t[forma] || 0;
  }
  function limiteDesconto() { return S.cfg.limiteDescontoAtendente; }
  function finalizarVenda(d) {
    exigir('vender', 'Seu perfil não faz vendas.');
    const cx = caixaAberto(); if (!cx) erro('Abra o caixa antes de vender.');
    const itens = d.itens || [];
    if (!itens.length) erro('O carrinho está vazio.');
    const linhas = itens.map(i => {
      const qtd = Math.max(1, Math.round(i.qtd || 1)), preco = r2(i.preco), desconto = r2(i.desconto || 0);
      if (isNaN(preco) || preco < 0) erro('Confira o preço de ' + i.desc + '.');
      let custo = 0, desc = i.desc;
      if (i.tipo === 'aparelho') {
        const a = aparelho(i.ref); if (!a || !['a_venda', 'reservado'].includes(a.status)) erro('Aparelho indisponível: ' + i.desc);
        custo = custoTotalAparelho(a); desc = descAparelho(a) + ' · ' + a.cor;
      } else if (i.tipo === 'acessorio') {
        const a = acessorio(i.ref); if (!a) erro('Acessório não encontrado.');
        const noCarrinho = itens.filter(x => x.tipo === 'acessorio' && x.ref === i.ref).reduce((s, x) => s + (x.qtd || 1), 0);
        if (noCarrinho > a.qtd) erro(`Só há ${a.qtd} unidade(s) de ${a.nome} no estoque.`);
        custo = a.custo * qtd;
      } else if (i.tipo === 'peca') {
        const p = peca(i.ref); if (!p) erro('Peça não encontrada.');
        if (disponivel(p.id) < qtd) erro(`Só há ${disponivel(p.id)} unidade(s) livres de ${p.nome}.`);
        custo = p.custo * qtd;
      } else if (i.tipo === 'os') {
        const o = os(i.ref); if (!o || o.status !== 'pronto') erro('A OS precisa estar pronta para retirada.');
        custo = custoPecasOS(o);
      }
      return { tipo: i.tipo, ref: i.ref || null, desc, qtd, preco, custo: r2(custo), desconto, area: AREA[i.tipo] };
    });
    const subtotal = r2(linhas.reduce((s, l) => s + l.preco * l.qtd, 0));
    const descontoItens = r2(linhas.reduce((s, l) => s + l.desconto, 0));
    const descontoTotal = r2(d.descontoTotal || 0);
    const desconto = r2(descontoItens + descontoTotal);
    if (desconto < 0 || desconto > subtotal) erro('O desconto é maior que a venda.');
    const pctDesc = subtotal ? desconto / subtotal * 100 : 0;
    if (pctDesc > limiteDesconto() + 0.001 && !pode('descontoLivre') && !d.autorizadoPor) erro(`Desconto de ${F.pct(pctDesc)} passa do limite de ${limiteDesconto()}%. Peça o PIN do dono.`);
    const total = r2(subtotal - desconto);
    let troca = null;
    if (d.troca && d.troca.avaliacaoId) {
      const av = avaliacao(d.troca.avaliacaoId);
      if (!av || av.status !== 'aceita' || av.tipo !== 'troca' || av.vendaId) erro('Crédito de troca inválido.');
      troca = { avaliacaoId: av.id, valor: av.valorFinal };
      if (troca.valor > total + 0.001) erro('O crédito da troca é maior que a venda. Adicione itens ou ajuste o valor da avaliação.');
    }
    const aPagar = r2(total - (troca ? troca.valor : 0));
    const pags = (d.pagamentos || []).filter(p => p.valor > 0).map(p => {
      if (!F.FORMAS[p.forma]) erro('Forma de pagamento inválida.');
      const parcelas = p.forma === 'credito' ? Math.max(1, Math.min(12, Number(p.parcelas) || 1)) : 1;
      const tx = taxaPct(p.forma, parcelas);
      return { forma: p.forma, valor: r2(p.valor), parcelas, taxaPct: tx, taxaValor: r2(p.valor * tx / 100) };
    });
    const pago = r2(pags.reduce((s, p) => s + p.valor, 0));
    let troco = 0;
    if (pago < aPagar - 0.009) erro(`Faltam ${F.moeda(aPagar - pago)} para fechar o pagamento.`);
    if (pago > aPagar + 0.009) {
      const din = pags.find(p => p.forma === 'dinheiro');
      troco = r2(pago - aPagar);
      if (!din || din.valor < troco) erro('O valor pago passa do total. Só dá troco no dinheiro.');
      din.valor = r2(din.valor - troco); din.taxaValor = 0;
    }
    if (!aPagar && !pags.length) pags.push({ forma: 'dinheiro', valor: 0, parcelas: 1, taxaPct: 0, taxaValor: 0 });
    const temAparelho = linhas.some(l => l.tipo === 'aparelho');
    let clienteId = d.clienteId || null;
    const osItem = linhas.find(l => l.tipo === 'os');
    if (!clienteId && osItem) clienteId = os(osItem.ref).clienteId;
    if (temAparelho && !clienteId) erro('Informe o cliente: a venda de aparelho precisa dele para a garantia.');
    const vendedorId = pode('custo') && d.vendedorId ? d.vendedorId : U.id;
    const vend = usuario(vendedorId);
    const comissao = regrasComissao(linhas, subtotal, total, vend);
    const v = {
      id: uid('vd'), num: S.seq.venda++, dt: agoraISO(), clienteId, clienteDoc: String(d.clienteDoc || (cliente(clienteId) || {}).cpfCnpj || '').replace(/\D/g, ''),
      itens: linhas, subtotal, desconto, trocaAbatimento: troca, total, pagamentos: pags, troco, vendedorId, comissao,
      caixaId: cx.id, status: 'ok', canceladaPor: null, motivoCancelamento: '', autorizadoPor: d.autorizadoPor || null, fiscal: { notas: [] }
    };
    // baixa de estoque, garantia, OS entregue
    const H = hoje();
    linhas.forEach(l => {
      if (l.tipo === 'aparelho') {
        const a = aparelho(l.ref);
        Object.assign(a, { status: 'vendido', vendaId: v.id, garantiaAte: F.addDias(H, S.cfg.garantia.aparelhoDias) });
        a.historico.push({ dt: v.dt, txt: `Vendido para ${nomeCliente(clienteId)} por ${F.moeda(l.preco - l.desconto)} (venda #${v.num})` });
        movimentar('saida_venda', 'aparelho', a.id, -1, a.custo, 'Venda #' + v.num);
      } else if (l.tipo === 'acessorio') {
        const a = acessorio(l.ref); a.qtd -= l.qtd; movimentar('saida_venda', 'acessorio', a.id, -l.qtd, a.custo, 'Venda #' + v.num);
      } else if (l.tipo === 'peca') {
        const p = peca(l.ref); p.qtd -= l.qtd; movimentar('saida_venda', 'peca', p.id, -l.qtd, p.custo, 'Venda #' + v.num);
      } else if (l.tipo === 'os') {
        const o = os(l.ref);
        o.vendaId = v.id; o.entregueEm = v.dt;
        if (!o.semReparo) o.garantiaAte = F.addDias(H, S.cfg.garantia.servicoDias);
        status(o, 'entregue', o.semReparo ? 'Devolvido sem reparo' : `Entregue e recebido (venda #${v.num})`);
      }
    });
    if (troca) { const av = avaliacao(troca.avaliacaoId); av.vendaId = v.id; const a = aparelho(av.aparelhoId); if (a) a.historico.push({ dt: v.dt, txt: `Crédito de troca usado na venda #${v.num}` }); }
    S.vendas.push(v); mudou(); return v;
  }
  function cancelarVenda(id, motivo, autorizadoPor) {
    if (!pode('cancelarVenda') && !autorizadoPor) erro('Só o dono pode cancelar uma venda.');
    const v = venda(id); if (!v) erro('Venda não encontrada.');
    if (v.status === 'cancelada') erro('Essa venda já foi cancelada.');
    if (!String(motivo || '').trim()) erro('Informe o motivo do cancelamento.');
    v.itens.forEach(l => {
      if (l.tipo === 'aparelho') { const a = aparelho(l.ref); if (a) { Object.assign(a, { status: 'a_venda', vendaId: null, garantiaAte: null }); a.historico.push({ dt: agoraISO(), txt: `Venda #${v.num} cancelada: voltou para o estoque` }); movimentar('entrada', 'aparelho', a.id, 1, a.custo, 'Estorno venda #' + v.num); } }
      if (l.tipo === 'acessorio') { const a = acessorio(l.ref); if (a) { a.qtd += l.qtd; movimentar('entrada', 'acessorio', a.id, l.qtd, a.custo, 'Estorno venda #' + v.num); } }
      if (l.tipo === 'peca') { const p = peca(l.ref); if (p) { p.qtd += l.qtd; movimentar('entrada', 'peca', p.id, l.qtd, p.custo, 'Estorno venda #' + v.num); } }
      if (l.tipo === 'os') { const o = os(l.ref); if (o) { o.vendaId = null; o.entregueEm = null; o.garantiaAte = null; status(o, 'pronto', `Venda #${v.num} cancelada`); } }
    });
    if (v.trocaAbatimento) { const av = avaliacao(v.trocaAbatimento.avaliacaoId); if (av) av.vendaId = null; }
    (v.fiscal.notas || []).forEach(nid => { const n = nota(nid); if (n && n.status === 'emitida') n.status = 'cancelada'; });
    Object.assign(v, { status: 'cancelada', canceladaPor: autorizadoPor || U.id, motivoCancelamento: motivo.trim(), canceladaEm: agoraISO() });
    mudou(); return v;
  }
  const vendasOk = (de, ate) => S.vendas.filter(v => v.status === 'ok' && (!de || F.diaLocal(v.dt) >= de) && (!ate || F.diaLocal(v.dt) <= ate));
  // Valor líquido de cada linha depois do desconto geral (rateado)
  function linhasLiquidas(v) {
    const descGeral = r2(v.desconto - v.itens.reduce((s, l) => s + l.desconto, 0));
    const base = v.itens.reduce((s, l) => s + l.preco * l.qtd - l.desconto, 0) || 1;
    return v.itens.map(l => { const bruto = l.preco * l.qtd - l.desconto; return Object.assign({}, l, { liquido: r2(bruto - descGeral * bruto / base) }); });
  }

  // ------------------------------------------------------------ estoque: entrada, ajuste, cotação, RMA
  function salvarPeca(d) {
    exigir('estoqueEditar');
    if (!String(d.nome || '').trim()) erro('Dê um nome à peça.');
    let p = d.id && peca(d.id);
    const campos = { nome: d.nome.trim(), categoria: d.categoria || 'Outro', compativel: String(d.compativel || '').split(',').map(s => s.trim()).filter(Boolean),
      qualidade: d.qualidade || 'Premium', fornecedorId: d.fornecedorId || null, minimo: Math.max(0, Math.round(d.minimo || 0)), custo: r2(d.custo || 0),
      precoSugerido: r2(d.precoSugerido || 0), localizacao: d.localizacao || '', ncm: d.ncm || '85177099' };
    if (p) Object.assign(p, campos); else { p = Object.assign({ id: uid('pc'), qtd: 0 }, campos); S.pecas.push(p); }
    mudou(); return p;
  }
  function salvarAcessorio(d) {
    exigir('estoqueEditar');
    if (!String(d.nome || '').trim()) erro('Dê um nome ao acessório.');
    if (!(d.preco > 0)) erro('Informe o preço de venda.');
    const cod = String(d.codigoBarras || '').replace(/\D/g, '');
    if (cod && S.acessorios.some(a => a.codigoBarras === cod && a.id !== d.id)) erro('Esse código de barras já está cadastrado.');
    let a = d.id && acessorio(d.id);
    const campos = { nome: d.nome.trim(), categoria: d.categoria || 'Outros', codigoBarras: cod, ncm: d.ncm || '', minimo: Math.max(0, Math.round(d.minimo || 0)), custo: r2(d.custo || 0), preco: r2(d.preco), fornecedorId: d.fornecedorId || null };
    if (a) Object.assign(a, campos); else { a = Object.assign({ id: uid('ac'), qtd: 0 }, campos); S.acessorios.push(a); }
    mudou(); return a;
  }
  function entradaMercadoria({ fornecedorId, itens, gerarConta, vencimento, formaPagamento }) {
    exigir('estoqueEditar', 'Só o dono dá entrada de mercadoria.');
    const f = fornecedor(fornecedorId); if (!f) erro('Escolha o fornecedor.');
    itens = (itens || []).filter(i => i.itemId && i.qtd > 0);
    if (!itens.length) erro('Adicione pelo menos um item com quantidade.');
    let total = 0;
    itens.forEach(i => {
      const it = itemEstoque(i.itemTipo, i.itemId); if (!it) erro('Item não encontrado.');
      const qtd = Math.round(i.qtd), custo = isNaN(i.custo) || i.custo == null ? it.custo : r2(i.custo);
      it.qtd += qtd; it.custo = custo;
      movimentar('entrada', i.itemTipo, it.id, qtd, custo, 'Entrada · ' + f.nome);
      total += qtd * custo;
    });
    let ct = null;
    if (gerarConta) {
      ct = { id: uid('cp'), desc: `Compra de mercadoria · ${f.nome}`, categoria: 'Fornecedor', fornecedorId: f.id, valor: r2(total), vencimento: vencimento || hoje(),
        pagoEm: gerarConta === 'avista' ? hoje() : null, formaPagamento: gerarConta === 'avista' ? (formaPagamento || 'pix') : null, recorrente: 'nao', obs: '' };
      S.contasPagar.push(ct);
    }
    mudou();
    return { total: r2(total), conta: ct, liberadas: osComPecaDisponivel() };
  }
  function ajustarEstoque(itemTipo, itemId, novaQtd, motivo) {
    exigir('estoqueEditar', 'Só o dono pode ajustar o estoque.');
    const it = itemEstoque(itemTipo, itemId); if (!it) erro('Item não encontrado.');
    if (isNaN(novaQtd) || novaQtd < 0) erro('Informe a quantidade contada.');
    if (!String(motivo || '').trim()) erro('Informe o motivo do ajuste.');
    const dif = Math.round(novaQtd) - it.qtd;
    if (!dif) erro('A quantidade é a mesma do sistema.');
    it.qtd = Math.round(novaQtd);
    movimentar('ajuste', itemTipo, itemId, dif, it.custo, motivo.trim());
    mudou(); return it;
  }
  const movimentosItem = (tipo, id) => S.movEstoque.filter(m => m.itemTipo === tipo && m.itemId === id).sort((a, b) => b.dt.localeCompare(a.dt));
  function abaixoMinimo() {
    const out = [];
    S.pecas.forEach(p => { const d = disponivel(p.id); if (d < p.minimo) out.push({ itemTipo: 'peca', item: p, atual: d, giro: giro30('peca', p.id) }); });
    S.acessorios.forEach(a => { if (a.qtd < a.minimo) out.push({ itemTipo: 'acessorio', item: a, atual: a.qtd, giro: giro30('acessorio', a.id) }); });
    return out.sort((a, b) => b.giro - a.giro);
  }
  // Lista de cotação: abaixo do mínimo + peças que as OS estão esperando; agrupada por fornecedor
  function listaCotacao(filtroIds) {
    const itens = abaixoMinimo().filter(x => !filtroIds || filtroIds.includes(x.item.id));
    const map = new Map();
    itens.forEach(x => {
      const sug = Math.max(1, x.item.minimo * 2 - x.atual);
      map.set(x.item.id, { itemTipo: x.itemTipo, item: x.item, atual: x.atual, minimo: x.item.minimo, giro: x.giro, qtd: sug, os: [] });
    });
    if (!filtroIds) S.os.filter(o => o.status === 'aguardando_peca').forEach(o => o.pecasAguardando.forEach(pa => {
      const p = peca(pa.pecaId); if (!p) return;
      const e = map.get(p.id) || { itemTipo: 'peca', item: p, atual: disponivel(p.id), minimo: p.minimo, giro: giro30('peca', p.id), qtd: 0, os: [] };
      e.os.push(o.num); e.qtd = Math.max(e.qtd, 1 + e.os.length - Math.max(0, e.atual)); map.set(p.id, e);
    }));
    const grupos = {};
    map.forEach(e => { const fid = e.item.fornecedorId || 'sem'; (grupos[fid] = grupos[fid] || { fornecedor: fornecedor(fid) || { id: 'sem', nome: 'Sem fornecedor', telefone: '' }, itens: [] }).itens.push(e); });
    return Object.values(grupos);
  }
  function textoCotacao(g) {
    return `Olá, ${g.fornecedor.contato || g.fornecedor.nome}! Aqui é da ${S.cfg.loja.nome}. Pode me passar cotação e prazo destes itens?\n\n` +
      g.itens.map(e => `• ${e.qtd}x ${e.item.nome}${e.item.qualidade ? ' (' + e.item.qualidade + ')' : ''}`).join('\n') + '\n\nObrigado!';
  }
  function salvarFornecedor(d) {
    exigir('estoqueEditar');
    if (!String(d.nome || '').trim()) erro('Informe o nome do fornecedor.');
    let f = d.id && fornecedor(d.id);
    const campos = { nome: d.nome.trim(), contato: d.contato || '', telefone: String(d.telefone || '').replace(/\D/g, ''), cnpj: String(d.cnpj || '').replace(/\D/g, ''), prazoEntregaDias: Math.max(0, Math.round(d.prazoEntregaDias || 0)), obs: d.obs || '' };
    if (f) Object.assign(f, campos); else { f = Object.assign({ id: uid('fn') }, campos); S.fornecedores.push(f); }
    mudou(); return f;
  }
  function indicadoresFornecedor(fid, mes) {
    mes = mes || hoje().slice(0, 7);
    const doF = (tipo, id) => { const it = itemEstoque(tipo, id); return it && it.fornecedorId === fid; };
    const ent = S.movEstoque.filter(m => m.tipo === 'entrada' && m.itemTipo !== 'aparelho' && doF(m.itemTipo, m.itemId));
    const entMes = ent.filter(m => m.dt.slice(0, 7) === mes);
    const rmaMes = S.rma.filter(r => r.fornecedorId === fid && r.dt.slice(0, 7) === mes);
    const qtdMes = entMes.reduce((s, m) => s + m.qtd, 0);
    const qtdRma = rmaMes.reduce((s, r) => s + r.qtd, 0);
    // % de RMA em telas (para o alerta)
    const telasEnt = entMes.filter(m => m.itemTipo === 'peca' && (peca(m.itemId) || {}).categoria === 'Tela').reduce((s, m) => s + m.qtd, 0);
    const telasRma = rmaMes.filter(r => (peca(r.pecaId) || {}).categoria === 'Tela').reduce((s, r) => s + r.qtd, 0);
    return { itens: ent.reduce((s, m) => s + m.qtd, 0), qtdMes, valorMes: r2(entMes.reduce((s, m) => s + m.qtd * m.custo, 0)),
      rmaPct: qtdMes ? qtdRma / qtdMes * 100 : 0, rmaQtd: qtdRma, rmaTelasPct: telasEnt ? telasRma / telasEnt * 100 : 0 };
  }
  const RMA_ST = { aberto: 'Aberto', enviado: 'Enviado', trocado: 'Trocado', reembolsado: 'Reembolsado', negado: 'Negado' };
  function abrirRMA({ pecaId, qtd, motivo, osId, fornecedorId, doEstoque }) {
    const p = peca(pecaId); if (!p) erro('Escolha a peça.');
    qtd = Math.round(qtd || 1); if (qtd < 1) erro('Quantidade inválida.');
    if (!String(motivo || '').trim()) erro('Descreva o defeito da peça.');
    if (doEstoque) { if (p.qtd < qtd) erro('Não há essa quantidade no estoque.'); p.qtd -= qtd; }
    const r = { id: uid('rm'), num: S.rma.length + 1, pecaId, fornecedorId: fornecedorId || p.fornecedorId, qtd, motivo: motivo.trim(), osId: osId || null, status: 'aberto', dt: agoraISO(), resolvidoEm: null, valor: r2(p.custo * qtd), doEstoque: !!doEstoque, historico: [{ dt: agoraISO(), para: 'aberto', usuarioId: U ? U.id : null }] };
    S.rma.push(r);
    movimentar('devolucao_rma', 'peca', p.id, doEstoque ? -qtd : 0, p.custo, 'RMA #' + r.num + (osId ? ' · OS #' + os(osId).num : ''));
    mudou(); return r;
  }
  function moverRMA(id, para) {
    const r = S.rma.find(x => x.id === id); if (!r) erro('RMA não encontrada.');
    const ok = { aberto: ['enviado'], enviado: ['trocado', 'reembolsado', 'negado'] };
    if (!(ok[r.status] || []).includes(para)) erro('Mudança de status não permitida.');
    r.status = para; r.historico.push({ dt: agoraISO(), para, usuarioId: U ? U.id : null });
    if (['trocado', 'reembolsado', 'negado'].includes(para)) r.resolvidoEm = agoraISO();
    const p = peca(r.pecaId);
    if (para === 'trocado' && p) { p.qtd += r.qtd; movimentar('entrada', 'peca', p.id, r.qtd, p.custo, 'RMA #' + r.num + ' trocada pelo fornecedor'); }
    if (para === 'reembolsado') r.reembolsadoEm = hoje();
    mudou(); return { r, liberadas: para === 'trocado' ? osComPecaDisponivel() : [] };
  }

  // ------------------------------------------------------------ contas a pagar e comissões
  const CAT_CONTA = ['Fornecedor', 'Aluguel', 'Energia', 'Internet', 'Salários', 'Impostos', 'Outros'];
  function salvarConta(d) {
    exigir('financeiro');
    if (!String(d.desc || '').trim()) erro('Descreva a conta.');
    if (!(d.valor > 0)) erro('Informe o valor.');
    if (!d.vencimento) erro('Informe o vencimento.');
    let c = d.id && conta(d.id);
    const campos = { desc: d.desc.trim(), categoria: CAT_CONTA.includes(d.categoria) ? d.categoria : 'Outros', fornecedorId: d.fornecedorId || null, valor: r2(d.valor), vencimento: d.vencimento, recorrente: d.recorrente === 'mensal' ? 'mensal' : 'nao', obs: d.obs || '' };
    if (c) Object.assign(c, campos); else { c = Object.assign({ id: uid('cp'), pagoEm: null, formaPagamento: null }, campos); S.contasPagar.push(c); }
    mudou(); return c;
  }
  function pagarConta(id, { data, forma }) {
    exigir('financeiro');
    const c = conta(id); if (!c) erro('Conta não encontrada.');
    if (c.pagoEm) erro('Essa conta já foi paga.');
    c.pagoEm = data || hoje(); c.formaPagamento = forma || 'pix';
    if (c.recorrente === 'mensal' && !S.contasPagar.some(x => x.desc === c.desc && x.vencimento === F.addMeses(c.vencimento, 1))) {
      S.contasPagar.push(Object.assign({}, c, { id: uid('cp'), vencimento: F.addMeses(c.vencimento, 1), pagoEm: null, formaPagamento: null }));
    }
    mudou(); return c;
  }
  function excluirConta(id) { exigir('financeiro'); S.contasPagar = S.contasPagar.filter(c => c.id !== id); mudou(); }
  function situacaoConta(c) { if (c.pagoEm) return 'paga'; if (c.vencimento < hoje()) return 'vencida'; if (c.vencimento === hoje()) return 'vence_hoje'; return 'a_vencer'; }
  // Regras de comissão de uma venda:
  // - venda: % do vendedor sobre aparelhos, acessórios e peças (a OS tem regra própria)
  // - serviço: % do técnico sobre a mão de obra da OS
  // - OS: % de quem abriu a OS no balcão sobre o valor da OS (não vale para garantia nem devolução sem reparo)
  function regrasComissao(linhas, subtotal, total, vend) {
    const out = [], parte = l => subtotal ? r2(total * (l.preco * l.qtd) / subtotal) : 0;
    const baseVenda = r2(linhas.filter(l => l.tipo !== 'os').reduce((s, l) => s + parte(l), 0));
    if (vend && vend.comissaoVendaPct > 0 && baseVenda > 0) out.push({ usuarioId: vend.id, base: baseVenda, pct: vend.comissaoVendaPct, valor: r2(baseVenda * vend.comissaoVendaPct / 100), tipo: 'venda' });
    linhas.filter(l => l.tipo === 'os').forEach(l => {
      const o = os(l.ref), t = usuario(o.tecnicoId), mo = maoDeObraOS(o);
      if (t && t.comissaoServicoPct > 0 && mo > 0) out.push({ usuarioId: t.id, base: r2(mo), pct: t.comissaoServicoPct, valor: r2(mo * t.comissaoServicoPct / 100), tipo: 'servico', osId: o.id });
      const a = usuario(o.atendenteId), b = parte(l);
      if (a && a.comissaoOSPct > 0 && !o.garantiaDe && !o.semReparo && b > 0) out.push({ usuarioId: a.id, base: b, pct: a.comissaoOSPct, valor: r2(b * a.comissaoOSPct / 100), tipo: 'os', osId: o.id });
    });
    return out;
  }
  function comissoes(de, ate) {
    const out = {};
    vendasOk(de, ate).forEach(v => v.comissao.forEach(c => {
      const o = out[c.usuarioId] || (out[c.usuarioId] = { usuario: usuario(c.usuarioId), baseVendas: 0, baseServico: 0, baseOS: 0, valor: 0, itens: [] });
      if (c.tipo === 'servico') o.baseServico += c.base; else if (c.tipo === 'os') o.baseOS += c.base; else o.baseVendas += c.base;
      o.valor = r2(o.valor + c.valor); o.itens.push({ venda: v, c });
    }));
    return out;
  }
  function comissaoPaga(usuarioId, periodo) { return S.comissoesPagas.find(c => c.usuarioId === usuarioId && c.periodo === periodo); }
  function pagarComissao(usuarioId, periodo, valor) {
    exigir('financeiro');
    if (comissaoPaga(usuarioId, periodo)) erro('Essa comissão já foi paga.');
    if (!(valor > 0)) erro('Não há comissão a pagar.');
    S.comissoesPagas.push({ id: uid('cm'), usuarioId, periodo, valor: r2(valor), pagoEm: hoje() });
    mudou();
  }

  // ------------------------------------------------------------ métricas (painel e financeiro)
  function metricas(de, ate) {
    const vs = vendasOk(de, ate);
    const area = { aparelhos: { fat: 0, custo: 0 }, assistencia: { fat: 0, custo: 0 }, acessorios: { fat: 0, custo: 0 } };
    let fat = 0, taxas = 0, comis = 0;
    vs.forEach(v => {
      fat += v.total; taxas += v.pagamentos.reduce((s, p) => s + p.taxaValor, 0); comis += v.comissao.reduce((s, c) => s + c.valor, 0);
      linhasLiquidas(v).forEach(l => { area[l.area].fat += l.liquido; area[l.area].custo += l.custo; });
    });
    const custo = Object.values(area).reduce((s, a) => s + a.custo, 0);
    Object.values(area).forEach(a => { const share = fat ? a.fat / fat : 0; a.fat = r2(a.fat); a.custo = r2(a.custo); a.lucro = r2(a.fat - a.custo - (taxas + comis) * share); a.margem = a.fat ? a.lucro / a.fat * 100 : 0; });
    const lucro = r2(fat - custo - taxas - comis);
    // OS entregues no período (com valor), ticket médio e % com acessório
    const vendasOS = vs.filter(v => v.itens.some(l => l.tipo === 'os'));
    const osVals = []; vendasOS.forEach(v => linhasLiquidas(v).filter(l => l.tipo === 'os').forEach(l => osVals.push(l.liquido)));
    const ticketOS = osVals.length ? osVals.reduce((s, x) => s + x, 0) / osVals.length : 0;
    const comAcess = vendasOS.filter(v => v.itens.some(l => l.tipo === 'acessorio')).length;
    const noPeriodo = ts => { const d = F.diaLocal(ts); return d >= de && d <= ate; };
    const aprov = S.os.filter(o => o.aprovacao && o.aprovacao.em && !o.interna && !o.garantiaDe && noPeriodo(o.aprovacao.em));
    const nAprov = aprov.filter(o => o.aprovacao.status === 'aprovado').length, nRec = aprov.filter(o => o.aprovacao.status === 'recusado').length;
    const entregues = S.os.filter(o => o.status === 'entregue' && !o.interna && o.entregueEm && noPeriodo(o.entregueEm));
    const retornos = S.os.filter(o => o.garantiaDe && noPeriodo(o.dt));
    const formas = {};
    vs.forEach(v => v.pagamentos.forEach(p => {
      if (!p.valor) return;
      const k = p.forma === 'credito' ? (p.parcelas > 1 ? 'parcelado' : 'credito') : p.forma;
      const f = formas[k] || (formas[k] = { bruto: 0, taxa: 0, n: 0 });
      f.bruto += p.valor; f.taxa += p.taxaValor; f.n++;
    }));
    Object.values(formas).forEach(f => { f.bruto = r2(f.bruto); f.taxa = r2(f.taxa); f.liquido = r2(f.bruto - f.taxa); });
    return {
      vendas: vs, n: vs.length, fat: r2(fat), custo: r2(custo), taxas: r2(taxas), comissoes: r2(comis), lucro, area, formas,
      ticketOS: r2(ticketOS), nOS: osVals.length, pctAcessorio: vendasOS.length ? comAcess / vendasOS.length * 100 : 0,
      aprovacao: nAprov + nRec ? nAprov / (nAprov + nRec) * 100 : null, nAprov, nRec,
      retorno: entregues.length ? retornos.length / entregues.length * 100 : null, nRetornos: retornos.length, nEntregues: entregues.length,
      custoAparelhos: area.aparelhos.custo, custoPecas: area.assistencia.custo, custoAcessorios: area.acessorios.custo
    };
  }
  function porDia(de, ate, vendedorId) {
    const out = [];
    for (let d = de; d <= ate; d = F.addDias(d, 1)) {
      const m = { aparelhos: 0, assistencia: 0, acessorios: 0 };
      vendasOk(d, d).filter(v => !vendedorId || v.vendedorId === vendedorId).forEach(v => linhasLiquidas(v).forEach(l => { m[l.area] += l.liquido; }));
      out.push({ dia: d, aparelhos: r2(m.aparelhos), assistencia: r2(m.assistencia), acessorios: r2(m.acessorios) });
    }
    return out;
  }
  // Ranking por modelo (últimos 90 dias)
  function rankingModelos(lim = 8) {
    const de = F.addDias(hoje(), -90), map = {};
    S.os.filter(o => !o.interna && F.diaLocal(o.dt) >= de).forEach(o => {
      const k = o.aparelho.modelo;
      const m = map[k] || (map[k] = { modelo: k, marca: o.aparelho.marca, n: 0, defeitos: {}, fat: 0, custo: 0, entregues: 0, retornos: 0 });
      m.n++;
      (o.defeitos.length ? o.defeitos : [o.defeitoRelatado.split(/[,.;]/)[0]]).forEach(d => { if (d) m.defeitos[d] = (m.defeitos[d] || 0) + 1; });
      if (o.garantiaDe) m.retornos++;
      if (o.status === 'entregue' && !o.semReparo && !o.garantiaDe) {
        m.entregues++; const v = valorOS(o); m.fat += v;
        const t = usuario(o.tecnicoId);
        m.custo += custoPecasOS(o) + maoDeObraOS(o) * ((t && t.comissaoServicoPct) || 0) / 100;
      }
    });
    return Object.values(map).map(m => {
      const def = Object.entries(m.defeitos).sort((a, b) => b[1] - a[1])[0];
      return Object.assign(m, { defeito: def ? def[0] : '—', fat: r2(m.fat), margem: m.fat ? (m.fat - m.custo) / m.fat * 100 : null, taxaRetorno: m.entregues ? m.retornos / m.entregues * 100 : (m.retornos ? 100 : 0) });
    }).sort((a, b) => b.n - a.n).slice(0, lim);
  }
  function desempenhoTecnicos(de, ate) {
    const noPeriodo = ts => { const d = F.diaLocal(ts); return d >= de && d <= ate; };
    const com = comissoes(de, ate);
    return S.usuarios.filter(u => u.perfil === 'tecnico').map(t => {
      const minhas = S.os.filter(o => o.tecnicoId === t.id && !o.interna);
      const concl = minhas.filter(o => { const p = ultimaEntrada(o, 'pronto'); return p && noPeriodo(p) && !o.semReparo; });
      const noPrazo = concl.filter(o => F.diaLocal(ultimaEntrada(o, 'pronto')) <= o.previsao).length;
      const ret = S.os.filter(o => o.garantiaDe && noPeriodo(o.dt) && (os(o.garantiaDe) || {}).tecnicoId === t.id).length;
      const tempos = concl.map(o => { const ini = ultimaEntrada(o, 'em_reparo'), fim = ultimaEntrada(o, 'pronto'); return ini && fim ? (new Date(fim) - new Date(ini)) / 3600000 : null; }).filter(x => x != null);
      return { t, concluidas: concl.length, pctPrazo: concl.length ? noPrazo / concl.length * 100 : null, retornos: ret,
        tempoMedioH: tempos.length ? tempos.reduce((s, x) => s + x, 0) / tempos.length : null, comissao: com[t.id] ? com[t.id].valor : 0, abertas: minhas.filter(o => OS_ABERTAS.includes(o.status)).length };
    });
  }
  // Desempenho de um funcionário no período: vendas (como vendedor), balcão (OS abertas) e bancada (OS como técnico)
  function desempenhoFuncionario(uid, de, ate) {
    const u = usuario(uid);
    const noPeriodo = ts => { const d = F.diaLocal(ts); return d >= de && d <= ate; };
    const vs = vendasOk(de, ate).filter(v => v.vendedorId === uid);
    const area = { aparelhos: 0, assistencia: 0, acessorios: 0 };
    let fat = 0, custo = 0, taxas = 0, comis = 0, descontos = 0;
    vs.forEach(v => {
      fat += v.total; descontos += v.desconto;
      taxas += v.pagamentos.reduce((s, p) => s + p.taxaValor, 0); comis += v.comissao.reduce((s, c) => s + c.valor, 0);
      linhasLiquidas(v).forEach(l => { area[l.area] += l.liquido; custo += l.custo; });
    });
    Object.keys(area).forEach(k => { area[k] = r2(area[k]); });
    const lucro = r2(fat - custo - taxas - comis);
    const minhas = S.os.filter(o => o.tecnicoId === uid && !o.interna);
    const concl = minhas.filter(o => { const p = ultimaEntrada(o, 'pronto'); return p && noPeriodo(p) && !o.semReparo; });
    const noPrazo = concl.filter(o => F.diaLocal(ultimaEntrada(o, 'pronto')) <= o.previsao).length;
    const retornos = S.os.filter(o => o.garantiaDe && noPeriodo(o.dt) && (os(o.garantiaDe) || {}).tecnicoId === uid);
    const tempos = concl.map(o => { const ini = ultimaEntrada(o, 'em_reparo'), fim = ultimaEntrada(o, 'pronto'); return ini && fim ? (new Date(fim) - new Date(ini)) / 3600000 : null; }).filter(x => x != null);
    const resp = minhas.filter(o => !o.garantiaDe && o.aprovacao && o.aprovacao.em && noPeriodo(o.aprovacao.em));
    const nAprov = resp.filter(o => o.aprovacao.status === 'aprovado').length;
    const com = comissoes(de, ate)[uid];
    // comissão de serviço só entra quando a OS é entregue e paga: prevê o que vem das OS prontas dele
    const pctServico = (u && u.comissaoServicoPct) || 0;
    const prontasAReceber = minhas.filter(o => o.status === 'pronto' && !o.semReparo && !o.garantiaDe && maoDeObraOS(o) > 0);
    // comissão e meta de OS de quem abre no balcão
    const pctOS = (u && u.comissaoOSPct) || 0, metaOS = (u && u.metaOS) || 0;
    const abertasBalcao = S.os.filter(o => o.atendenteId === uid && !o.interna && !o.garantiaDe && noPeriodo(o.dt));
    const osAReceber = S.os.filter(o => o.atendenteId === uid && o.status === 'pronto' && !o.interna && !o.garantiaDe && !o.semReparo && valorOS(o) > 0);
    return {
      u, pctServico, nAReceber: prontasAReceber.length,
      pctOS, metaOS, osMeta: abertasBalcao.length, nOSAReceber: pctOS ? osAReceber.length : 0,
      comissaoOSAReceber: r2(osAReceber.reduce((s, o) => s + valorOS(o) * pctOS / 100, 0)),
      comissaoAReceber: r2(prontasAReceber.reduce((s, o) => s + maoDeObraOS(o) * pctServico / 100, 0)),
      vendas: { n: vs.length, fat: r2(fat), ticket: vs.length ? r2(fat / vs.length) : 0, lucro, margem: fat ? lucro / fat * 100 : null, area,
        descontos: r2(descontos), pctDesconto: fat + descontos ? descontos / (fat + descontos) * 100 : 0, nComDesconto: vs.filter(v => v.desconto > 0).length,
        nAutorizadas: vs.filter(v => v.autorizadoPor).length, pctAcessorio: vs.length ? vs.filter(v => v.itens.some(l => l.tipo === 'acessorio')).length / vs.length * 100 : null,
        canceladas: S.vendas.filter(v => v.vendedorId === uid && v.status === 'cancelada' && noPeriodo(v.dt)).length, lista: vs.slice().sort((a, b) => b.dt.localeCompare(a.dt)) },
      balcao: { osAbertas: S.os.filter(o => o.atendenteId === uid && !o.interna && noPeriodo(o.dt)).length },
      bancada: { concluidas: concl.length, pctPrazo: concl.length ? noPrazo / concl.length * 100 : null, retornos: retornos.length,
        taxaRetorno: concl.length ? retornos.length / concl.length * 100 : null, tempoMedioH: tempos.length ? tempos.reduce((s, x) => s + x, 0) / tempos.length : null,
        maoDeObra: r2(concl.reduce((s, o) => s + maoDeObraOS(o), 0)), aprovacao: resp.length ? nAprov / resp.length * 100 : null, nRespostas: resp.length,
        fila: minhas.filter(o => OS_ABERTAS.includes(o.status) && o.status !== 'pronto'), lista: concl.slice().sort((a, b) => ultimaEntrada(b, 'pronto').localeCompare(ultimaEntrada(a, 'pronto'))),
        faz: u && (u.perfil === 'tecnico' || u.fazReparo || minhas.length > 0) },
      comissao: com ? com.valor : 0, baseVendas: com ? r2(com.baseVendas) : 0, baseServico: com ? r2(com.baseServico) : 0, baseOS: com ? r2(com.baseOS) : 0,
      comissaoVendas: com ? r2(com.itens.filter(x => x.c.tipo === 'venda').reduce((s, x) => s + x.c.valor, 0)) : 0,
      comissaoOS: com ? r2(com.itens.filter(x => x.c.tipo === 'os').reduce((s, x) => s + x.c.valor, 0)) : 0,
      comissaoServico: com ? r2(com.itens.filter(x => x.c.tipo === 'servico').reduce((s, x) => s + x.c.valor, 0)) : 0
    };
  }
  const equipe = (de, ate) => S.usuarios.filter(u => u.ativo !== false).map(u => desempenhoFuncionario(u.id, de, ate));
  function resumoSeminovos() {
    const H = hoje(), mes = H.slice(0, 7);
    const av = S.aparelhos.filter(a => a.status === 'a_venda' || a.status === 'reservado');
    const rev = S.aparelhos.filter(a => a.status === 'em_revisao');
    return {
      aVenda: av.length, emRevisao: rev.length, investido: r2(av.concat(rev).reduce((s, a) => s + custoTotalAparelho(a), 0)),
      lucroPrevisto: r2(av.reduce((s, a) => s + a.preco - custoTotalAparelho(a), 0)), valorVitrine: r2(av.reduce((s, a) => s + a.preco, 0)),
      parados: av.filter(a => diasAVenda(a) > S.cfg.alertas.aparelhoParadoDias).sort((a, b) => diasAVenda(b) - diasAVenda(a)),
      comprasMes: S.avaliacoes.filter(a => a.status === 'aceita' && a.tipo === 'compra' && a.dt.slice(0, 7) === mes).length,
      trocasMes: S.avaliacoes.filter(a => a.status === 'aceita' && a.tipo === 'troca' && a.dt.slice(0, 7) === mes).length
    };
  }
  function financeiroPeriodo(de, ate) {
    const m = metricas(de, ate);
    const noP = d => d && d >= de && d <= ate;
    const contasPagas = S.contasPagar.filter(c => noP(c.pagoEm));
    const compras = S.avaliacoes.filter(a => a.status === 'aceita' && a.tipo === 'compra' && noP(F.diaLocal(a.dt)));
    const trocas = m.vendas.filter(v => v.trocaAbatimento).reduce((s, v) => s + v.trocaAbatimento.valor, 0);
    const comisPagas = S.comissoesPagas.filter(c => noP(c.pagoEm));
    const reembolsos = S.rma.filter(r => r.status === 'reembolsado' && noP(r.reembolsadoEm)).reduce((s, r) => s + r.valor, 0);
    const saidas = {
      contas: r2(contasPagas.reduce((s, c) => s + c.valor, 0)), compras: r2(compras.reduce((s, a) => s + a.valorFinal, 0)),
      trocas: r2(trocas), comissoes: r2(comisPagas.reduce((s, c) => s + c.valor, 0)), taxas: m.taxas
    };
    const totalSaidas = r2(Object.values(saidas).reduce((s, x) => s + x, 0));
    const entradas = r2(m.fat + reembolsos);
    const dias = [];
    for (let d = de; d <= ate && d <= hoje(); d = F.addDias(d, 1)) {
      const ent = vendasOk(d, d).reduce((s, v) => s + v.total, 0);
      const sai = S.contasPagar.filter(c => c.pagoEm === d).reduce((s, c) => s + c.valor, 0) + S.avaliacoes.filter(a => a.status === 'aceita' && a.tipo === 'compra' && F.diaLocal(a.dt) === d).reduce((s, a) => s + a.valorFinal, 0)
        + S.comissoesPagas.filter(c => c.pagoEm === d).reduce((s, c) => s + c.valor, 0) + vendasOk(d, d).reduce((s, v) => s + v.pagamentos.reduce((t, p) => t + p.taxaValor, 0) + (v.trocaAbatimento ? v.trocaAbatimento.valor : 0), 0);
      dias.push({ dia: d, entradas: r2(ent), saidas: r2(sai) });
    }
    return { m, saidas, totalSaidas, entradas, reembolsos: r2(reembolsos), resultado: r2(entradas - totalSaidas), contasPagas, compras, comisPagas, dias };
  }
  // Período do painel e período anterior equivalente
  function periodo(tipo, custom) {
    const H = hoje();
    let de, ate, pde, pate, rotulo;
    if (tipo === 'hoje') { de = ate = H; pde = pate = F.addDias(H, -1); rotulo = 'ontem'; }
    else if (tipo === '7d') { de = F.addDias(H, -6); ate = H; pde = F.addDias(H, -13); pate = F.addDias(H, -7); rotulo = '7 dias anteriores'; }
    else if (tipo === 'mes') { de = H.slice(0, 8) + '01'; ate = H; pde = F.addMeses(de, -1); pate = F.addMeses(H, -1); rotulo = 'mesmo período do mês anterior'; }
    else if (tipo === 'mes_ant') { de = F.addMeses(H.slice(0, 8) + '01', -1); ate = F.addDias(H.slice(0, 8) + '01', -1); pde = F.addMeses(de, -1); pate = F.addDias(de, -1); rotulo = 'mês retrasado'; }
    else { de = custom.de; ate = custom.ate; const n = F.diasEntre(de, ate) + 1; pate = F.addDias(de, -1); pde = F.addDias(pate, -(n - 1)); rotulo = `${n} dia(s) anteriores`; }
    return { de, ate, pde, pate, rotulo };
  }

  // ------------------------------------------------------------ alertas automáticos (feed do painel)
  function alertas() {
    const H = hoje(), out = [], cfg = S.cfg.alertas;
    S.eventos.filter(e => F.diasEntre(F.diaLocal(e.dt), H) <= 2).slice(0, 3).forEach(e => out.push({ txt: e.txt, tone: e.tipo === 'recusa' ? 'red' : e.tipo === 'risco' ? 'warn' : 'green', ico: e.tipo === 'recusa' ? 'x' : e.tipo === 'risco' ? 'alert' : 'check', go: ['assistencia', { os: e.osId }], novo: !e.lido }));
    const semAssinatura = S.os.filter(o => o.termoRisco && !o.termoRisco.assinadoEm && o.status !== 'entregue');
    if (semAssinatura.length) out.push({ txt: semAssinatura.length === 1 ? `OS #${semAssinatura[0].num} tem termo de risco sem assinatura do cliente.` : `${semAssinatura.length} OS têm termo de risco sem assinatura do cliente.`, tone: 'red', ico: 'doc', go: ['assistencia', semAssinatura.length === 1 ? { os: semAssinatura[0].id } : {}] });
    const analise = S.os.filter(o => o.status === 'analise' && F.horasDesde(o.dt) > cfg.analiseHoras);
    if (analise.length) out.push({ txt: `${analise.length} OS aguardando análise há mais de ${cfg.analiseHoras}h.`, tone: 'red', ico: 'clock', go: ['assistencia', { st: 'analise' }] });
    const prontosVelhos = S.os.filter(o => o.status === 'pronto' && !o.interna && F.diasEntre(F.diaLocal(ultimaEntrada(o, 'pronto') || o.dt), H) > cfg.prontoDias);
    if (prontosVelhos.length) out.push({ txt: `${prontosVelhos.length === 1 ? '1 aparelho está pronto' : prontosVelhos.length + ' aparelhos estão prontos'} há mais de ${cfg.prontoDias} dias sem retirada.`, tone: 'warn', ico: 'box', go: ['assistencia', { st: 'pronto' }] });
    const aguard = S.os.filter(o => o.status === 'orcamento');
    if (aguard.length) out.push({ txt: `Você tem ${F.moeda(aguard.reduce((s, o) => s + valorOS(o), 0))} em orçamentos aguardando resposta.`, tone: 'blue', ico: 'message', go: ['assistencia', { st: 'orcamento' }] });
    S.fornecedores.forEach(f => { const i = indicadoresFornecedor(f.id); if (i.rmaTelasPct >= 15) out.push({ txt: `O fornecedor ${f.nome} teve ${F.num(i.rmaTelasPct, 0)}% de devolução (RMA) em telas neste mês.`, tone: 'red', ico: 'alert', go: ['estoque', { aba: 'rma' }] }); });
    abaixoMinimo().filter(x => x.giro >= 3).slice(0, 2).forEach(x => out.push({ txt: `${x.item.nome} acabando: ${x.atual} ${x.atual === 1 ? 'unidade' : 'unidades'} e média de ${x.giro} ${x.giro === 1 ? 'saída' : 'saídas'} por mês.`, tone: 'warn', ico: 'package', go: ['estoque', { aba: x.itemTipo === 'peca' ? 'pecas' : 'acessorios', q: x.item.nome }] }));
    resumoSeminovos().parados.slice(0, 2).forEach(a => out.push({ txt: `${a.modelo} ${a.armazenamento} parado há ${diasAVenda(a)} dias: considere revisar o preço.`, tone: 'violet', ico: 'tag', go: ['seminovos', { id: a.id }] }));
    const lim = F.addDias(H, 3);
    const vencendo = S.contasPagar.filter(c => !c.pagoEm && c.vencimento >= H && c.vencimento <= lim);
    if (vencendo.length) out.push({ txt: `${vencendo.length === 1 ? '1 conta vence' : vencendo.length + ' contas vencem'} nos próximos 3 dias (${F.moeda(vencendo.reduce((s, c) => s + c.valor, 0))}).`, tone: 'warn', ico: 'calendar', go: ['financeiro', { aba: 'contas' }] });
    const vencidas = S.contasPagar.filter(c => !c.pagoEm && c.vencimento < H);
    if (vencidas.length) out.push({ txt: `${vencidas.length === 1 ? '1 conta vencida' : vencidas.length + ' contas vencidas'} sem pagamento (${F.moeda(vencidas.reduce((s, c) => s + c.valor, 0))}).`, tone: 'red', ico: 'alert', go: ['financeiro', { aba: 'contas', f: 'vencidas' }] });
    const fechados = S.caixas.filter(c => c.fechadoEm && F.diaLocal(c.abertoEm) < H).sort((a, b) => b.abertoEm.localeCompare(a.abertoEm));
    const ult = fechados[0];
    if (ult && Math.abs(ult.diferenca) >= 0.01) out.push({ txt: `O caixa de ${F.diaLocal(ult.abertoEm) === F.addDias(H, -1) ? 'ontem' : F.dataCurta(ult.abertoEm)} fechou com diferença de ${F.moeda(ult.diferenca)}.`, tone: 'red', ico: 'wallet', go: ['caixa', {}] });
    return out;
  }

  // ------------------------------------------------------------ busca global
  function buscaGlobal(q) {
    q = String(q || '').trim(); if (!q) return null;
    const t = F.semAcento(q), dg = q.replace(/\D/g, '');
    const clientes = S.clientes.filter(c => F.semAcento(c.nome).includes(t) || (dg.length >= 3 && (c.telefone.includes(dg) || (c.cpfCnpj || '').includes(dg)))).slice(0, 6);
    const oss = S.os.filter(o => String(o.num) === dg || (dg.length >= 3 && String(o.num).includes(dg) && dg.length <= 5) || (dg.length >= 5 && o.aparelho.imei.includes(dg)) || (t.length >= 3 && F.semAcento(descOS(o)).includes(t)) || (t.length >= 3 && o.clienteId && F.semAcento(nomeCliente(o.clienteId)).includes(t)))
      .sort((a, b) => b.dt.localeCompare(a.dt)).slice(0, 6);
    const aps = S.aparelhos.filter(a => (dg.length >= 5 && (a.imei.includes(dg) || (a.imei2 || '').includes(dg))) || (t.length >= 2 && F.semAcento(descAparelho(a) + ' ' + a.cor).includes(t))).slice(0, 6);
    const vendas = S.vendas.filter(v => (dg && String(v.num) === dg) || (t.length >= 3 && v.clienteId && F.semAcento(nomeCliente(v.clienteId)).includes(t)) || (dg.length >= 5 && v.itens.some(l => l.tipo === 'aparelho' && (aparelho(l.ref) || {}).imei === dg)))
      .sort((a, b) => b.dt.localeCompare(a.dt)).slice(0, 5);
    return { clientes, os: oss, aparelhos: aps, vendas };
  }

  // ------------------------------------------------------------ ajustes
  function salvarCfg(parte, d) { exigir('ajustes'); Object.assign(parte ? S.cfg[parte] : S.cfg, d); mudou(); }
  function salvarUsuario(d) {
    exigir('ajustes');
    if (!String(d.nome || '').trim()) erro('Informe o nome.');
    if (!/^\d{4}$/.test(String(d.pin || ''))) erro('O PIN precisa ter 4 dígitos.');
    let u = d.id && usuario(d.id);
    const campos = { nome: d.nome.trim(), perfil: PERFIS[d.perfil] ? d.perfil : 'atendente', pin: String(d.pin), comissaoVendaPct: Number(d.comissaoVendaPct) || 0, comissaoServicoPct: Number(d.comissaoServicoPct) || 0, comissaoOSPct: Number(d.comissaoOSPct) || 0, metaOS: Math.max(0, Math.round(Number(d.metaOS) || 0)), ativo: d.ativo !== false };
    if (u && u.perfil === 'adm' && campos.perfil !== 'adm' && S.usuarios.filter(x => x.perfil === 'adm').length === 1) erro('O sistema precisa de pelo menos um dono (ADM).');
    if (u) Object.assign(u, campos); else { u = Object.assign({ id: uid('us') }, campos); S.usuarios.push(u); }
    mudou(); return u;
  }
  function exportar() { return JSON.stringify(S, null, 1); }
  function importar(txt) {
    let d; try { d = JSON.parse(txt); } catch (e) { erro('Arquivo inválido.'); }
    if (!d || d.versao !== VERSAO || !Array.isArray(d.os)) erro('Esse arquivo não é um backup da Datacel.');
    S = d; migrar(); S.alterado = true; salvar();
  }
  function restaurarExemplo() { S = Seed.gerar(); salvar(); if (U) U = usuario(U.id) || null; }
  function comecarDoZero() {
    const base = Seed.gerar();
    S = Object.assign(base, { clientes: [], fornecedores: [], aparelhos: [], pecas: [], acessorios: [], movEstoque: [], rma: [], os: [], avaliacoes: [], vendas: [], caixas: [], contasPagar: [], comissoesPagas: [], notas: [], eventos: [], alterado: true });
    S.seq = { os: 1001, venda: 1, avaliacao: 1 };
    salvar(); if (U) U = usuario(U.id) || null;
  }

  carregar();
  restaurarSessao();
  return {
    get S() { return S; }, get U() { return U; }, ErroNegocio, erro, hoje, agoraISO, uid, salvar, mudou,
    PERFIS, pode, exigir, entrar, sair, pinDono, usuario, usuariosAtivos, tecnicos, nomeUsuario,
    cliente, fornecedor, aparelho, peca, acessorio, os, osPorNum, venda, avaliacao, conta, nota, nomeCliente, descAparelho, descOS,
    MODELOS, modelosConhecidos, marcaDoModelo,
    giro30, reservada, disponivel, pecasCompativeis, itemEstoque, nomeItem, movimentosItem, abaixoMinimo, listaCotacao, textoCotacao,
    salvarPeca, salvarAcessorio, entradaMercadoria, ajustarEstoque, salvarFornecedor, indicadoresFornecedor, RMA_ST, abrirRMA, moverRMA,
    OS_ST, OS_ABERTAS, DEFEITOS, RISCOS, confirmarTermoPapel, registrarRiscoOcorrido, CHECK_ENTRADA, ACESS_DEIXADOS, osAbertas, ultimaEntrada, desdeStatus, valorOS, maoDeObraOS, custoPecasOS,
    abrirOS, editarOS, salvarOrcamento, enviarOrcamento, aprovar, recusar, osPorToken, moverOS, osComPecaDisponivel, historicoIMEI, CANAIS,
    osPorAcompanhar, buscarAcompanhamento, bloqueioAcompanhar, linkAcompanhar, osAcompanhavel,
    marcarEventosLidos, MSG_PADRAO, MSG_NOMES, msgOS, whatsOS, linkAprovacao,
    salvarCliente, buscarClientes, statsCliente,
    CHECK_AVAL, CONDICOES, AP_ST, sugerirValor, salvarAvaliacao, colocarAVenda, salvarAparelho, diasNaLoja, diasAVenda, custoTotalAparelho, buscarAparelhoIMEI,
    caixaAberto, abrirCaixa, movCaixa, resumoCaixa, fecharCaixa,
    AREA, AREAS, taxaPct, limiteDesconto, finalizarVenda, cancelarVenda, vendasOk, linhasLiquidas,
    CAT_CONTA, salvarConta, pagarConta, excluirConta, situacaoConta, comissoes, comissaoPaga, pagarComissao,
    metricas, porDia, rankingModelos, desempenhoTecnicos, desempenhoFuncionario, equipe, resumoSeminovos, financeiroPeriodo, periodo, alertas, buscaGlobal,
    salvarCfg, salvarUsuario, exportar, importar, restaurarExemplo, comecarDoZero
  };
})();

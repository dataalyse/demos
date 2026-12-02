// =====================================================================
//  Camada de dados do protótipo do salão de beleza (mesma base da barbearia).
//  Reproduz as regras das funções do banco descritas em docs/ESCOPO.md
//  (horarios_livres, criar_agendamento, abrir_comanda, finalizar_comanda,
//  fechar_comissao...) e as "views" (vw_clientes_recorrencia, vw_ocupacao,
//  vw_resumo_painel...), com as mesmas mensagens de erro.
//  Os dados ficam no localStorage do navegador.
// =====================================================================
window.DB = (function () {
  const KEY = 'salao-prototipo-v1';
  const VERSAO = 1;
  // Status que ocupam o horário (conflito) e que contam na taxa de ocupação
  const OCUPA = ['agendado', 'confirmado', 'em_atendimento', 'concluido'];
  const OCUPA_TAXA = OCUPA.concat(['faltou']);
  const EM_ABERTO = ['agendado', 'confirmado'];
  // Tipos de serviço: o clube cobre por tipo
  const CATEGORIAS = [['cabelo', 'Corte e penteado'], ['escova', 'Escova'], ['tratamento', 'Tratamento capilar'], ['quimica', 'Química (cor, mechas, progressiva)'],
    ['unhas', 'Unhas'], ['unhas_gel', 'Unhas em gel'], ['sobrancelha', 'Sobrancelha'], ['depilacao', 'Depilação'], ['estetica', 'Estética e maquiagem']];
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
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }
  function isoDe(data, mins) {
    const [a, m, d] = data.split('-').map(Number);
    return new Date(a, m - 1, d, Math.floor(mins / 60), mins % 60).toISOString();
  }
  function sobrepoe(a1, a2, b1, b2) { return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1)); }
  function jaPassou(a) { const H = hoje(); return a.data < H || (a.data === H && F.min(a.inicio) <= agoraMin()); }
  function primeiroNome(n) { return String(n || '').split(' ')[0]; }

  // ---------------------------------------------------------------- persistência
  function carregar() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        // Demonstração intocada de outro dia: gera de novo para as datas baterem com hoje
        if (d && d.versao === VERSAO && (d.alterado || d.gerado_em === hoje())) { S = d; garantirMensalidades(); return; }
      }
    } catch (e) { /* armazenamento indisponível: segue com seed em memória */ }
    S = gerarSeed();
    gravar();
  }
  function gravar() {
    cache = {};
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Não foi possível salvar no navegador.', e); }
  }
  // Toda operação do usuário passa por aqui
  function salvar() { if (!semeando) { S.alterado = true; gravar(); } else cache = {}; }
  function restaurarDemo() { S = gerarSeed(); gravar(); }
  function exportarBackup() { return JSON.stringify(S); }
  function importarBackup(txt) {
    let d;
    try { d = JSON.parse(txt); } catch (e) { erro('Arquivo inválido: não é um backup do sistema.'); }
    if (!d || d.versao !== VERSAO || !Array.isArray(d.agendamentos)) erro('Arquivo inválido: não é um backup do sistema.');
    S = d; S.alterado = true; gravar();
  }

  // ---------------------------------------------------------------- acesso
  const byId = (lista, id) => S[lista].find(x => x.id === id);
  const barbeiro = id => byId('barbeiros', id);
  const servico = id => byId('servicos', id);
  const produto = id => byId('produtos', id);
  const cliente = id => byId('clientes', id);
  const plano = id => byId('planos', id);
  const agendamento = id => byId('agendamentos', id);
  const comanda = id => byId('comandas', id);
  function barbeirosAtivos() { return S.barbeiros.filter(b => b.ativo !== false); }
  function servicosAtivos() { return S.servicos.filter(s => s.ativo !== false); }
  function produtosAtivos() { return S.produtos.filter(p => p.ativo !== false); }
  function usuario() { return byId('usuarios', S.usuario_atual) || S.usuarios[0]; }
  function trocarUsuario(id) { S.usuario_atual = id; gravar(); }
  function meuBarbeiroId() { const u = usuario(); return u.perfil === 'barbeiro' ? u.barbeiro_id : null; }
  function pode(...perfis) { return perfis.includes(usuario().perfil); }

  function exigirPerfil(...perfis) {
    if (semeando) return;
    const u = usuario();
    const nomes = { admin: 'administrador', recepcao: 'recepção', barbeiro: 'profissional' };
    if (!perfis.includes(u.perfil)) erro(`Seu perfil (${nomes[u.perfil]}) não tem permissão para esta operação.`, 'permissao');
  }
  function exigirProprio(barbeiro_id) {
    if (semeando) return;
    const u = usuario();
    if (u.perfil === 'barbeiro' && u.barbeiro_id !== barbeiro_id) erro('Seu perfil (profissional) só mexe na própria agenda.', 'permissao');
  }

  // ---------------------------------------------------------------- funcionamento
  function horarioDia(data) {
    const h = S.loja.horarios[F.parseData(data).getDay()];
    return h ? { abre: F.min(h.abre), fecha: F.min(h.fecha) } : null;
  }
  // Motivo de o barbeiro não atender no dia (ou null se atende)
  function ausencia(b, data) {
    if (!horarioDia(data)) return 'salão fechado';
    if ((b.folgas || []).includes(F.parseData(data).getDay())) return 'folga';
    const bl = S.bloqueios.find(x => x.barbeiro_id === b.id && x.data === data && x.dia_todo);
    return bl ? bl.motivo : null;
  }
  // Janela de trabalho do barbeiro no dia, com pausas (almoço e bloqueios)
  function expediente(b, data) {
    if (ausencia(b, data)) return null;
    const h = horarioDia(data);
    const pausas = [];
    if (b.almoco_inicio && b.almoco_fim) {
      const a = F.min(b.almoco_inicio), z = F.min(b.almoco_fim);
      if (a < h.fecha && z > h.abre) pausas.push({ inicio: a, fim: z, motivo: 'almoço' });
    }
    S.bloqueios.filter(x => x.barbeiro_id === b.id && x.data === data && !x.dia_todo)
      .forEach(x => pausas.push({ inicio: F.min(x.inicio), fim: F.min(x.fim), motivo: x.motivo, bloqueio_id: x.id }));
    return { abre: h.abre, fecha: h.fecha, pausas };
  }
  function minutosDisponiveis(b, data) {
    const ex = expediente(b, data);
    if (!ex) return 0;
    return ex.fecha - ex.abre - ex.pausas.reduce((s, p) => s + sobrepoe(p.inicio, p.fim, ex.abre, ex.fecha), 0);
  }

  // ---------------------------------------------------------------- agenda
  function agsDoDia(data) {
    if (!cache.porDia) {
      cache.porDia = {};
      S.agendamentos.forEach(a => { (cache.porDia[a.data] = cache.porDia[a.data] || []).push(a); });
    }
    return cache.porDia[data] || [];
  }
  function duracaoServicos(ids) { return ids.reduce((s, id) => s + (servico(id) ? servico(id).duracao : 0), 0); }
  function precoServicos(ids) { return ids.reduce((s, id) => s + (servico(id) ? servico(id).preco : 0), 0); }
  function nomesServicos(ids) { return ids.map(id => servico(id) ? servico(id).nome : '?').join(' + '); }
  // A profissional faz todos esses serviços? (sem lista cadastrada = faz tudo)
  function faz(b, ids) { return !b.servicos || !b.servicos.length || (ids || []).every(id => b.servicos.includes(id)); }
  function quemFaz(ids) { return barbeirosAtivos().filter(b => faz(b, ids)); }
  function naoFaz(b, ids) {
    return `${b.nome} não faz ${ids.filter(id => !b.servicos.includes(id)).map(id => servico(id).nome.toLowerCase()).join(' nem ')}. Escolha outra profissional.`;
  }
  const SEM_NINGUEM = 'Ninguém da equipe faz todos esses serviços juntos. Marque um horário para cada serviço, com a profissional certa.';
  function conflito(bId, data, ini, fim, ignorarId) {
    return agsDoDia(data).find(a => a.barbeiro_id === bId && a.id !== ignorarId && OCUPA.includes(a.status)
      && ini < F.min(a.fim) && fim > F.min(a.inicio)) || null;
  }
  function livre(b, data, ini, fim, ignorarId) {
    const ex = expediente(b, data);
    if (!ex || ini < ex.abre || fim > ex.fecha) return false;
    if (ex.pausas.some(p => ini < p.fim && fim > p.inicio)) return false;
    return !conflito(b.id, data, ini, fim, ignorarId);
  }
  function validarHorario(b, data, ini, fim, ignorarId, publico) {
    if (!horarioDia(data)) erro(`O salão não abre ${F.diaSemana(data).toLowerCase()} (${F.data(data)}).`);
    const aus = ausencia(b, data);
    if (aus) erro(`${b.nome} não atende neste dia (${aus}).`);
    const ex = expediente(b, data);
    if (ini < ex.abre || fim > ex.fecha) erro(`Fora do horário de funcionamento (${F.hm(ex.abre)} às ${F.hm(ex.fecha)}). O atendimento terminaria às ${F.hm(fim)}.`);
    const p = ex.pausas.find(x => ini < x.fim && fim > x.inicio);
    if (p) erro(`Esse horário pega o ${p.motivo} de ${b.nome} (${F.hm(p.inicio)} às ${F.hm(p.fim)}).`);
    const c = conflito(b.id, data, ini, fim, ignorarId);
    if (c) erro(publico ? 'Esse horário acabou de ser ocupado. Escolha outro.'
      : `Esse horário já está ocupado para ${b.nome} (${c.inicio} às ${c.fim}, ${cliente(c.cliente_id).nome}). Escolha outro horário.`);
  }

  // Horários de início possíveis; sem barbeiro, une todos
  function horariosLivres(bId, data, dur, { publico = false, ignorarId = null, servicos = null } = {}) {
    const H = hoje();
    const h = horarioDia(data);
    if (!h || data < H || !dur) return [];
    let lista = bId ? [barbeiro(bId)] : barbeirosAtivos();
    if (servicos && servicos.length) lista = lista.filter(b => faz(b, servicos));
    const minIni = data === H ? agoraMin() + (publico ? S.loja.antecedencia_min : 0) : -1;
    const step = S.loja.intervalo || 15;
    const out = [];
    for (let t = h.abre; t + dur <= h.fecha; t += step) {
      if (t < minIni) continue;
      const bs = lista.filter(b => livre(b, data, t, t + dur, ignorarId));
      if (bs.length) out.push({ hora: F.hm(t), mins: t, barbeiros: bs.map(b => b.id) });
    }
    return out;
  }

  // Valida nome/WhatsApp sem gravar nada; o cliente novo só é criado no fim da operação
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
    const c = { id: uid('cli'), nome: prep.novo.nome, whatsapp: prep.novo.whatsapp, nascimento: null, obs: '', aceita_msg: true, criado_em: agora(), origem };
    S.clientes.push(c);
    return c;
  }

  function criarAgendamento(d, { publico = false } = {}) {
    if (!publico) exigirPerfil('admin', 'recepcao', 'barbeiro');
    const ids = (d.servicos || []).filter(id => servico(id) && servico(id).ativo !== false);
    if (!ids.length) erro('Escolha pelo menos um serviço.');
    if (!d.data) erro('Escolha o dia.');
    if (!d.inicio) erro('Escolha o horário.');
    const H = hoje();
    if (d.data < H) erro('Não dá para agendar em um dia que já passou.');
    const dur = duracaoServicos(ids), ini = F.min(d.inicio), fim = ini + dur;
    if (publico) {
      if (d.data > F.addDias(H, 30)) erro('Dá para agendar até 30 dias à frente.');
      if (d.data === H && ini < agoraMin() + S.loja.antecedencia_min) erro(`Pelo link, agende com pelo menos ${S.loja.antecedencia_min} minutos de antecedência.`);
    } else if (d.data === H && fim <= agoraMin()) {
      erro('Esse horário já passou. Para atender agora, use "Encaixe".');
    }
    if (!horarioDia(d.data)) erro(`O salão não abre ${F.diaSemana(d.data).toLowerCase()} (${F.data(d.data)}).`);
    const prep = prepararCliente(d.cliente);
    if (publico && prep.c) {
      const futuros = S.agendamentos.filter(a => a.cliente_id === prep.c.id && EM_ABERTO.includes(a.status) && !jaPassou(a));
      if (futuros.length >= 2) erro('Você já tem 2 horários marcados. Para marcar outro, fale com o salão pelo WhatsApp.');
    }
    let b;
    if (d.barbeiro_id) {
      b = barbeiro(d.barbeiro_id);
      if (!b) erro('Profissional não encontrada.');
      if (!publico) exigirProprio(b.id);
      if (!faz(b, ids)) erro(naoFaz(b, ids));
      validarHorario(b, d.data, ini, fim, null, publico);
    } else {
      const carga = x => agsDoDia(d.data).filter(a => a.barbeiro_id === x.id && OCUPA.includes(a.status)).length;
      const aptas = quemFaz(ids);
      if (!aptas.length) erro(SEM_NINGUEM);
      b = aptas.sort((x, y) => carga(x) - carga(y)).find(x => livre(x, d.data, ini, fim));
      if (!b) erro('Ninguém da equipe está livre nesse horário. Escolha outro.');
    }
    const c = gravarCliente(prep, publico ? 'link' : 'balcao');
    const a = {
      id: uid('ag'), cliente_id: c.id, barbeiro_id: b.id, servicos: ids, data: d.data, inicio: F.hm(ini), fim: F.hm(fim),
      status: d.status || 'agendado', origem: d.origem || (publico ? 'link' : 'whatsapp'), obs: String(d.obs || '').trim(),
      criado_em: agora(), comanda_id: null, lembrete_em: null
    };
    S.agendamentos.push(a);
    salvar();
    return a;
  }

  function remarcarAgendamento(id, d) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const a = agendamento(id);
    if (!a) erro('Agendamento não encontrado.');
    exigirProprio(a.barbeiro_id);
    if (!EM_ABERTO.includes(a.status)) erro('Só dá para remarcar agendamento que ainda não foi atendido.');
    const ids = d.servicos && d.servicos.length ? d.servicos : a.servicos;
    const b = barbeiro(d.barbeiro_id || a.barbeiro_id);
    exigirProprio(b.id);
    if (!faz(b, ids)) erro(naoFaz(b, ids));
    if (d.data < hoje()) erro('Não dá para remarcar para um dia que já passou.');
    const ini = F.min(d.inicio), fim = ini + duracaoServicos(ids);
    validarHorario(b, d.data, ini, fim, a.id);
    Object.assign(a, { barbeiro_id: b.id, data: d.data, inicio: F.hm(ini), fim: F.hm(fim), servicos: ids, status: 'agendado', lembrete_em: null });
    salvar();
    return a;
  }

  function mudarStatus(id, status, motivo) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const a = agendamento(id);
    if (!a) erro('Agendamento não encontrado.');
    exigirProprio(a.barbeiro_id);
    if (a.status === 'concluido') erro('Atendimento já concluído. Para desfazer, o administrador cancela o atendimento no Caixa.');
    if (a.status === 'em_atendimento') erro('Atendimento em andamento: feche a conta ou desfaça o início primeiro.');
    if (status === 'confirmado' && a.status !== 'agendado') erro('Só agendamentos ainda não confirmados podem ser confirmados.');
    if (status === 'faltou') {
      if (!EM_ABERTO.includes(a.status)) erro('Só agendamentos em aberto podem ser marcados como falta.');
      if (!jaPassou(a)) erro('Só dá para marcar falta depois do horário marcado.');
    }
    if (status === 'cancelado') {
      if (!String(motivo || '').trim()) erro('Informe o motivo do cancelamento.');
      a.cancel_motivo = String(motivo).trim();
    }
    if (status === 'agendado') {
      // reabrir um horário marcado como falta ou cancelado
      if (!jaPassou(a)) validarHorario(barbeiro(a.barbeiro_id), a.data, F.min(a.inicio), F.min(a.fim), a.id);
      delete a.cancel_motivo;
    }
    a.status = status;
    salvar();
    return a;
  }
  function marcarLembrete(id) { const a = agendamento(id); a.lembrete_em = agora(); salvar(); }
  function lembretesPendentes(data) {
    return agsDoDia(data).filter(a => a.status === 'agendado' && !jaPassou(a)).sort((x, y) => x.inicio.localeCompare(y.inicio));
  }

  // Atendimento agora, sem agendamento, no primeiro barbeiro livre
  function encaixe(d) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const ids = d.servicos || [];
    if (!ids.length) erro('Escolha pelo menos um serviço.');
    const H = hoje();
    if (!horarioDia(H)) erro('O salão está fechado hoje.');
    const dur = duracaoServicos(ids);
    const ini = Math.floor(agoraMin() / 5) * 5, fim = ini + dur;
    const lista = (d.barbeiro_id ? [barbeiro(d.barbeiro_id)] : barbeirosAtivos()).filter(x => faz(x, ids));
    if (!lista.length) erro(d.barbeiro_id ? naoFaz(barbeiro(d.barbeiro_id), ids) : SEM_NINGUEM);
    const b = lista.find(x => livre(x, H, ini, fim));
    if (!b) {
      const prox = horariosLivres(d.barbeiro_id || null, H, dur, { servicos: ids })[0];
      erro(`Ninguém da equipe está livre agora para ${F.duracao(dur)}.` + (prox ? ` Próximo horário livre: ${prox.hora} com ${barbeiro(prox.barbeiros[0]).nome}.` : ' Não há mais horário livre hoje.'));
    }
    const a = criarAgendamento({ cliente: d.cliente, barbeiro_id: b.id, servicos: ids, data: H, inicio: F.hm(ini), origem: 'balcao', status: 'confirmado' });
    return abrirComanda(a.id);
  }

  // ---------------------------------------------------------------- clube
  function assinaturaDe(cliente_id) { return S.assinaturas.find(a => a.cliente_id === cliente_id && a.status !== 'cancelada') || null; }
  function situacaoAssinatura(a) {
    const H = hoje();
    const ms = S.mensalidades.filter(m => m.assinatura_id === a.id);
    const abertas = ms.filter(m => !m.pago_em && m.vencimento < H);
    const dias = abertas.reduce((mx, m) => Math.max(mx, F.diasEntre(m.vencimento, H)), 0);
    const mes = ms.find(m => m.competencia === H.slice(0, 7)) || null;
    return {
      status: abertas.length ? 'atrasada' : 'ativa', dias_atraso: dias, em_aberto: abertas.reduce((s, m) => s + m.valor, 0), abertas,
      mensalidade_mes: mes, situacao_mes: !mes ? null : mes.pago_em ? 'paga' : mes.vencimento < H ? 'vencida' : 'a_vencer', cobre: dias <= 10
    };
  }
  function usosNoMes(cliente_id, mes, extra) {
    let n = 0;
    S.comandas.forEach(c => {
      if (c.cliente_id !== cliente_id || c.status === 'cancelada' || !c.data.startsWith(mes)) return;
      c.itens.forEach(i => { if (i.coberto_plano) n++; });
    });
    if (extra) extra.itens.forEach(i => { if (i.coberto_plano) n++; });
    return n;
  }
  // O plano do cliente cobre este serviço nesta comanda?
  function cobre(cliente_id, s, cmd) {
    const a = assinaturaDe(cliente_id);
    if (!a || cmd.data < a.desde) return false;
    const p = plano(a.plano_id);
    if (!p || !p.categorias.includes(s.categoria)) return false;
    if (!semeando && !situacaoAssinatura(a).cobre) return false;
    const dentro = S.comandas.includes(cmd) ? null : cmd;
    return usosNoMes(cliente_id, cmd.data.slice(0, 7), dentro) < p.usos_mes;
  }
  function vwClube() {
    const mes = hoje().slice(0, 7);
    return S.assinaturas.filter(a => a.status !== 'cancelada').map(a => {
      const p = plano(a.plano_id);
      return { a, cliente: cliente(a.cliente_id), plano: p, sit: situacaoAssinatura(a), usos: usosNoMes(a.cliente_id, mes) };
    });
  }
  // Clientes que já pagam avulso, com frequência, um serviço que algum plano cobre (últimos 90 dias)
  function candidatosClube() {
    const H = hoje(), de = F.addDias(H, -89), m = mapaRecorrencia();
    const planos = S.planos.filter(p => p.ativo !== false);
    const usos = {};
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.data < de) return;
      c.itens.forEach(i => {
        if (i.tipo !== 'servico' || i.coberto_plano) return;
        planos.forEach(p => {
          if (!p.categorias.includes(i.categoria)) return;
          const porCli = usos[c.cliente_id] = usos[c.cliente_id] || {};
          const u = porCli[p.id] = porCli[p.id] || { n: 0, valor: 0 };
          u.n++; u.valor += i.valor_liquido || 0;
        });
      });
    });
    const out = [];
    Object.entries(usos).forEach(([cid, porPlano]) => {
      if (assinaturaDe(cid) || !m[cid] || m[cid].status !== 'ativo') return;
      let melhor = null;
      Object.entries(porPlano).forEach(([pid, u]) => {
        const p = plano(pid), gasto_mes = u.valor / 3;
        // vale a pena para a cliente: usa pelo menos 4 vezes em 90 dias e já gasta perto do preço do plano
        if (u.n >= 4 && gasto_mes >= p.preco * 0.7 && (!melhor || gasto_mes > melhor.gasto_mes)) melhor = { plano: p, usos_90d: u.n, gasto_mes };
      });
      if (melhor) out.push(Object.assign({ cliente: cliente(cid), intervalo: m[cid].intervalo, barbeiro_pref: m[cid].barbeiro_pref }, melhor));
    });
    return out.sort((a, b) => b.gasto_mes - a.gasto_mes);
  }
  function mrr() { return S.assinaturas.filter(a => a.status !== 'cancelada').reduce((s, a) => s + (plano(a.plano_id) ? plano(a.plano_id).preco : 0), 0); }
  function vencimentoDe(comp, dia) { return comp + '-' + String(Math.min(28, dia)).padStart(2, '0'); }
  function garantirMensalidades() {
    const comp = hoje().slice(0, 7);
    let mudou = false;
    S.assinaturas.forEach(a => {
      if (a.status === 'cancelada' || a.desde.slice(0, 7) >= comp) return;
      if (S.mensalidades.some(m => m.assinatura_id === a.id && m.competencia === comp)) return;
      S.mensalidades.push({ id: uid('men'), assinatura_id: a.id, competencia: comp, valor: plano(a.plano_id).preco, vencimento: vencimentoDe(comp, a.dia_venc), pago_em: null, forma: null });
      mudou = true;
    });
    if (mudou) gravar();
  }
  function registrarMensalidade(id, forma) {
    exigirPerfil('admin', 'recepcao');
    const m = byId('mensalidades', id);
    if (!m) erro('Mensalidade não encontrada.');
    if (m.pago_em) erro('Essa mensalidade já está paga.');
    if (!F.FORMAS[forma] || forma === 'clube') erro('Escolha a forma de pagamento.');
    m.pago_em = hoje(); m.forma = forma;
    salvar();
  }
  function novaAssinatura(d) {
    exigirPerfil('admin', 'recepcao');
    const c = cliente(d.cliente_id), p = plano(d.plano_id);
    if (!c) erro('Escolha o cliente.');
    if (!p || p.ativo === false) erro('Escolha o plano.');
    if (assinaturaDe(c.id)) erro(`${c.nome} já tem um plano ativo.`);
    const dia = Math.round(d.dia_venc);
    if (!(dia >= 1 && dia <= 28)) erro('Dia de vencimento deve ser entre 1 e 28.');
    const H = hoje();
    const a = { id: uid('ass'), cliente_id: c.id, plano_id: p.id, desde: H, dia_venc: dia, status: 'ativa' };
    S.assinaturas.push(a);
    // Primeira mensalidade vence hoje e já entra paga se a forma foi informada
    S.mensalidades.push({ id: uid('men'), assinatura_id: a.id, competencia: H.slice(0, 7), valor: p.preco, vencimento: H,
      pago_em: d.forma ? H : null, forma: d.forma || null });
    salvar();
    return a;
  }
  function cancelarAssinatura(id) {
    exigirPerfil('admin', 'recepcao');
    const a = byId('assinaturas', id);
    a.status = 'cancelada'; a.cancelada_em = hoje();
    salvar();
  }
  function salvarPlano(d) {
    exigirPerfil('admin');
    if (!String(d.nome || '').trim()) erro('Informe o nome do plano.');
    if (!(d.preco > 0)) erro('Informe o preço mensal.');
    if (!(d.usos_mes >= 1)) erro('Informe quantos usos por mês o plano dá.');
    if (!d.categorias || !d.categorias.length) erro('Marque pelo menos um tipo de serviço coberto.');
    let p = d.id ? plano(d.id) : null;
    if (!p) { p = { id: uid('pl'), ativo: true }; S.planos.push(p); }
    Object.assign(p, { nome: d.nome.trim(), preco: F.r2(d.preco), usos_mes: Math.round(d.usos_mes), categorias: d.categorias, descricao: d.descricao || '', ativo: d.ativo !== false });
    salvar();
    return p;
  }

  // ---------------------------------------------------------------- comandas
  function itemServico(s, cmd) {
    const coberto = cobre(cmd.cliente_id, s, cmd);
    return { tipo: 'servico', ref_id: s.id, nome: s.nome, categoria: s.categoria, qtd: 1, preco: coberto ? 0 : s.preco, preco_tabela: s.preco, coberto_plano: coberto };
  }
  function itemProduto(p) {
    return { tipo: 'produto', ref_id: p.id, nome: p.nome, qtd: 1, preco: p.preco, preco_tabela: p.preco, custo: p.custo, coberto_plano: false };
  }
  function subtotal(c) { return F.r2(c.itens.reduce((s, i) => s + i.preco * i.qtd, 0)); }
  function totalComanda(c) { return F.r2(Math.max(0, subtotal(c) - (c.desconto || 0))); }
  function comandaAberta(id) {
    const c = comanda(id);
    if (!c || c.status !== 'aberta') erro('Esta comanda não está aberta.');
    exigirProprio(c.barbeiro_id);
    return c;
  }

  function abrirComanda(agId) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const a = agendamento(agId);
    if (!a) erro('Agendamento não encontrado.');
    exigirProprio(a.barbeiro_id);
    if (a.comanda_id) { const c0 = comanda(a.comanda_id); if (c0 && c0.status === 'aberta') return c0; }
    if (!EM_ABERTO.includes(a.status)) erro('Esse agendamento não está em aberto.');
    if (a.data !== hoje()) erro('Só dá para iniciar o atendimento no dia marcado.');
    const c = { id: uid('cmd'), numero: ++S.seq.comanda, agendamento_id: a.id, cliente_id: a.cliente_id, barbeiro_id: a.barbeiro_id,
      data: a.data, itens: [], desconto: 0, pagamentos: [], status: 'aberta', aberta_em: agora() };
    a.servicos.forEach(id => c.itens.push(itemServico(servico(id), c)));
    S.comandas.push(c);
    a.status = 'em_atendimento'; a.comanda_id = c.id;
    salvar();
    return c;
  }
  // Volta o agendamento para "confirmado" (começou o atendimento por engano)
  function desfazerInicio(id) {
    const c = comandaAberta(id);
    S.comandas.splice(S.comandas.indexOf(c), 1);
    const a = agendamento(c.agendamento_id);
    if (a) { a.status = 'confirmado'; a.comanda_id = null; }
    salvar();
  }
  function adicionarItem(id, tipo, refId) {
    const c = comandaAberta(id);
    if (tipo === 'servico') {
      const s = servico(refId);
      if (!s) erro('Serviço não encontrado.');
      c.itens.push(itemServico(s, c));
    } else {
      const p = produto(refId);
      if (!p) erro('Produto não encontrado.');
      const ja = c.itens.find(i => i.tipo === 'produto' && i.ref_id === p.id);
      if (ja) ja.qtd += 1; else c.itens.push(itemProduto(p));
    }
    salvar();
  }
  function removerItem(id, idx) { const c = comandaAberta(id); c.itens.splice(idx, 1); salvar(); }
  function alterarQtd(id, idx, qtd) {
    const c = comandaAberta(id);
    const q = Math.round(qtd);
    if (!(q >= 1)) erro('Quantidade inválida.');
    c.itens[idx].qtd = q;
    salvar();
  }
  function alterarPrecoItem(id, idx, preco) {
    exigirPerfil('admin');
    const c = comandaAberta(id);
    if (!(preco >= 0)) erro('Preço inválido.');
    c.itens[idx].preco = F.r2(preco);
    salvar();
  }
  function definirDesconto(id, v) {
    exigirPerfil('admin', 'recepcao');
    const c = comandaAberta(id);
    v = F.r2(v || 0);
    if (v < 0) erro('Desconto inválido.');
    if (v > subtotal(c)) erro(`O desconto não pode passar do subtotal (${F.moeda(subtotal(c))}).`);
    c.desconto = v;
    salvar();
  }
  // Grava valor líquido e comissão em cada item (o desconto é rateado entre os itens)
  function aplicarComissoes(c) {
    const sub = subtotal(c), fator = sub > 0 ? (sub - (c.desconto || 0)) / sub : 1;
    const b = barbeiro(c.barbeiro_id);
    c.itens.forEach(i => {
      i.valor_liquido = F.r2(i.preco * i.qtd * fator);
      i.comissao_pct = i.tipo === 'servico' ? b.comissao_servico : b.comissao_produto;
      const base = i.coberto_plano ? i.preco_tabela * i.qtd : i.valor_liquido;
      i.comissao_valor = F.r2(base * i.comissao_pct / 100);
      i.comissao_paga = null;
    });
  }
  function finalizarComanda(id, pagamentos) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const c = comandaAberta(id);
    if (!c.itens.length) erro('A comanda está vazia. Adicione pelo menos um serviço.');
    const total = totalComanda(c);
    const pags = (pagamentos || []).filter(p => p.valor > 0).map(p => ({ forma: p.forma, valor: F.r2(p.valor) }));
    const soma = F.r2(pags.reduce((s, p) => s + p.valor, 0));
    if (total > 0 && soma !== total) erro(`A soma dos pagamentos (${F.moeda(soma)}) é diferente do total (${F.moeda(total)}).`);
    if (total === 0 && soma > 0) erro('Esta comanda não tem valor a cobrar: não lance pagamento.');
    const porProduto = {};
    c.itens.filter(i => i.tipo === 'produto').forEach(i => { porProduto[i.ref_id] = (porProduto[i.ref_id] || 0) + i.qtd; });
    Object.entries(porProduto).forEach(([pid, q]) => {
      const p = produto(pid);
      if (p.estoque < q) erro(`Estoque insuficiente de ${p.nome}: tem ${p.estoque}, precisa de ${q}.`);
    });
    Object.entries(porProduto).forEach(([pid, q]) => {
      produto(pid).estoque -= q;
      S.movimentos.push({ id: uid('mov'), produto_id: pid, tipo: 'venda', quantidade: -q, comanda_id: c.id, em: agora() });
    });
    aplicarComissoes(c);
    Object.assign(c, { pagamentos: pags, total, status: 'finalizada', finalizada_em: agora(), usuario_id: usuario().id });
    const a = agendamento(c.agendamento_id);
    if (a) a.status = 'concluido';
    salvar();
    return c;
  }
  function cancelarComanda(id, motivo) {
    exigirPerfil('admin');
    const c = comanda(id);
    if (!c || c.status !== 'finalizada') erro('Só atendimentos finalizados podem ser cancelados.');
    if (!String(motivo || '').trim()) erro('Informe o motivo do cancelamento.');
    if (c.itens.some(i => i.comissao_paga)) erro('A comissão deste atendimento já foi paga à profissional. Não dá para cancelar.');
    c.itens.filter(i => i.tipo === 'produto').forEach(i => {
      produto(i.ref_id).estoque += i.qtd;
      S.movimentos.push({ id: uid('mov'), produto_id: i.ref_id, tipo: 'cancelamento', quantidade: i.qtd, comanda_id: c.id, em: agora() });
    });
    c.status = 'cancelada'; c.cancel_motivo = String(motivo).trim(); c.cancelada_em = agora();
    const a = agendamento(c.agendamento_id);
    if (a) { a.status = 'confirmado'; a.comanda_id = null; }
    salvar();
  }
  function comandasDoDia(data) { return S.comandas.filter(c => c.data === data); }

  // Próximo horário sugerido pela frequência do cliente, perto da mesma hora de hoje
  function sugestaoRetorno(c) {
    const r = recorrencia(c.cliente_id);
    const intervalo = Math.max(7, Math.min(60, Math.round(r.intervalo || 21)));
    const servs = c.itens.filter(i => i.tipo === 'servico').map(i => i.ref_id);
    if (!servs.length) return null;
    const dur = duracaoServicos(servs);
    const a = agendamento(c.agendamento_id);
    const alvo = a ? F.min(a.inicio) : agoraMin();
    const base = F.addDias(hoje(), intervalo);
    for (let k = 0; k < 10; k++) {
      const d = F.addDias(base, k);
      const livres = horariosLivres(c.barbeiro_id, d, dur);
      if (livres.length) {
        const melhor = livres.slice().sort((x, y) => Math.abs(x.mins - alvo) - Math.abs(y.mins - alvo))[0];
        return { data: d, inicio: melhor.hora, barbeiro_id: c.barbeiro_id, servicos: servs, intervalo };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- comissões e despesas
  function comissoes(bId, de, ate) {
    const r = { servicos: 0, produtos: 0, total: 0, a_pagar: 0, atendimentos: 0 };
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.barbeiro_id !== bId || c.data < de || c.data > ate) return;
      r.atendimentos++;
      c.itens.forEach(i => {
        r[i.tipo === 'servico' ? 'servicos' : 'produtos'] += i.comissao_valor || 0;
        r.total += i.comissao_valor || 0;
        if (!i.comissao_paga) r.a_pagar += i.comissao_valor || 0;
      });
    });
    ['servicos', 'produtos', 'total', 'a_pagar'].forEach(k => { r[k] = F.r2(r[k]); });
    return r;
  }
  function fecharComissao(bId, de, ate) {
    exigirPerfil('admin');
    const itens = [];
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.barbeiro_id !== bId || c.data < de || c.data > ate) return;
      c.itens.forEach(i => { if (!i.comissao_paga && i.comissao_valor > 0) itens.push(i); });
    });
    const valor = F.r2(itens.reduce((s, i) => s + i.comissao_valor, 0));
    if (!valor) erro('Não há comissão a pagar nesse período.');
    const pc = { id: uid('pc'), barbeiro_id: bId, de, ate, valor, pago_em: hoje() };
    itens.forEach(i => { i.comissao_paga = pc.id; });
    S.pagamentos_comissao.push(pc);
    salvar();
    return pc;
  }
  function lancarDespesa(d) {
    exigirPerfil('admin');
    if (!String(d.descricao || '').trim()) erro('Informe a descrição da despesa.');
    if (!(d.valor > 0)) erro('Informe o valor da despesa.');
    if (!d.data) erro('Informe a data.');
    S.despesas.push({ id: uid('desp'), data: d.data, descricao: d.descricao.trim(), categoria: d.categoria || 'Outros', valor: F.r2(d.valor) });
    salvar();
  }
  function excluirDespesa(id) { exigirPerfil('admin'); S.despesas = S.despesas.filter(x => x.id !== id); salvar(); }

  // ---------------------------------------------------------------- cadastros
  function salvarCliente(d) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    const nome = String(d.nome || '').trim();
    const w = digitos(d.whatsapp);
    if (nome.length < 2) erro('Informe o nome do cliente.');
    if (w.length < 10 || w.length > 11) erro('WhatsApp inválido: informe DDD + número.');
    const dup = S.clientes.find(x => digitos(x.whatsapp) === w && x.id !== d.id);
    if (dup) erro(`Esse WhatsApp já é do cliente ${dup.nome}.`);
    let c = d.id ? cliente(d.id) : null;
    if (!c) { c = { id: uid('cli'), criado_em: agora(), origem: 'balcao' }; S.clientes.push(c); }
    Object.assign(c, { nome, whatsapp: w, nascimento: d.nascimento || null, obs: String(d.obs || '').trim(), aceita_msg: d.aceita_msg !== false });
    salvar();
    return c;
  }
  function salvarServico(d) {
    exigirPerfil('admin');
    if (!String(d.nome || '').trim()) erro('Informe o nome do serviço.');
    if (!(d.duracao >= 5)) erro('Informe a duração em minutos.');
    if (!(d.preco >= 0)) erro('Informe o preço.');
    let s = d.id ? servico(d.id) : null;
    if (!s) { s = { id: uid('srv') }; S.servicos.push(s); }
    Object.assign(s, { nome: d.nome.trim(), categoria: d.categoria, duracao: Math.round(d.duracao), preco: F.r2(d.preco), no_link: d.no_link !== false, ativo: d.ativo !== false });
    salvar();
    return s;
  }
  function salvarProduto(d) {
    exigirPerfil('admin');
    if (!String(d.nome || '').trim()) erro('Informe o nome do produto.');
    if (!(d.preco > 0)) erro('Informe o preço de venda.');
    let p = d.id ? produto(d.id) : null;
    if (!p) { p = { id: uid('prd'), estoque: 0 }; S.produtos.push(p); }
    Object.assign(p, { nome: d.nome.trim(), preco: F.r2(d.preco), custo: F.r2(d.custo || 0), estoque_minimo: Math.round(d.estoque_minimo || 0), ativo: d.ativo !== false });
    salvar();
    return p;
  }
  function entradaEstoque(id, qtd) {
    exigirPerfil('admin');
    const q = Math.round(qtd);
    if (!(q > 0)) erro('Informe a quantidade que chegou.');
    const p = produto(id);
    p.estoque += q;
    S.movimentos.push({ id: uid('mov'), produto_id: id, tipo: 'entrada', quantidade: q, em: agora() });
    salvar();
  }
  function salvarBarbeiro(d) {
    exigirPerfil('admin');
    if (!String(d.nome || '').trim()) erro('Informe o nome da profissional.');
    if (!(d.comissao_servico >= 0 && d.comissao_servico <= 100)) erro('Comissão de serviço deve ser entre 0 e 100%.');
    if (!(d.comissao_produto >= 0 && d.comissao_produto <= 100)) erro('Comissão de produto deve ser entre 0 e 100%.');
    if ((d.almoco_inicio && !d.almoco_fim) || (d.almoco_inicio && F.min(d.almoco_fim) <= F.min(d.almoco_inicio))) erro('Horário de almoço inválido.');
    if (!d.servicos || !d.servicos.length) erro('Marque pelo menos um serviço que a profissional faz.');
    let b = d.id ? barbeiro(d.id) : null;
    if (!b) { b = { id: uid('bar'), ativo: true }; S.barbeiros.push(b); }
    Object.assign(b, { nome: d.nome.trim(), cor: d.cor || '#a8325e', comissao_servico: d.comissao_servico, comissao_produto: d.comissao_produto,
      almoco_inicio: d.almoco_inicio || null, almoco_fim: d.almoco_fim || null, folgas: d.folgas || [], ativo: d.ativo !== false, obs: d.obs || '',
      servicos: d.servicos });
    salvar();
    return b;
  }
  function salvarBloqueio(d) {
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    exigirProprio(d.barbeiro_id);
    if (!d.data) erro('Informe o dia.');
    if (!String(d.motivo || '').trim()) erro('Informe o motivo (folga, médico, curso...).');
    if (!d.dia_todo && (!d.inicio || !d.fim || F.min(d.fim) <= F.min(d.inicio))) erro('Informe o horário de início e fim.');
    const ini = d.dia_todo ? 0 : F.min(d.inicio), fim = d.dia_todo ? 24 * 60 : F.min(d.fim);
    const choque = agsDoDia(d.data).find(a => a.barbeiro_id === d.barbeiro_id && EM_ABERTO.includes(a.status) && ini < F.min(a.fim) && fim > F.min(a.inicio));
    if (choque) erro(`Já existe agendamento nesse período (${choque.inicio}, ${cliente(choque.cliente_id).nome}). Remarque antes de bloquear.`);
    S.bloqueios.push({ id: uid('blq'), barbeiro_id: d.barbeiro_id, data: d.data, dia_todo: !!d.dia_todo, inicio: d.dia_todo ? null : d.inicio, fim: d.dia_todo ? null : d.fim, motivo: d.motivo.trim() });
    salvar();
  }
  function excluirBloqueio(id) {
    const bl = byId('bloqueios', id);
    exigirPerfil('admin', 'recepcao', 'barbeiro');
    exigirProprio(bl.barbeiro_id);
    S.bloqueios = S.bloqueios.filter(x => x.id !== id);
    salvar();
  }
  function salvarLoja(d) {
    exigirPerfil('admin');
    if (!String(d.nome || '').trim()) erro('Informe o nome do salão.');
    Object.assign(S.loja, d);
    salvar();
  }
  function salvarHorarios(h) {
    exigirPerfil('admin');
    Object.entries(h).forEach(([dia, v]) => {
      if (v && F.min(v.fecha) <= F.min(v.abre)) erro(`${F.DIAS_LONGOS[dia]}: o horário de fechar precisa ser depois do de abrir.`);
    });
    S.loja.horarios = h;
    salvar();
  }
  function salvarUsuario(d) {
    exigirPerfil('admin');
    const u = byId('usuarios', d.id);
    if (u.id === usuario().id && d.perfil !== 'admin') erro('Você não pode tirar o seu próprio acesso de administrador.');
    if (d.perfil === 'barbeiro' && !d.barbeiro_id) erro('Escolha qual profissional é esta pessoa.');
    Object.assign(u, { perfil: d.perfil, barbeiro_id: d.barbeiro_id || null });
    salvar();
  }

  // ---------------------------------------------------------------- views
  function mapaRecorrencia() {
    if (cache.rec) return cache.rec;
    const H = hoje(), m = {};
    S.clientes.forEach(c => { m[c.id] = { visitas: 0, dias: [], gasto: 0, faltas: 0, porBarbeiro: {}, proximo: null }; });
    S.comandas.forEach(c => {
      const r = m[c.cliente_id];
      if (!r || c.status !== 'finalizada') return;
      r.visitas++; r.dias.push(c.data); r.gasto += c.total;
      r.porBarbeiro[c.barbeiro_id] = (r.porBarbeiro[c.barbeiro_id] || 0) + 1;
    });
    S.agendamentos.forEach(a => {
      const r = m[a.cliente_id];
      if (!r) return;
      if (a.status === 'faltou') r.faltas++;
      if (EM_ABERTO.includes(a.status) && !jaPassou(a) && (!r.proximo || a.data + a.inicio < r.proximo.data + r.proximo.inicio)) r.proximo = a;
    });
    Object.values(m).forEach(r => {
      r.dias.sort();
      r.primeira = r.dias[0] || null;
      r.ultima = r.dias[r.dias.length - 1] || null;
      r.intervalo = r.dias.length >= 2 ? F.diasEntre(r.primeira, r.ultima) / (r.dias.length - 1) : null;
      r.dias_sem_vir = r.ultima ? F.diasEntre(r.ultima, H) : null;
      r.ticket = r.visitas ? r.gasto / r.visitas : 0;
      r.barbeiro_pref = Object.keys(r.porBarbeiro).sort((x, y) => r.porBarbeiro[y] - r.porBarbeiro[x])[0] || null;
      if (!r.visitas) r.status = 'novo';
      else if (r.proximo) r.status = r.visitas === 1 ? 'novo' : 'ativo';
      else if (r.visitas === 1) r.status = r.dias_sem_vir > 45 ? 'sumido' : 'novo';
      else {
        const ref = Math.max(r.intervalo, 7);
        r.status = r.dias_sem_vir > Math.max(2 * ref, 45) ? 'sumido' : r.dias_sem_vir > 1.5 * ref ? 'em_risco' : 'ativo';
      }
    });
    cache.rec = m;
    return m;
  }
  function recorrencia(id) { return mapaRecorrencia()[id] || { visitas: 0, status: 'novo' }; }
  function vwClientes() {
    const m = mapaRecorrencia();
    const ass = {};
    S.assinaturas.forEach(a => { if (a.status !== 'cancelada') ass[a.cliente_id] = a; });
    return S.clientes.map(c => Object.assign({}, m[c.id], { cliente: c, assinatura: ass[c.id] || null }));
  }
  function buscarClientes(q, n = 8) {
    const t = F.semAcento(q.trim()), dig = digitos(q);
    const m = mapaRecorrencia();
    return S.clientes.filter(c => F.semAcento(c.nome).includes(t) || (dig.length >= 3 && c.whatsapp.includes(dig)))
      .sort((a, b) => (F.semAcento(b.nome).startsWith(t) - F.semAcento(a.nome).startsWith(t)) || ((m[b.id].ultima || '') > (m[a.id].ultima || '') ? 1 : -1))
      .slice(0, n);
  }
  function historicoCliente(id) {
    return S.agendamentos.filter(a => a.cliente_id === id).sort((x, y) => (y.data + y.inicio).localeCompare(x.data + x.inicio));
  }

  function faturamento(de, ate, bId) {
    const r = { servicos: 0, produtos: 0, total: 0, atendimentos: 0, com_produto: 0, por_forma: {}, clube: 0 };
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.data < de || c.data > ate || (bId && c.barbeiro_id !== bId)) return;
      r.atendimentos++;
      r.total += c.total;
      let prod = false;
      c.itens.forEach(i => { if (i.tipo === 'servico') r.servicos += i.valor_liquido; else { r.produtos += i.valor_liquido; prod = true; } });
      if (prod) r.com_produto++;
      c.pagamentos.forEach(p => { r.por_forma[p.forma] = (r.por_forma[p.forma] || 0) + p.valor; });
    });
    if (!bId) S.mensalidades.forEach(m => { if (m.pago_em && m.pago_em >= de && m.pago_em <= ate) r.clube += m.valor; });
    r.ticket = r.atendimentos ? r.total / r.atendimentos : 0;
    return r;
  }
  function vendasPorDia(n) {
    const H = hoje(), out = [];
    const porDia = {};
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada') return;
      const d = porDia[c.data] = porDia[c.data] || { faturamento: 0, atendimentos: 0 };
      d.faturamento += c.total; d.atendimentos++;
    });
    for (let i = n - 1; i >= 0; i--) {
      const dia = F.addDias(H, -i);
      out.push(Object.assign({ dia }, porDia[dia] || { faturamento: 0, atendimentos: 0 }));
    }
    return out;
  }
  function ocupacao(de, ate, bId) {
    let disp = 0, occ = 0;
    const lista = bId ? [barbeiro(bId)] : barbeirosAtivos();
    for (let d = de; d <= ate; d = F.addDias(d, 1)) {
      lista.forEach(b => {
        disp += minutosDisponiveis(b, d);
        agsDoDia(d).forEach(a => { if (a.barbeiro_id === b.id && OCUPA_TAXA.includes(a.status)) occ += F.min(a.fim) - F.min(a.inicio); });
      });
    }
    return { disp, occ, pct: disp ? Math.min(100, occ / disp * 100) : 0 };
  }
  // Ocupação por dia da semana × hora nas últimas semanas
  function heatmap(dias = 28) {
    const H = hoje();
    const horas = [];
    let hMin = 24, hMax = 0;
    Object.values(S.loja.horarios).forEach(h => { if (h) { hMin = Math.min(hMin, Math.floor(F.min(h.abre) / 60)); hMax = Math.max(hMax, Math.ceil(F.min(h.fecha) / 60)); } });
    for (let h = hMin; h < hMax; h++) horas.push(h);
    const disp = {}, occ = {};
    for (let i = dias; i >= 1; i--) {
      const d = F.addDias(H, -i), dw = F.parseData(d).getDay();
      if (!horarioDia(d)) continue;
      disp[dw] = disp[dw] || {}; occ[dw] = occ[dw] || {};
      barbeirosAtivos().forEach(b => {
        const ex = expediente(b, d);
        if (!ex) return;
        const ags = agsDoDia(d).filter(a => a.barbeiro_id === b.id && OCUPA_TAXA.includes(a.status));
        horas.forEach(h => {
          const w0 = h * 60, w1 = w0 + 60;
          const av = sobrepoe(w0, w1, ex.abre, ex.fecha) - ex.pausas.reduce((s, p) => s + sobrepoe(w0, w1, p.inicio, p.fim), 0);
          if (av <= 0) return;
          disp[dw][h] = (disp[dw][h] || 0) + av;
          occ[dw][h] = (occ[dw][h] || 0) + ags.reduce((s, a) => s + sobrepoe(w0, w1, F.min(a.inicio), F.min(a.fim)), 0);
        });
      });
    }
    const linhas = [1, 2, 3, 4, 5, 6, 0].filter(dw => disp[dw]).map(dw => ({
      dow: dw, label: F.DIAS_LONGOS[dw].slice(0, 3),
      cells: horas.map(h => disp[dw][h] ? { h, pct: Math.min(100, occ[dw][h] / disp[dw][h] * 100), disp: disp[dw][h], occ: occ[dw][h] } : null)
    }));
    return { horas, linhas };
  }
  function faltas(de, ate) {
    let qtd = 0, valor = 0, concluidos = 0;
    S.agendamentos.forEach(a => {
      if (a.data < de || a.data > ate) return;
      if (a.status === 'faltou') { qtd++; valor += precoServicos(a.servicos); }
      if (a.status === 'concluido') concluidos++;
    });
    return { qtd, valor, taxa: qtd + concluidos ? qtd / (qtd + concluidos) * 100 : 0 };
  }
  function faltasBarbeiro(bId, de, ate) {
    return S.agendamentos.filter(a => a.barbeiro_id === bId && a.status === 'faltou' && a.data >= de && a.data <= ate).length;
  }
  function producaoBarbeiros(de, ate) {
    const H = hoje(), m = mapaRecorrencia();
    return barbeirosAtivos().map(b => ({
      b, fat: faturamento(de, ate, b.id), ocup: ocupacao(de, ate > H ? H : ate, b.id), faltas: faltasBarbeiro(b.id, de, ate),
      com: comissoes(b.id, de, ate),
      fieis: S.clientes.filter(c => m[c.id].barbeiro_pref === b.id && ['ativo', 'novo'].includes(m[c.id].status) && m[c.id].visitas >= 2).length
    }));
  }

  function resumoPainel() {
    const H = hoje(), mes1 = H.slice(0, 8) + '01';
    const clientes = vwClientes();
    const cont = { novo: 0, ativo: 0, em_risco: 0, sumido: 0 };
    clientes.forEach(c => { cont[c.status]++; });
    const clube = vwClube();
    // mesmo dia da semana passada, só até a hora de agora (comparação justa no meio do dia)
    const d7 = F.addDias(H, -7), agM = agoraMin();
    const semanaPassada = S.comandas.filter(c => c.status === 'finalizada' && c.data === d7 && F.min(F.hora(c.finalizada_em)) <= agM)
      .reduce((s, c) => s + c.total, 0);
    return {
      hoje: faturamento(H, H), semana_passada: { total: semanaPassada },
      mes: faturamento(mes1, H), ocup7: ocupacao(F.addDias(H, -6), H), ocup_prox7: ocupacao(F.addDias(H, 1), F.addDias(H, 7)),
      faltas30: faltas(F.addDias(H, -29), H), mrr: mrr(), assinantes: clube.length,
      atrasadas: clube.filter(x => x.sit.status === 'atrasada'), clientes: cont,
      agenda_hoje: agsDoDia(H).filter(a => a.status !== 'cancelado')
    };
  }

  // Cartões de "decisão recomendada", ordenados pelo impacto em R$
  function recomendacoes() {
    const H = hoje(), out = [];
    const f30 = faturamento(F.addDias(H, -29), H);
    const ticket = f30.ticket || 45;
    const m = mapaRecorrencia();

    // 1. horário ocioso (dia da semana × turno)
    const hm = heatmap(28);
    const turnos = [['de manhã', 0, 12], ['à tarde', 12, 17], ['à noite', 17, 24]];
    let pior = null, totD = 0, totO = 0;
    hm.linhas.forEach(l => turnos.forEach(([nome, a, z]) => {
      let d = 0, o = 0;
      l.cells.forEach(c => { if (c && c.h >= a && c.h < z) { d += c.disp; o += c.occ; } });
      totD += d; totO += o;
      if (d >= 240 * 4) { const pct = o / d * 100; if (!pior || pct < pior.pct) pior = { dia: F.DIAS_LONGOS[l.dow], nome, pct, d, o }; }
    }));
    const media = totD ? totO / totD * 100 : 0;
    if (pior && pior.pct < 55) {
      const ganho = Math.max(0, (0.6 * pior.d - pior.o) / 4) / 40 * ticket * 4.3; // minutos/semana → atendimentos → R$/mês
      out.push({ id: 'ocioso', tone: 'tone-blue', icon: 'clock', titulo: `${pior.dia} ${pior.nome}: cadeira vazia`,
        texto: `A agenda fica só ${F.num(pior.pct, 0)}% ocupada nesse horário (média do salão: ${F.num(media, 0)}%). Crie uma promoção de 15% só nesse horário ("${pior.dia} da Beleza") e divulgue no WhatsApp e no Instagram.`,
        valor: ganho, impacto: `até + ${F.moeda(ganho)}/mês se chegar a 60%`, acao: { label: 'Ver mapa de ocupação', go: 'painel?foco=heat' } });
    }
    // 2. clientes sumidos
    const sumidos = S.clientes.filter(c => m[c.id].status === 'sumido' && m[c.id].visitas >= 2);
    if (sumidos.length) {
      const potencial = sumidos.reduce((s, c) => s + 30 / Math.max(m[c.id].intervalo || 30, 10) * (m[c.id].ticket || ticket), 0) / 2;
      out.push({ id: 'sumidos', tone: 'tone-red', icon: 'userX', titulo: `${sumidos.length} clientes sumiram`,
        texto: `Eram clientes de casa (vinham em média a cada ${F.num(sumidos.reduce((s, c) => s + (m[c.id].intervalo || 0), 0) / sumidos.length, 0)} dias) e não aparecem há mais de 45 dias. Mande a mensagem "sentimos sua falta" com o link de agendamento.`,
        valor: potencial, impacto: `+ ${F.moeda(potencial)}/mês se metade voltar`, acao: { label: 'Chamar de volta', go: 'clientes?f=sumido' } });
    }
    // 3. faltas
    const fal = faltas(F.addDias(H, -29), H);
    if (fal.taxa >= 4) {
      out.push({ id: 'faltas', tone: 'tone-warn', icon: 'alert', titulo: `Faltas custaram ${F.moeda(fal.valor)} em 30 dias`,
        texto: `${fal.qtd} clientes marcaram e não vieram (${F.num(fal.taxa, 1)}% da agenda). Envie lembrete na véspera e peça confirmação; depois de 2 faltas, peça um sinal no Pix para agendar.`,
        valor: fal.valor * 0.6, impacto: `recuperar ~${F.moeda(fal.valor * 0.6)}/mês`, acao: { label: 'Lembretes de amanhã', go: 'agenda?data=' + F.addDias(H, 1) + '&lembretes=1' } });
    }
    // 4. candidatos ao clube
    const candidatos = candidatosClube();
    if (candidatos.length >= 3) {
      const precoMedio = candidatos.reduce((s, x) => s + x.plano.preco, 0) / candidatos.length;
      const ganho = Math.round(candidatos.length * 0.3) * precoMedio;
      const porPlano = {};
      candidatos.forEach(x => { porPlano[x.plano.nome] = (porPlano[x.plano.nome] || 0) + 1; });
      out.push({ id: 'clube', tone: 'tone-lime', icon: 'crown', titulo: `${candidatos.length} clientes pagariam menos no clube`,
        texto: `Elas já gastam por mês quase o preço de um plano, pagando avulso (${Object.entries(porPlano).map(([n, q]) => q + ' no ' + n).join(', ')}). Ofereça o plano no fim do atendimento: receita garantida todo mês.`,
        valor: ganho, impacto: `+ ${F.moeda(ganho)} de MRR se 30% aderirem`, acao: { label: 'Ver candidatos', go: 'clube?aba=candidatos' } });
    }
    // 5. mensalidades atrasadas
    const atras = vwClube().filter(x => x.sit.status === 'atrasada');
    if (atras.length) {
      const v = atras.reduce((s, x) => s + x.sit.em_aberto, 0);
      out.push({ id: 'atrasadas', tone: 'tone-red', icon: 'banknote', titulo: `${F.moeda(v)} de mensalidades atrasadas`,
        texto: `${atras.length} assinante(s) com mensalidade vencida. Cobre pelo WhatsApp; com mais de 10 dias de atraso o plano deixa de cobrir os serviços.`,
        valor: v, impacto: `${F.moeda(v)} a receber`, acao: { label: 'Cobrar assinantes', go: 'clube?aba=atrasadas' } });
    }
    // 6. venda de produtos
    if (f30.atendimentos >= 30) {
      const taxa = f30.com_produto / f30.atendimentos * 100;
      if (taxa < 20) {
        const ticketProd = f30.com_produto ? f30.produtos / f30.com_produto : 40;
        const ganho = (0.2 - taxa / 100) * f30.atendimentos * ticketProd;
        out.push({ id: 'produtos', tone: 'tone-violet', icon: 'package', titulo: `Só ${F.num(taxa, 0)}% levam produto`,
          texto: `De cada 10 atendimentos, ${F.num(taxa / 10, 1)} saem com máscara, óleo ou esmalte. Combine com a equipe de indicar o produto usado no atendimento; meta de 20%.`,
          valor: ganho, impacto: `+ ${F.moeda(ganho)}/mês na meta`, acao: { label: 'Ver produção da equipe', go: 'equipe' } });
      }
    }
    // 7. amanhã sem confirmação
    const amanha = F.addDias(H, 1);
    const pend = lembretesPendentes(amanha);
    if (pend.length) {
      const v = pend.reduce((s, a) => s + precoServicos(a.servicos), 0) * Math.max(fal.taxa, 5) / 100;
      out.push({ id: 'lembretes', tone: 'tone-green', icon: 'message', titulo: `${pend.length} horários de amanhã sem confirmação`,
        texto: 'Mande o lembrete agora: quem confirma quase não falta, e quem desmarca libera o horário para outro cliente.',
        valor: v, impacto: `${pend.length} horário(s) para confirmar`, acao: { label: 'Enviar lembretes', go: 'agenda?data=' + amanha + '&lembretes=1' } });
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
    return String(S.loja.mensagens[tipo] || '').replace(/\{(\w+)\}/g, (m0, k) => (vars[k] != null ? vars[k] : m0));
  }
  function msgAgendamento(a, tipo) {
    const c = cliente(a.cliente_id), b = barbeiro(a.barbeiro_id);
    return mensagem(tipo, { nome: primeiroNome(c.nome), salao: S.loja.nome, quando: quando(a.data), hora: a.inicio,
      profissional: primeiroNome(b.nome), servicos: nomesServicos(a.servicos).toLowerCase(), link: S.loja.link });
  }
  function msgCliente(c, tipo) {
    const r = recorrencia(c.id);
    return mensagem(tipo, { nome: primeiroNome(c.nome), salao: S.loja.nome, dias: r.dias_sem_vir == null ? '' : r.dias_sem_vir, link: S.loja.link });
  }

  // ---------------------------------------------------------------- seed (dados de demonstração)
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const NOMES = ['Ana', 'Maria', 'Juliana', 'Fernanda', 'Patrícia', 'Aline', 'Camila', 'Amanda', 'Bruna', 'Jéssica', 'Letícia', 'Mariana',
    'Gabriela', 'Larissa', 'Vanessa', 'Tatiane', 'Priscila', 'Renata', 'Cristiane', 'Daniela', 'Carolina', 'Beatriz', 'Isabela', 'Luana',
    'Natália', 'Rafaela', 'Sandra', 'Simone', 'Débora', 'Elaine', 'Fabiana', 'Helena', 'Kátia', 'Lúcia', 'Márcia', 'Michele', 'Paula',
    'Raquel', 'Sabrina', 'Thaís', 'Valéria', 'Vitória', 'Yasmin', 'Sofia', 'Alice', 'Laura', 'Manuela', 'Giovana', 'Rosana', 'Silvia'];
  const NOMES_M = ['João', 'Pedro', 'Lucas', 'Gabriel', 'Rafael', 'Felipe', 'Bruno', 'Carlos', 'André', 'Marcelo', 'Diego', 'Ricardo'];
  const SOBRENOMES = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Rodrigues', 'Almeida', 'Nascimento',
    'Carvalho', 'Araújo', 'Ribeiro', 'Gomes', 'Martins', 'Rocha', 'Barbosa', 'Melo', 'Cardoso', 'Teixeira', 'Correia', 'Moraes', 'Freitas',
    'Batista', 'Dias', 'Castro', 'Campos', 'Vieira', 'Monteiro', 'Mendes', 'Ramos', 'Nunes', 'Pinto', 'Moreira'];
  const OBS = ['Coloração 7.1 + OX 20 vol, pausa de 35 min', 'Alergia a henna', 'Unha quadrada, gosta de esmalte nude',
    'Fez progressiva: shampoo sem sulfato', 'Escova modelada nas pontas', 'Couro cabeludo sensível', 'Gosta de café sem açúcar',
    'Mechas: tom 9 dourado, papel fino', 'Sobrancelha fina, não tirar de cima', 'Cutícula sensível: só empurrar'];
  // Hábitos por grupo de serviço: [serviços, intervalo mínimo, intervalo máximo, peso]
  const ROTINAS = {
    unhas: [[['s12'], 14, 18, 50], [['s10'], 7, 12, 25], [['s13'], 18, 24, 15], [['s14'], 21, 28, 10]],
    cabelo: [[['s2'], 6, 10, 20], [['s1'], 45, 75, 30], [['s5'], 30, 40, 22], [['s3'], 40, 60, 10], [['s4'], 15, 25, 6], [['s7'], 100, 130, 5], [['s6'], 90, 120, 4]],
    rosto: [[['s15'], 18, 25, 45], [['s16'], 25, 32, 15], [['s18'], 25, 35, 22], [['s19'], 30, 45, 10], [['s17'], 18, 25, 8]]
  };
  const PROF = { unhas: [['b3', 55], ['b4', 45]], cabelo: [['b1', 45], ['b2', 55]], rosto: [['b5', 1]] };

  function gerarSeed() {
    const R = rng(1987);
    const entre = (a, b) => a + Math.floor(R() * (b - a + 1));
    const pick = arr => arr[Math.floor(R() * arr.length)];
    const pickW = pares => { let t = pares.reduce((s, p) => s + p[1], 0) * R(); for (const p of pares) { t -= p[1]; if (t <= 0) return p[0]; } return pares[pares.length - 1][0]; };
    const H = hoje(), agM = agoraMin(), mesAtual = H.slice(0, 7);
    const HIST = 120, FUT = 10;
    const dia = off => F.addDias(H, off);

    semeando = true;
    cache = {};
    S = {
      versao: VERSAO, gerado_em: H, alterado: false,
      loja: {
        nome: 'Studio Aurora', bairro: 'Perequê', endereco: 'Av. Principal, 450 · Perequê', whatsapp: '13991237788',
        link: 'datalyse.com.br/agendar/studio-aurora', intervalo: 15, antecedencia_min: 60,
        horarios: { 0: null, 1: null, 2: { abre: '09:00', fecha: '19:00' }, 3: { abre: '09:00', fecha: '19:00' },
          4: { abre: '09:00', fecha: '19:00' }, 5: { abre: '09:00', fecha: '19:00' }, 6: { abre: '08:00', fecha: '17:00' } },
        mensagens: {
          lembrete: 'Oi, {nome}! Passando para lembrar do seu horário no {salao} {quando} às {hora} com {profissional} ({servicos}). Posso confirmar?',
          confirmacao: 'Agendado, {nome}! Seu horário no {salao} ficou para {quando} às {hora} com {profissional} ({servicos}). Se precisar remarcar, é só responder aqui.',
          sumido: 'Oi, {nome}! Que saudade de você aqui no {salao}: já faz {dias} dias desde a sua última visita. Vamos marcar? É rapidinho pelo link: {link}',
          aniversario: 'Feliz aniversário, {nome}! O {salao} te deseja um dia lindo. Neste mês você ganha 20% de desconto em qualquer serviço.',
          retorno: 'Obrigada pela visita, {nome}! Seu próximo horário no {salao} ficou para {quando} às {hora} com {profissional}. Até lá!',
          cobranca: 'Oi, {nome}! A mensalidade do seu clube no {salao} está em aberto. Pode acertar no Pix ou aqui na recepção. Obrigada!'
        }
      },
      usuarios: [
        { id: 'u1', nome: 'Juliana Alves', perfil: 'admin', barbeiro_id: 'b1', ativo: true },
        { id: 'u2', nome: 'Larissa Costa', perfil: 'recepcao', barbeiro_id: null, ativo: true },
        { id: 'u3', nome: 'Camila Rocha', perfil: 'barbeiro', barbeiro_id: 'b2', ativo: true },
        { id: 'u4', nome: 'Patrícia Lima', perfil: 'barbeiro', barbeiro_id: 'b3', ativo: true },
        { id: 'u5', nome: 'Bianca Torres', perfil: 'barbeiro', barbeiro_id: 'b4', ativo: true },
        { id: 'u6', nome: 'Renata Souza', perfil: 'barbeiro', barbeiro_id: 'b5', ativo: true }
      ],
      usuario_atual: 'u1',
      barbeiros: [
        { id: 'b1', nome: 'Juliana Alves', cor: '#a8325e', comissao_servico: 0, comissao_produto: 0, almoco_inicio: '12:00', almoco_fim: '13:00', folgas: [], ativo: true,
          obs: 'Dona · cabeleireira e colorista', servicos: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'] },
        { id: 'b2', nome: 'Camila Rocha', cor: '#7656d6', comissao_servico: 50, comissao_produto: 10, almoco_inicio: '12:30', almoco_fim: '13:30', folgas: [], ativo: true,
          obs: 'Cabeleireira', servicos: ['s1', 's2', 's3', 's4', 's5', 's8', 's9'] },
        { id: 'b3', nome: 'Patrícia Lima', cor: '#2bb3a3', comissao_servico: 50, comissao_produto: 10, almoco_inicio: '12:00', almoco_fim: '13:00', folgas: [], ativo: true,
          obs: 'Manicure e pedicure', servicos: ['s10', 's11', 's12', 's13', 's14'] },
        { id: 'b4', nome: 'Bianca Torres', cor: '#d17a3a', comissao_servico: 50, comissao_produto: 10, almoco_inicio: '13:00', almoco_fim: '14:00', folgas: [2], ativo: true,
          obs: 'Manicure e nail designer', servicos: ['s10', 's11', 's12', 's13', 's14'] },
        { id: 'b5', nome: 'Renata Souza', cor: '#c98a06', comissao_servico: 45, comissao_produto: 10, almoco_inicio: '12:30', almoco_fim: '13:30', folgas: [], ativo: true,
          obs: 'Sobrancelha e estética', servicos: ['s15', 's16', 's17', 's18', 's19', 's20'] }
      ],
      servicos: [
        { id: 's1', nome: 'Corte feminino', categoria: 'cabelo', duracao: 50, preco: 80, no_link: true, ativo: true },
        { id: 's2', nome: 'Escova', categoria: 'escova', duracao: 45, preco: 55, no_link: true, ativo: true },
        { id: 's3', nome: 'Corte + escova', categoria: 'cabelo', duracao: 80, preco: 120, no_link: true, ativo: true },
        { id: 's4', nome: 'Hidratação', categoria: 'tratamento', duracao: 40, preco: 70, no_link: true, ativo: true },
        { id: 's5', nome: 'Coloração (raiz)', categoria: 'quimica', duracao: 90, preco: 150, no_link: true, ativo: true },
        { id: 's6', nome: 'Mechas / luzes', categoria: 'quimica', duracao: 180, preco: 350, no_link: false, ativo: true },
        { id: 's7', nome: 'Progressiva', categoria: 'quimica', duracao: 150, preco: 250, no_link: false, ativo: true },
        { id: 's8', nome: 'Penteado', categoria: 'cabelo', duracao: 60, preco: 120, no_link: true, ativo: true },
        { id: 's9', nome: 'Corte masculino', categoria: 'cabelo', duracao: 30, preco: 45, no_link: true, ativo: true },
        { id: 's10', nome: 'Manicure', categoria: 'unhas', duracao: 40, preco: 35, no_link: true, ativo: true },
        { id: 's11', nome: 'Pedicure', categoria: 'unhas', duracao: 45, preco: 40, no_link: true, ativo: true },
        { id: 's12', nome: 'Pé e mão', categoria: 'unhas', duracao: 80, preco: 70, no_link: true, ativo: true },
        { id: 's13', nome: 'Esmaltação em gel', categoria: 'unhas_gel', duracao: 60, preco: 70, no_link: true, ativo: true },
        { id: 's14', nome: 'Alongamento em gel', categoria: 'unhas_gel', duracao: 120, preco: 160, no_link: true, ativo: true },
        { id: 's15', nome: 'Design de sobrancelha', categoria: 'sobrancelha', duracao: 30, preco: 45, no_link: true, ativo: true },
        { id: 's16', nome: 'Sobrancelha com henna', categoria: 'sobrancelha', duracao: 45, preco: 60, no_link: true, ativo: true },
        { id: 's17', nome: 'Depilação de buço', categoria: 'depilacao', duracao: 15, preco: 20, no_link: true, ativo: true },
        { id: 's18', nome: 'Depilação de pernas', categoria: 'depilacao', duracao: 45, preco: 70, no_link: true, ativo: true },
        { id: 's19', nome: 'Limpeza de pele', categoria: 'estetica', duracao: 75, preco: 150, no_link: true, ativo: true },
        { id: 's20', nome: 'Maquiagem', categoria: 'estetica', duracao: 60, preco: 150, no_link: true, ativo: true }
      ],
      produtos: [
        { id: 'p1', nome: 'Máscara de hidratação', preco: 95, custo: 48, estoque: 500, estoque_minimo: 4, ativo: true },
        { id: 'p2', nome: 'Óleo reparador de pontas', preco: 75, custo: 34, estoque: 500, estoque_minimo: 4, ativo: true },
        { id: 'p3', nome: 'Shampoo profissional', preco: 89, custo: 42, estoque: 500, estoque_minimo: 4, ativo: true },
        { id: 'p4', nome: 'Leave-in protetor térmico', preco: 69, custo: 31, estoque: 500, estoque_minimo: 4, ativo: true },
        { id: 'p5', nome: 'Óleo de cutícula', preco: 25, custo: 9, estoque: 500, estoque_minimo: 6, ativo: true },
        { id: 'p6', nome: 'Esmalte', preco: 15, custo: 5, estoque: 500, estoque_minimo: 10, ativo: true }
      ],
      planos: [
        { id: 'pl1', nome: 'Clube Mãos & Pés', preco: 119.9, categorias: ['unhas'], usos_mes: 4, descricao: 'Até 4 manicures, pedicures ou pé e mão por mês', ativo: true },
        { id: 'pl2', nome: 'Clube Escova', preco: 149.9, categorias: ['escova'], usos_mes: 4, descricao: 'Até 4 escovas por mês', ativo: true },
        { id: 'pl3', nome: 'Clube Sobrancelha', preco: 69.9, categorias: ['sobrancelha'], usos_mes: 2, descricao: 'Até 2 designs de sobrancelha por mês', ativo: true }
      ],
      clientes: [], agendamentos: [], comandas: [], assinaturas: [], mensalidades: [], despesas: [], bloqueios: [],
      movimentos: [], pagamentos_comissao: [], seq: { comanda: 1000 }
    };

    const aberto = off => { while (!horarioDia(dia(off))) off++; return off; };
    // bloqueios: curso da Renata (passado) e médico da Juliana (futuro)
    S.bloqueios.push({ id: 'blq1', barbeiro_id: 'b5', data: dia(aberto(-17)), dia_todo: true, inicio: null, fim: null, motivo: 'Curso de micropigmentação' });
    S.bloqueios.push({ id: 'blq2', barbeiro_id: 'b1', data: dia(aberto(3)), dia_todo: false, inicio: '15:00', fim: '17:00', motivo: 'Médico' });

    // clientes com rotinas: cada uma tem o próprio intervalo (unha a cada 15 dias, raiz a cada 35...) e a própria profissional
    const usados = new Set(), perfis = [];
    const DOWS = [[2, 8], [3, 9], [4, 10], [5, 14], [6, 18]];
    const HORAS = [[9, 8], [10, 10], [11, 8], [12, 3], [13, 5], [14, 8], [15, 9], [16, 8], [17, 6], [18, 3]];
    for (let i = 0; i < 350; i++) {
      const homem = R() < 0.06;
      let nome;
      do { nome = pick(homem ? NOMES_M : NOMES) + ' ' + pick(SOBRENOMES); } while (usados.has(nome));
      usados.add(nome);
      const churn = R() < 0.13, novo = !churn && R() < 0.09;
      const c = {
        id: 'cli' + (i + 1), nome, whatsapp: '139' + entre(10000000, 99999999),
        nascimento: entre(1960, 2008) + '-' + String(entre(1, 12)).padStart(2, '0') + '-' + String(entre(1, 28)).padStart(2, '0'),
        obs: !homem && R() < 0.4 ? pick(OBS) : '', aceita_msg: true, criado_em: null, origem: 'balcao'
      };
      S.clientes.push(c);
      const iniCliente = novo ? -entre(2, 40) : null, fim = churn ? -entre(46, 95) : FUT;
      let grupos = homem ? ['cabelo'] : ['unhas', 'cabelo', 'rosto'].filter(g => R() < { unhas: 0.32, cabelo: 0.6, rosto: 0.42 }[g]);
      if (!grupos.length) grupos = ['cabelo'];
      grupos.forEach(g => {
        const [servicos, a, z] = homem ? [['s9'], 21, 35] : pickW(ROTINAS[g].map(r => [r, r[3]]));
        const ciclo = entre(a, z);
        const sv = servicos.slice();
        if (sv[0] === 's15' && R() < 0.3) sv.push('s17'); // design de sobrancelha + buço
        const bPref = sv.some(s => s === 's6' || s === 's7') ? 'b1' : homem ? 'b2' : pickW(PROF[g]);
        let ini = iniCliente != null ? iniCliente + entre(0, 5) : -HIST + entre(0, Math.min(ciclo, 60));
        if (churn && ini > fim - ciclo) ini = Math.max(-HIST, fim - ciclo - entre(1, 10));
        const dows = [pickW(DOWS)];
        if (R() < 0.5) dows.push(pickW(DOWS));
        perfis.push({ c, ciclo, servicos: sv, bPref, fiel: R() < 0.85, dows, hora: pickW(HORAS), ini, fim, churn, grupo: g });
      });
    }

    // clube: rotinas frequentes viram assinantes (unhas, escova, sobrancelha)
    const comClube = new Set();
    perfis.filter(p => !p.churn && p.ini < -20 && ((['s10', 's12'].includes(p.servicos[0]) && p.ciclo <= 18) || p.servicos[0] === 's2' || (p.servicos[0] === 's15' && p.ciclo <= 21)))
      .sort(() => R() - 0.5).forEach(p => {
        if (comClube.has(p.c.id) || comClube.size >= 32) return;
        comClube.add(p.c.id);
        const pl = p.servicos[0] === 's2' ? 'pl2' : p.servicos[0] === 's15' ? 'pl3' : 'pl1';
        S.assinaturas.push({ id: 'ass' + (S.assinaturas.length + 1), cliente_id: p.c.id, plano_id: pl, desde: dia(-entre(25, 260)), dia_venc: pick([5, 10, 15, 20, 25]), status: 'ativa' });
      });

    // visitas de cada cliente, em ordem cronológica
    const visitas = [];
    perfis.forEach(p => {
      let d = p.ini;
      while (d <= p.fim) {
        let alvo = d;
        if (R() < 0.75) for (let k = 0; k < 7; k++) { if (p.dows.includes(F.parseData(dia(d + k)).getDay())) { alvo = d + k; break; } }
        if (alvo > p.fim) break;
        if (alvo >= -HIST) visitas.push({ p, off: alvo, r: R() });
        d = alvo + p.ciclo + entre(-3, 4);
      }
    });
    visitas.sort((a, b) => a.off - b.off || a.r - b.r);

    const ocup = {};
    const livreSeed = (b, data, ini, fim) => {
      const ex = expediente(b, data);
      if (!ex || ini < ex.abre || fim > ex.fecha || ex.pausas.some(p => ini < p.fim && fim > p.inicio)) return false;
      return !(ocup[data + '|' + b.id] || []).some(([a, z]) => ini < z && fim > a);
    };
    const pagto = () => pickW([['pix', 52], ['cartao_credito', 18], ['cartao_debito', 16], ['dinheiro', 14]]);
    const PROD_CABELO = [['p1', 30], ['p2', 25], ['p3', 20], ['p4', 25]], PROD_UNHAS = [['p5', 50], ['p6', 50]];

    function criarComandaSeed(a, finalizar, fimT) {
      const c = { id: 'cmd' + (S.comandas.length + 1), numero: ++S.seq.comanda, agendamento_id: a.id, cliente_id: a.cliente_id, barbeiro_id: a.barbeiro_id,
        data: a.data, itens: [], desconto: 0, pagamentos: [], status: 'aberta', aberta_em: isoDe(a.data, F.min(a.inicio)) };
      a.servicos.forEach(id => c.itens.push(itemServico(servico(id), c)));
      if (finalizar) {
        const grupo = a.servicos.some(s => ['s10', 's11', 's12', 's13', 's14'].includes(s)) ? PROD_UNHAS : a.servicos.some(s => +s.slice(1) <= 9) ? PROD_CABELO : null;
        if (grupo && R() < 0.16) { const p = produto(pickW(grupo)); c.itens.push(itemProduto(p)); p.estoque -= 1; }
        if (R() < 0.03 && subtotal(c) > 30) c.desconto = pick([5, 10]);
        const total = totalComanda(c);
        c.pagamentos = total <= 0 ? [] : (R() < 0.03 && total > 40) ? [{ forma: 'pix', valor: F.r2(total - 20) }, { forma: 'dinheiro', valor: 20 }] : [{ forma: pagto(), valor: total }];
        aplicarComissoes(c);
        Object.assign(c, { total, status: 'finalizada', finalizada_em: isoDe(a.data, Math.min(fimT + entre(0, 8), 23 * 60)), usuario_id: 'u2' });
      }
      S.comandas.push(c);
      a.comanda_id = c.id;
    }

    function registrar(v, b, data, off, t, dur) {
      const k = data + '|' + b.id, fimT = t + dur;
      (ocup[k] = ocup[k] || []).push([t, fimT]);
      const passou = off < 0 || (off === 0 && fimT <= agM);
      const rodando = off === 0 && t <= agM && fimT > agM;
      let status;
      if (passou) { const x = R(); status = x < 0.055 ? 'faltou' : x < 0.085 ? 'cancelado' : 'concluido'; }
      else if (rodando) status = 'em_atendimento';
      else status = off === 0 ? (R() < 0.7 ? 'confirmado' : 'agendado') : off === 1 ? (R() < 0.45 ? 'confirmado' : 'agendado') : (R() < 0.2 ? 'confirmado' : 'agendado');
      if (status === 'cancelado') ocup[k].pop();
      const a = {
        id: 'ag' + (S.agendamentos.length + 1), cliente_id: v.p.c.id, barbeiro_id: b.id, servicos: v.p.servicos.slice(), data,
        inicio: F.hm(t), fim: F.hm(fimT), status, origem: pickW([['whatsapp', 44], ['link', 34], ['balcao', 12], ['telefone', 10]]),
        obs: '', criado_em: isoDe(F.addDias(data, -entre(0, 5)), entre(8 * 60, 21 * 60)), comanda_id: null, lembrete_em: null
      };
      if (status === 'cancelado') a.cancel_motivo = pick(['Cliente desmarcou pelo WhatsApp', 'Imprevisto no trabalho', 'Remarcou para outro dia']);
      if (status === 'confirmado' && off <= 1) a.lembrete_em = isoDe(F.addDias(data, -1), entre(17 * 60, 19 * 60));
      S.agendamentos.push(a);
      if (status === 'concluido' || status === 'em_atendimento') criarComandaSeed(a, status === 'concluido', fimT);
      if (!v.p.c.criado_em) v.p.c.criado_em = a.criado_em;
    }

    visitas.forEach(v => {
      if (v.off > 0 && R() > (v.off === 1 ? 0.75 : v.off <= 3 ? 0.55 : 0.35)) return; // nem todo mundo marca com antecedência
      const outros = S.barbeiros.map(b => b.id).filter(x => x !== v.p.bPref && faz(barbeiro(x), v.p.servicos)).sort(() => R() - 0.5);
      const ordem = v.p.fiel ? [v.p.bPref].concat(R() < 0.15 ? outros : []) : [v.p.bPref].concat(outros);
      const dur = duracaoServicos(v.p.servicos);
      // agenda cheia: tenta os dias seguintes e, depois do segundo dia, qualquer barbeiro
      for (let tent = 0; tent < 4; tent++) {
        const off = v.off + tent;
        if (off > FUT) return;
        const data = dia(off);
        if (!horarioDia(data)) continue;
        const alvo = v.p.hora * 60 + entre(-60, 60);
        for (const bid of (tent >= 2 ? [v.p.bPref].concat(outros) : ordem)) {
          const b = barbeiro(bid), ex = expediente(b, data);
          if (!ex) continue;
          const cands = [];
          for (let t = ex.abre; t + dur <= ex.fecha; t += 15) cands.push(t);
          cands.sort((x, y) => Math.abs(x - alvo) - Math.abs(y - alvo));
          const t = cands.find(x => livreSeed(b, data, x, x + dur));
          if (t != null) { registrar(v, b, data, off, t, dur); return; }
        }
      }
    });

    S.clientes.forEach(c => { if (!c.criado_em) c.criado_em = isoDe(dia(-entre(1, 20)), 10 * 60); });

    // estoque atual (dois produtos abaixo do mínimo para aparecer o alerta)
    [['p1', 6], ['p2', 3], ['p3', 8], ['p4', 5], ['p5', 12], ['p6', 7]].forEach(([id, q]) => { produto(id).estoque = q; });

    // mensalidades: 2 meses anteriores + o atual; alguns assinantes atrasados
    const comps = [F.addMeses(H.slice(0, 8) + '01', -2), F.addMeses(H.slice(0, 8) + '01', -1), H.slice(0, 8) + '01'].map(x => x.slice(0, 7));
    const atrasados = new Set(S.assinaturas.slice().sort(() => R() - 0.5).slice(0, 4).map(a => a.id));
    S.assinaturas.forEach(a => {
      const p = plano(a.plano_id);
      comps.forEach(comp => {
        if (a.desde.slice(0, 7) > comp) return;
        const venc = a.desde.slice(0, 7) === comp ? a.desde : vencimentoDe(comp, a.dia_venc);
        let pago = null;
        if (comp < mesAtual) pago = atrasados.has(a.id) && comp === comps[1] ? null : F.addDias(venc, -entre(0, 3));
        else if (venc < H) pago = atrasados.has(a.id) ? null : F.addDias(venc, -entre(0, 3));
        else if (R() < 0.3) pago = F.addDias(H, -entre(0, 3));
        if (pago && pago > H) pago = H;
        S.mensalidades.push({ id: 'men' + (S.mensalidades.length + 1), assinatura_id: a.id, competencia: comp, valor: p.preco, vencimento: venc, pago_em: pago, forma: pago ? pick(['pix', 'pix', 'cartao_credito']) : null });
      });
    });

    // despesas fixas dos últimos meses
    const DESP = [['Aluguel', 'Aluguel', 3200, 5], ['Energia elétrica', 'Contas', 560, 12], ['Água', 'Contas', 190, 15], ['Internet', 'Contas', 120, 10],
      ['Reposição de produtos', 'Produtos', 1400, 8], ['Tintas, descolorante e química', 'Insumos', 900, 8], ['Descartáveis, lixas e algodão', 'Insumos', 280, 20],
      ['Contador', 'Serviços', 400, 10], ['Anúncio no Instagram', 'Marketing', 250, 2]];
    comps.forEach(comp => DESP.forEach(([desc, cat, v, d]) => {
      const data = comp + '-' + String(d).padStart(2, '0');
      if (data <= H) S.despesas.push({ id: 'desp' + (S.despesas.length + 1), data, descricao: desc, categoria: cat, valor: cat === 'Contas' ? F.r2(v * (0.9 + R() * 0.2)) : v });
    }));

    // comissões dos meses anteriores já pagas (dia 5 do mês seguinte)
    const porMes = {};
    S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.data.slice(0, 7) >= mesAtual) return;
      c.itens.forEach(i => { if (i.comissao_valor > 0) { const kk = c.barbeiro_id + '|' + c.data.slice(0, 7); (porMes[kk] = porMes[kk] || []).push(i); } });
    });
    Object.entries(porMes).forEach(([kk, itens]) => {
      const [bId, comp] = kk.split('|');
      const pc = { id: 'pc' + (S.pagamentos_comissao.length + 1), barbeiro_id: bId, de: comp + '-01', ate: F.addDias(F.addMeses(comp + '-01', 1), -1),
        valor: F.r2(itens.reduce((s, i) => s + i.comissao_valor, 0)), pago_em: F.addMeses(comp + '-05', 1) };
      itens.forEach(i => { i.comissao_paga = pc.id; });
      S.pagamentos_comissao.push(pc);
    });

    semeando = false;
    cache = {};
    return S;
  }

  carregar();

  return {
    get S() { return S; }, ErroNegocio, salvar, restaurarDemo, exportarBackup, importarBackup, OCUPA, CATEGORIAS, faz, quemFaz,
    hoje, agoraMin, jaPassou, usuario, trocarUsuario, meuBarbeiroId, pode,
    barbeiro, servico, produto, cliente, plano, agendamento, comanda, barbeirosAtivos, servicosAtivos, produtosAtivos,
    horarioDia, ausencia, expediente, minutosDisponiveis,
    agsDoDia, duracaoServicos, precoServicos, nomesServicos, horariosLivres, criarAgendamento, remarcarAgendamento, mudarStatus,
    marcarLembrete, lembretesPendentes, encaixe,
    comandasDoDia, abrirComanda, desfazerInicio, adicionarItem, removerItem, alterarQtd, alterarPrecoItem, definirDesconto, subtotal,
    totalComanda, finalizarComanda, cancelarComanda, sugestaoRetorno,
    assinaturaDe, situacaoAssinatura, usosNoMes, vwClube, mrr, registrarMensalidade, novaAssinatura, cancelarAssinatura, salvarPlano,
    comissoes, fecharComissao, lancarDespesa, excluirDespesa,
    salvarCliente, salvarServico, salvarProduto, entradaEstoque, salvarBarbeiro, salvarBloqueio, excluirBloqueio, salvarLoja, salvarHorarios, salvarUsuario,
    recorrencia, vwClientes, buscarClientes, historicoCliente, candidatosClube,
    faturamento, vendasPorDia, ocupacao, heatmap, faltas, producaoBarbeiros, resumoPainel, recomendacoes,
    quando, mensagem, msgAgendamento, msgCliente
  };
})();

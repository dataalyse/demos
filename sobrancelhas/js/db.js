// Dados do protótipo Rosé Brow Studio (sistema para profissionais de sobrancelha): agenda, clientes, serviços, materiais e financeiro.
// Tudo fica salvo neste navegador (localStorage). Na versão final, vai para o banco (Supabase).
window.DB = (function () {
  const KEY = 'rose-prototipo-v1';
  const VERSAO = 1;

  class ErroNegocio extends Error {}
  const erro = m => { throw new ErroNegocio(m); };

  let S = null;
  const hoje = () => F.hojeISO();
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const uid = p => p + Math.random().toString(36).slice(2, 9);
  const agoraISO = () => new Date().toISOString();

  function carregar() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.versao === VERSAO && (d.alterado || d.gerado_em === hoje())) { S = d; return; }
      }
    } catch (e) { /* sem armazenamento */ }
    S = semear();
    salvar();
  }
  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Não foi possível salvar.', e); }
  }
  function mudou() { S.alterado = true; salvar(); }

  // ------------------------------------------------------------ consultas básicas
  const cliente = id => S.clientes.find(c => c.id === id);
  const servico = id => S.servicos.find(s => s.id === id);
  const material = id => S.materiais.find(m => m.id === id);
  const agendamento = id => S.agendamentos.find(a => a.id === id);
  const servicosAtivos = () => S.servicos.filter(s => s.ativo !== false);

  // Custo de material: preço pago ÷ quantos atendimentos rende
  const custoUso = m => m.rendimento > 0 ? m.preco / m.rendimento : 0;
  function custoServico(s) {
    return F.r2((s.materiais || []).reduce((t, it) => { const m = material(it.material_id); return t + (m ? custoUso(m) * (it.qtd || 1) : 0); }, 0));
  }
  const lucroServico = s => F.r2(s.preco - custoServico(s));
  const margemServico = s => s.preco > 0 ? (lucroServico(s) / s.preco) * 100 : 0;

  // ------------------------------------------------------------ horários
  function horarioDia(data) {
    const dw = F.parseData(data).getDay();
    const h = S.horarios.find(x => x.dia === dw);
    if (!h || !h.aberto) return null;
    const bloq = S.bloqueios.find(b => b.data === data);
    if (bloq) return null;
    return { abre: F.min(h.abre), fecha: F.min(h.fecha) };
  }
  const ocupa = a => !['cancelado', 'faltou', 'recusado'].includes(a.status);
  const doDia = data => S.agendamentos.filter(a => a.data === data).sort((x, y) => x.hora.localeCompare(y.hora));
  const fim = a => F.min(a.hora) + a.duracao;

  function conflito(data, hora, duracao, ignorarId) {
    const ini = F.min(hora), f = ini + duracao;
    return doDia(data).find(a => a.id !== ignorarId && ocupa(a) && F.min(a.hora) < f && fim(a) > ini);
  }
  // Horários livres para um serviço num dia (de 30 em 30 minutos, ou o passo configurado)
  function horariosLivres(data, duracao, { ignorarId, publico } = {}) {
    const hd = horarioDia(data);
    if (!hd) return [];
    const passo = S.estudio.passo || 30;
    const out = [];
    const minimo = data === hoje() ? agoraMin() + (publico ? (S.estudio.antecedencia_h || 2) * 60 : 0) : -1;
    if (data < hoje()) return [];
    for (let t = hd.abre; t + duracao <= hd.fecha; t += passo) {
      if (t < minimo) continue;
      if (!conflito(data, F.hm(t), duracao, ignorarId)) out.push(F.hm(t));
    }
    return out;
  }

  // ------------------------------------------------------------ agendamentos
  function validar(d, ignorarId) {
    if (!d.cliente_id || !cliente(d.cliente_id)) erro('Escolha a cliente.');
    const s = servico(d.servico_id);
    if (!s) erro('Escolha o serviço.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data || '')) erro('Informe a data.');
    if (!/^\d{2}:\d{2}$/.test(d.hora || '')) erro('Informe o horário.');
    const dur = Number(d.duracao) || s.duracao;
    const hd = horarioDia(d.data);
    if (!hd) erro(`${F.dataLonga(d.data)} está fechado na agenda. Mude a data ou libere o dia em Configurações.`);
    if (F.min(d.hora) < hd.abre || F.min(d.hora) + dur > hd.fecha) erro(`Nesse dia o atendimento é das ${F.hm(hd.abre)} às ${F.hm(hd.fecha)}. Esse serviço leva ${F.duracao(dur)}.`);
    const c = conflito(d.data, d.hora, dur, ignorarId);
    if (c) erro(`Esse horário bate com ${cliente(c.cliente_id).nome.split(' ')[0]} (${c.hora} · ${servico(c.servico_id).nome}).`);
    return { s, dur };
  }
  function criarAgendamento(d) {
    const { s, dur } = validar(d);
    const a = {
      id: uid('ag'), cliente_id: d.cliente_id, servico_id: s.id, data: d.data, hora: d.hora, duracao: dur,
      preco: isNaN(d.preco) || d.preco == null ? s.preco : F.r2(d.preco), status: d.status || 'agendado',
      origem: d.origem || 'whatsapp', obs: d.obs || '', criado_em: agoraISO()
    };
    S.agendamentos.push(a); mudou();
    return a;
  }
  function editarAgendamento(id, d) {
    const a = agendamento(id); if (!a) erro('Agendamento não encontrado.');
    if (a.status === 'concluido') erro('Esse atendimento já foi concluído.');
    const { s, dur } = validar(Object.assign({}, a, d), id);
    Object.assign(a, { cliente_id: d.cliente_id || a.cliente_id, servico_id: s.id, data: d.data, hora: d.hora, duracao: dur,
      preco: isNaN(d.preco) || d.preco == null ? a.preco : F.r2(d.preco), obs: d.obs != null ? d.obs : a.obs });
    mudou(); return a;
  }
  function mudarStatus(id, status) {
    const a = agendamento(id); if (!a) erro('Agendamento não encontrado.');
    if (a.status === 'concluido' && status !== 'concluido') erro('Esse atendimento já foi concluído e recebido.');
    a.status = status; mudou(); return a;
  }
  // Concluir = atendimento feito e pago. Guarda o custo de material do dia (se o preço do material mudar depois, o histórico não muda)
  function concluir(id, { forma, extra = 0, desconto = 0, valor } = {}) {
    const a = agendamento(id); if (!a) erro('Agendamento não encontrado.');
    if (a.status === 'concluido') erro('Esse atendimento já foi concluído.');
    if (['cancelado', 'recusado'].includes(a.status)) erro('Esse horário foi cancelado.');
    if (!F.FORMAS[forma]) erro('Escolha como a cliente pagou.');
    extra = Number(extra) || 0; desconto = Number(desconto) || 0;
    if (extra < 0 || desconto < 0) erro('Valores não podem ser negativos.');
    const total = valor != null && !isNaN(valor) ? F.r2(valor) : F.r2(a.preco + extra - desconto);
    if (total < 0) erro('O desconto é maior que o valor do serviço.');
    Object.assign(a, { status: 'concluido', extra, desconto, total, forma, pago_em: agoraISO(), custo: custoServico(servico(a.servico_id)) });
    mudou(); return a;
  }
  // Pedido feito pela cliente no link de agendamento
  function pedirPeloLink({ nome, whatsapp, servico_id, data, hora, obs }) {
    nome = String(nome || '').trim(); const fone = String(whatsapp || '').replace(/\D/g, '');
    if (nome.length < 2) erro('Digite seu nome.');
    if (fone.length < 10) erro('Digite seu WhatsApp com DDD.');
    const s = servico(servico_id); if (!s || s.no_link === false) erro('Escolha um serviço.');
    if (!horariosLivres(data, s.duracao, { publico: true }).includes(hora)) erro('Esse horário acabou de ser ocupado. Escolha outro, por favor.');
    let c = S.clientes.find(x => x.whatsapp.replace(/\D/g, '') === fone);
    if (!c) { c = { id: uid('cl'), nome, whatsapp: fone, aniversario: '', instagram: '', obs: '', criado_em: hoje(), origem: 'link' }; S.clientes.push(c); }
    const a = criarAgendamento({ cliente_id: c.id, servico_id: s.id, data, hora, status: S.estudio.confirmar_auto ? 'confirmado' : 'solicitado', origem: 'link', obs });
    return a;
  }
  const pedidosPendentes = () => S.agendamentos.filter(a => a.status === 'solicitado' && (a.data > hoje() || (a.data === hoje() && F.min(a.hora) > agoraMin()))).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora));

  // ------------------------------------------------------------ clientes
  function salvarCliente(d) {
    const nome = String(d.nome || '').trim(); const fone = String(d.whatsapp || '').replace(/\D/g, '');
    if (nome.length < 2) erro('Digite o nome da cliente.');
    if (fone && fone.length < 10) erro('WhatsApp com DDD, por favor (ex.: 24 99999-9999).');
    const dup = fone && S.clientes.find(c => c.id !== d.id && c.whatsapp.replace(/\D/g, '') === fone);
    if (dup) erro(`Esse WhatsApp já é da cliente ${dup.nome}.`);
    let c = d.id && cliente(d.id);
    if (c) Object.assign(c, { nome, whatsapp: fone, aniversario: d.aniversario || '', instagram: d.instagram || '', obs: d.obs || '', origem: d.origem || c.origem });
    else { c = { id: uid('cl'), nome, whatsapp: fone, aniversario: d.aniversario || '', instagram: d.instagram || '', obs: d.obs || '', criado_em: hoje(), origem: d.origem || 'indicacao' }; S.clientes.push(c); }
    mudou(); return c;
  }
  function excluirCliente(id) {
    if (S.agendamentos.some(a => a.cliente_id === id)) erro('Essa cliente tem atendimentos no histórico, por isso não pode ser excluída.');
    S.clientes = S.clientes.filter(c => c.id !== id); mudou();
  }
  function buscarClientes(q, lim = 8) {
    const t = F.semAcento(String(q || '').trim()); const dg = String(q || '').replace(/\D/g, '');
    if (!t) return [];
    return S.clientes.filter(c => F.semAcento(c.nome).includes(t) || (dg.length >= 3 && c.whatsapp.includes(dg))).slice(0, lim);
  }
  function historico(cid) { return S.agendamentos.filter(a => a.cliente_id === cid).sort((x, y) => (y.data + y.hora).localeCompare(x.data + x.hora)); }
  // Valor por cliente: quanto já gastou, ticket, lucro (depois do material), frequência e próxima manutenção
  function statsCliente(cid) {
    const h = historico(cid);
    const feitos = h.filter(a => a.status === 'concluido');
    const total = feitos.reduce((s, a) => s + a.total, 0);
    const custo = feitos.reduce((s, a) => s + (a.custo || 0), 0);
    const ult = feitos[0] || null;
    const futuro = h.filter(a => ocupa(a) && a.status !== 'concluido' && (a.data > hoje() || (a.data === hoje()))).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora))[0] || null;
    let intervalo = null;
    if (feitos.length >= 2) intervalo = Math.round(F.diasEntre(feitos[feitos.length - 1].data, feitos[0].data) / (feitos.length - 1));
    let proxima = null;
    if (ult) { const s = servico(ult.servico_id); if (s && s.manutencao) proxima = F.addDias(ult.data, s.manutencao); }
    // micropigmentação: o retoque deve ser feito entre 30 e 45 dias depois
    const micro = feitos.find(a => (servico(a.servico_id) || {}).retoque);
    let retoque = null;
    if (micro) {
      const sm = servico(micro.servico_id);
      const feito = h.some(a => (servico(a.servico_id) || {}).eh_retoque && a.data > micro.data && (a.status === 'concluido' || (ocupa(a) && a.data >= hoje())));
      if (!feito && F.diasEntre(micro.data, hoje()) <= sm.retoque + 45) retoque = { de: F.addDias(micro.data, sm.retoque - 10), ate: F.addDias(micro.data, sm.retoque + 5), micro };
    }
    const sem = ult ? F.diasEntre(ult.data, hoje()) : null;
    let situacao = 'novo';
    if (ult) situacao = sem <= 35 ? 'ativo' : sem <= 60 ? 'em_risco' : 'sumido';
    if (micro && F.diasEntre(micro.data, hoje()) <= 365 && situacao !== 'ativo') situacao = 'ativo';
    if (futuro) situacao = feitos.length ? 'ativo' : 'novo';
    return { visitas: feitos.length, total: F.r2(total), lucro: F.r2(total - custo), ticket: feitos.length ? F.r2(total / feitos.length) : 0,
      faltas: h.filter(a => a.status === 'faltou').length, ultima: ult, futuro, proxima, intervalo, sem, situacao, retoque };
  }
  // Clientes com manutenção vencendo (ou vencida) e sem horário marcado
  // Manutenção do design vencendo e retoque da micropigmentação pendente (sem horário marcado)
  function manutencoes(dias = 3) {
    const lim = F.addDias(hoje(), dias), out = [];
    S.clientes.forEach(c => {
      const st = statsCliente(c.id);
      if (st.futuro) return;
      if (st.retoque && st.retoque.de <= F.addDias(hoje(), 7)) out.push({ c, st, tipo: 'retoque', data: st.retoque.ate });
      else if (st.proxima && st.proxima <= lim && st.sem <= 50) out.push({ c, st, tipo: 'manutencao', data: st.proxima });
    });
    return out.sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'retoque' ? -1 : 1) || a.data.localeCompare(b.data));
  }
  // Ficha de anamnese: pedida nos serviços com produto químico ou pigmento, renovada a cada 12 meses
  function precisaAnamnese(cid, sid) {
    const c = cliente(cid), s = servico(sid);
    if (!c || !s || !s.anamnese) return false;
    return !c.anamnese || F.diasEntre(c.anamnese.data, hoje()) > 365;
  }
  function salvarAnamnese(cid, d) {
    const c = cliente(cid); if (!c) erro('Cliente não encontrada.');
    if (!d.declarou) erro('Marque a confirmação de que as respostas foram dadas pela cliente.');
    c.anamnese = Object.assign({}, d, { data: hoje() }); mudou(); return c;
  }
  function salvarFicha(cid, d) {
    const c = cliente(cid); if (!c) erro('Cliente não encontrada.');
    c.ficha = { formato: d.formato || '', cor: d.cor || '', obs: d.obs || '' }; mudou(); return c;
  }
  const aniversariantes = () => {
    const m = hoje().slice(5, 7);
    return S.clientes.filter(c => c.aniversario && c.aniversario.slice(5, 7) === m).sort((a, b) => a.aniversario.slice(8).localeCompare(b.aniversario.slice(8)));
  };

  // ------------------------------------------------------------ serviços e materiais
  function salvarServico(d) {
    const nome = String(d.nome || '').trim();
    if (nome.length < 2) erro('Dê um nome ao serviço.');
    if (!(d.preco > 0)) erro('Informe o preço do serviço.');
    if (!(d.duracao >= 15)) erro('A duração mínima é de 15 minutos.');
    let s = d.id && servico(d.id);
    const campos = { nome, preco: F.r2(d.preco), duracao: Math.round(d.duracao), manutencao: Number(d.manutencao) || 0, no_link: d.no_link !== false, anamnese: !!d.anamnese, descricao: d.descricao || '', materiais: d.materiais || (s ? s.materiais : []) };
    if (s) Object.assign(s, campos); else { s = Object.assign({ id: uid('sv'), ativo: true, cor: d.cor || '#e7a9cf' }, campos); S.servicos.push(s); }
    mudou(); return s;
  }
  function alternarServico(id) { const s = servico(id); s.ativo = s.ativo === false; mudou(); return s; }
  function salvarMaterial(d) {
    const nome = String(d.nome || '').trim();
    if (nome.length < 2) erro('Dê um nome ao material.');
    if (!(d.preco >= 0) || isNaN(d.preco)) erro('Informe quanto você pagou.');
    if (!(d.rendimento > 0)) erro('Informe para quantos atendimentos ele rende.');
    let m = d.id && material(d.id);
    const campos = { nome, preco: F.r2(d.preco), rendimento: Number(d.rendimento), embalagem: d.embalagem || '' };
    if (m) Object.assign(m, campos); else { m = Object.assign({ id: uid('mt') }, campos); S.materiais.push(m); }
    mudou(); return m;
  }
  function excluirMaterial(id) {
    const usado = S.servicos.filter(s => (s.materiais || []).some(x => x.material_id === id));
    if (usado.length) erro(`Esse material é usado em: ${usado.map(s => s.nome).join(', ')}. Tire dos serviços antes de excluir.`);
    S.materiais = S.materiais.filter(m => m.id !== id); mudou();
  }

  // ------------------------------------------------------------ financeiro
  const CAT_DESP = { material: 'Compra de material', aluguel: 'Aluguel do espaço', contas: 'Luz, água e internet', divulgacao: 'Divulgação', outros: 'Outros' };
  function salvarDespesa(d) {
    if (!String(d.descricao || '').trim()) erro('Descreva a saída.');
    if (!(d.valor > 0)) erro('Informe o valor.');
    if (!d.data) erro('Informe a data.');
    let x = d.id && S.despesas.find(y => y.id === d.id);
    const campos = { descricao: d.descricao.trim(), valor: F.r2(d.valor), data: d.data, categoria: CAT_DESP[d.categoria] ? d.categoria : 'outros' };
    if (x) Object.assign(x, campos); else { x = Object.assign({ id: uid('dp') }, campos); S.despesas.push(x); }
    mudou(); return x;
  }
  function excluirDespesa(id) { S.despesas = S.despesas.filter(x => x.id !== id); mudou(); }

  function resumo(de, ate) {
    const ags = S.agendamentos.filter(a => a.data >= de && a.data <= ate);
    const feitos = ags.filter(a => a.status === 'concluido');
    const fat = feitos.reduce((s, a) => s + a.total, 0);
    const custo = feitos.reduce((s, a) => s + (a.custo || 0), 0);
    const desp = S.despesas.filter(x => x.data >= de && x.data <= ate);
    const saidas = desp.reduce((s, x) => s + x.valor, 0);
    const formas = {}; feitos.forEach(a => { formas[a.forma] = (formas[a.forma] || 0) + a.total; });
    const porServ = {}; feitos.forEach(a => { const p = porServ[a.servico_id] || (porServ[a.servico_id] = { qtd: 0, fat: 0, custo: 0 }); p.qtd++; p.fat += a.total; p.custo += a.custo || 0; });
    const porCat = {}; desp.forEach(x => { porCat[x.categoria] = (porCat[x.categoria] || 0) + x.valor; });
    return { fat: F.r2(fat), custo: F.r2(custo), lucro_serv: F.r2(fat - custo), saidas: F.r2(saidas), sobra: F.r2(fat - saidas),
      atend: feitos.length, ticket: feitos.length ? F.r2(fat / feitos.length) : 0, faltas: ags.filter(a => a.status === 'faltou').length,
      clientes: new Set(feitos.map(a => a.cliente_id)).size, formas, porServ, porCat, feitos, desp };
  }
  const mesDe = iso => iso.slice(0, 7);
  function limitesMes(mes) { const de = mes + '-01'; const ate = F.addDias(F.addMeses(de, 1), -1); return { de, ate }; }
  function resumoMes(mes) { const { de, ate } = limitesMes(mes); return resumo(de, ate > hoje() && mes === mesDe(hoje()) ? hoje() : ate); }
  function meta(mes) {
    mes = mes || mesDe(hoje());
    const { de, ate } = limitesMes(mes);
    const r = resumoMes(mes);
    const m = S.estudio.meta || 0;
    // dias de atendimento que ainda restam no mês (contando hoje, se ainda houver horário)
    let rest = 0;
    for (let d = hoje(); d <= ate; d = F.addDias(d, 1)) { const hd = horarioDia(d); if (hd && (d > hoje() || agoraMin() < hd.fecha)) rest++; }
    const falta = Math.max(0, m - r.fat);
    return { meta: m, feito: r.fat, pct: m ? Math.min(100, r.fat / m * 100) : 0, falta, rest, porDia: rest ? falta / rest : falta };
  }
  function definirMeta(v) { if (!(v > 0)) erro('Informe um valor de meta.'); S.estudio.meta = F.r2(v); mudou(); }

  // ------------------------------------------------------------ configurações
  function salvarEstudio(d) {
    if (!String(d.nome || '').trim()) erro('Informe o nome do estúdio.');
    Object.assign(S.estudio, { nome: d.nome.trim(), profissional: d.profissional || '', whatsapp: String(d.whatsapp || '').replace(/\D/g, ''),
      endereco: d.endereco || '', instagram: d.instagram || '', antecedencia_h: Number(d.antecedencia_h) || 0, confirmar_auto: !!d.confirmar_auto });
    mudou();
  }
  function salvarHorarios(lista) {
    lista.forEach(h => { if (h.aberto && F.min(h.fecha) <= F.min(h.abre)) erro(`${F.DIAS_LONGOS[h.dia]}: o horário de fechar precisa ser depois do de abrir.`); });
    S.horarios = lista; mudou();
  }
  function bloquearDia(data, motivo) {
    if (!data) erro('Escolha o dia.');
    if (S.bloqueios.some(b => b.data === data)) erro('Esse dia já está bloqueado.');
    const tem = doDia(data).filter(a => ocupa(a) && a.status !== 'concluido');
    if (tem.length) erro(`Já existem ${tem.length} horário(s) marcados nesse dia. Remarque antes de bloquear.`);
    S.bloqueios.push({ data, motivo: motivo || 'Folga' }); mudou();
  }
  function desbloquearDia(data) { S.bloqueios = S.bloqueios.filter(b => b.data !== data); mudou(); }
  function exportar() { return JSON.stringify(S, null, 1); }
  function importar(txt) {
    let d; try { d = JSON.parse(txt); } catch (e) { erro('Arquivo inválido.'); }
    if (!d || d.versao !== VERSAO || !Array.isArray(d.agendamentos)) erro('Esse arquivo não é um backup do sistema.');
    S = d; S.alterado = true; salvar();
  }
  function recomecar() { S = semear(); salvar(); }

  // ------------------------------------------------------------ dados de demonstração
  function semear() {
    let seed = 20261128;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const H = hoje();
    const D = {
      versao: VERSAO, gerado_em: H, alterado: false,
      estudio: { nome: 'Rosé Brow Studio', profissional: 'Bianca', whatsapp: '24999990000', endereco: 'Rua do Comércio, 120 · sala 3 · Centro', instagram: '@rosebrowstudio',
        passo: 30, antecedencia_h: 2, confirmar_auto: false, meta: 7000 },
      horarios: [0, 1, 2, 3, 4, 5, 6].map(d => ({ dia: d, aberto: d >= 1 && d <= 6, abre: d === 6 ? '08:00' : '09:00', fecha: d === 6 ? '15:00' : '19:00' })),
      bloqueios: [], materiais: [], servicos: [], clientes: [], agendamentos: [], despesas: []
    };
    const mats = [
      ['Henna para sobrancelha', 'pote', 45, 40], ['Tintura de sobrancelha', 'bisnaga + oxidante', 38, 30], ['Kit brow lamination', 'kit 3 etapas', 180, 20],
      ['Pigmento para micropigmentação', 'frasco 15 ml', 160, 25], ['Agulhas / cartuchos', 'unidade descartável', 9, 1], ['Anestésico tópico', 'bisnaga', 80, 20],
      ['Pinça, linha e escovinha', 'kit descartável', 2.5, 1], ['Lâmina descartável', 'unidade', 1.5, 1], ['Cera e linha para buço', 'kit', 30, 60],
      ['Algodão, demaquilante e soro', 'kit', 40, 60], ['Luvas, máscara e touca', 'caixa', 48, 40], ['Kit pós-cuidado', 'pomada + orientação', 3, 1]
    ];
    mats.forEach(([nome, embalagem, preco, rendimento], i) => D.materiais.push({ id: 'mt' + (i + 1), nome, embalagem, preco, rendimento }));
    const M = n => D.materiais.find(m => m.nome.startsWith(n)).id;
    const base = [{ material_id: M('Pinça'), qtd: 1 }, { material_id: M('Algodão'), qtd: 1 }, { material_id: M('Luvas'), qtd: 1 }];
    // [nome, preço, duração, manutenção (dias), cor, descrição, materiais, extras]
    const sv = [
      ['Design de sobrancelha', 45, 40, 20, '#f2c4cf', 'Mapeamento e design com pinça e linha, respeitando o seu rosto.', [['Lâmina', 1]], {}],
      ['Design com henna', 65, 60, 20, '#d9919f', 'Design completo com henna para preencher falhas e dar definição.', [['Henna', 1], ['Lâmina', 1]], { anamnese: true }],
      ['Design com coloração', 60, 50, 20, '#b9858f', 'Design com tintura para escurecer e uniformizar os fios.', [['Tintura', 1], ['Lâmina', 1]], { anamnese: true }],
      ['Brow lamination', 140, 75, 45, '#e9c6b6', 'Fios alinhados e penteados para cima, com efeito de sobrancelha cheia.', [['Kit brow', 1], ['Lâmina', 1]], { anamnese: true }],
      ['Micropigmentação', 550, 150, 0, '#a85f73', 'Fio a fio ou shadow, com mapeamento e escolha do pigmento. Inclui pós-cuidado.', [['Pigmento', 1], ['Agulhas', 2], ['Anestésico', 1], ['Kit pós', 1]], { anamnese: true, retoque: 40 }],
      ['Retoque da micropigmentação', 150, 90, 0, '#c99aa6', 'Ajuste feito entre 30 e 45 dias depois da micropigmentação.', [['Pigmento', .5], ['Agulhas', 1], ['Anestésico', .5]], { anamnese: true, eh_retoque: true }],
      ['Epilação de buço', 20, 15, 0, '#ecdde0', 'Com cera ou linha. Pode ser feita junto com o design.', [['Cera', 1]], {}]
    ];
    sv.forEach(([nome, preco, duracao, manutencao, cor, descricao, ms, extra], i) => D.servicos.push(Object.assign({ id: 'sv' + (i + 1), nome, preco, duracao, manutencao, cor, descricao, ativo: true, no_link: true,
      materiais: (i === 6 ? [{ material_id: M('Luvas'), qtd: .5 }] : base).concat(ms.map(([n, q]) => ({ material_id: M(n), qtd: q }))) }, extra)));
    S = D; // as funções de agenda leem S

    const nomes = ['Ana', 'Bruna', 'Camila', 'Daniela', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Karina', 'Larissa', 'Mariana', 'Natália', 'Patrícia',
      'Rafaela', 'Sabrina', 'Tatiane', 'Vanessa', 'Yasmin', 'Aline', 'Beatriz', 'Carla', 'Débora', 'Elaine', 'Flávia', 'Giovana', 'Jéssica', 'Lívia', 'Luana', 'Michele',
      'Priscila', 'Renata', 'Simone', 'Talita', 'Viviane', 'Amanda', 'Bianca', 'Cristiane', 'Jaqueline', 'Kelly', 'Letícia', 'Mônica', 'Paula', 'Roberta', 'Thaís',
      'Adriana', 'Carolina', 'Raquel', 'Sueli', 'Lorena', 'Milena', 'Nicole', 'Sara', 'Vitória', 'Laís', 'Manuela', 'Clara', 'Alice', 'Bárbara', 'Cecília', 'Denise', 'Emanuele', 'Fabiana', 'Gisele', 'Ingrid', 'Joana', 'Kátia', 'Lúcia', 'Marina', 'Olívia', 'Pâmela', 'Regina', 'Sophia', 'Tainá', 'Valéria', 'Andressa', 'Luciana'];
    const sob = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Costa', 'Pereira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Barbosa', 'Moura', 'Freitas', 'Lima', 'Teixeira', 'Araújo'];
    const origens = ['instagram', 'instagram', 'indicacao', 'indicacao', 'whatsapp', 'link'];
    const obsLista = ['Pele sensível, ir com calma na cera', 'Prefere pouca definição', 'Gosta de sobrancelha mais cheia', 'Tem falha no lado esquerdo', 'Sempre faz buço junto', 'Prefere horários no fim da tarde', '', '', '', '', ''];
    nomes.forEach((n, i) => {
      const ddd = rnd() < .8 ? '24' : '21';
      const an = rnd() < .6 ? `19${70 + Math.floor(rnd() * 35)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}` : '';
      D.clientes.push({ id: 'cl' + (i + 1), nome: n + ' ' + pick(sob), whatsapp: ddd + '9' + String(80000000 + Math.floor(rnd() * 19999999)), aniversario: an,
        instagram: rnd() < .5 ? '@' + F.semAcento(n).toLowerCase() + '.' + Math.floor(rnd() * 90 + 10) : '', obs: pick(obsLista), criado_em: F.addDias(H, -150 + Math.floor(rnd() * 30)), origem: pick(origens) });
    });
    // ficha da sobrancelha e anamnese (a maioria já preenchida)
    const formatos = ['Arqueada suave', 'Reta', 'Ascendente', 'Natural, seguindo o fio', 'Levemente arredondada'];
    const cores = ['Castanho médio', 'Castanho escuro', 'Castanho claro', 'Loiro escuro', 'Preto suave'];
    D.clientes.forEach((c, i) => {
      c.ficha = { formato: pick(formatos), cor: pick(cores), obs: '' };
      if (i % 7 !== 3) c.anamnese = { data: F.addDias(H, -Math.floor(rnd() * 200) - 5), alergia: i % 13 === 5 ? 'sim' : 'nao', alergia_qual: i % 13 === 5 ? 'Já teve irritação com tintura' : '',
        gravida: 'nao', acidos: i % 9 === 2 ? 'sim' : 'nao', pele: 'nao', anticoag: 'nao', cicatrizacao: 'nao', micro_antes: i % 6 === 1 ? 'sim' : 'nao', obs: '', declarou: true };
    });
    // garante aniversariantes no mês
    const mm = H.slice(5, 7);
    ['cl3', 'cl11', 'cl24'].forEach((id, k) => { const c = D.clientes.find(x => x.id === id); c.aniversario = `199${k + 2}-${mm}-${String(4 + k * 9).padStart(2, '0')}`; });

    // Cada cliente tem um serviço "dela" e um ciclo; algumas sumiram, algumas são novas
    const INI = F.addDias(H, -150), FIM = F.addDias(H, 12);
    const perfis = D.clientes.map((c, i) => {
      const r = rnd();
      const sid = r < .3 ? 'sv1' : r < .62 ? 'sv2' : r < .74 ? 'sv3' : r < .86 ? 'sv4' : 'sv5';
      const ciclo = sid === 'sv5' ? 40 : (servico(sid).manutencao || 21) + Math.floor(rnd() * 9) - 2;
      let ini = F.addDias(INI, Math.floor(rnd() * (sid === 'sv5' ? 160 : ciclo)));
      let para = null;
      if (i % 9 === 4) para = F.addDias(H, -(62 + Math.floor(rnd() * 40)));      // sumida
      if (i % 11 === 7) ini = F.addDias(H, -(20 + Math.floor(rnd() * 20)));       // nova
      return { c, sid, ciclo, ini, para };
    });
    const formas = ['pix', 'pix', 'pix', 'pix', 'cartao_credito', 'cartao_debito', 'dinheiro'];
    const encaixar = (data, dur) => {
      for (let tent = 0; tent < 6; tent++) {
        const d = F.addDias(data, tent);
        const hd = horarioDia(d); if (!hd) continue;
        const livres = []; for (let t = hd.abre; t + dur <= hd.fecha; t += 30) if (!conflito(d, F.hm(t), dur)) livres.push(F.hm(t));
        if (livres.length) return { data: d, hora: pick(livres) };
      }
      return null;
    };
    perfis.forEach(p => {
      let d = p.ini, n = 0;
      while (d <= FIM) {
        if (p.para && d > p.para) break;
        // primeira visita de quem faz manutenção = alongamento
        let sid = p.sid;
        if (p.sid === 'sv5') { if (n === 0) sid = 'sv5'; else if (n === 1) sid = 'sv6'; else break; }
        else if (n > 0 && rnd() < .12) sid = pick(['sv1', 'sv2', 'sv3']);
        const s = servico(sid);
        const lugar = encaixar(d, s.duracao);
        if (lugar) {
          const futuro = lugar.data > H || (lugar.data === H && F.min(lugar.hora) > agoraMin());
          if (futuro && lugar.data > F.addDias(H, 3) && rnd() < .45) { d = F.addDias(d, p.ciclo); n++; continue; } // nem todas já marcaram
          if (sid === 'sv6' && rnd() < .3) break; // algumas ainda não marcaram o retoque
          const a = { id: uid('ag'), cliente_id: p.c.id, servico_id: sid, data: lugar.data, hora: lugar.hora, duracao: s.duracao, preco: s.preco,
            status: 'agendado', origem: rnd() < .35 ? 'link' : pick(['whatsapp', 'whatsapp', 'instagram']), obs: '', criado_em: F.addDias(lugar.data, -Math.floor(rnd() * 10)) + 'T12:00:00.000Z' };
          if (!futuro) {
            const r = rnd();
            if (r < .04) a.status = 'faltou';
            else if (r < .08) a.status = 'cancelado';
            else {
              const extra = rnd() < .25 ? 20 : 0;
              const desc = rnd() < .05 ? 10 : 0;
              Object.assign(a, { status: 'concluido', extra, desconto: desc, total: s.preco + extra - desc, forma: pick(formas),
                pago_em: lugar.data + 'T' + F.hm(F.min(lugar.hora) + s.duracao) + ':00', custo: custoServico(s) });
            }
          } else a.status = lugar.data <= F.addDias(H, 1) ? (rnd() < .7 ? 'confirmado' : 'agendado') : (rnd() < .3 ? 'confirmado' : 'agendado');
          D.agendamentos.push(a);
        }
        d = F.addDias(lugar ? lugar.data : d, p.ciclo + Math.floor(rnd() * 5) - 2);
        n++;
      }
    });
    // garante uma agenda "cheia" hoje e nos próximos dias abertos (para a demonstração)
    const alvo = [5, 4, 4, 3]; let k = 0;
    for (let dd = 0; dd < 10 && k < alvo.length; dd++) {
      const d = F.addDias(H, dd), hd = horarioDia(d); if (!hd) continue;
      let n = D.agendamentos.filter(a => a.data === d && ocupa(a)).length, tent = 0;
      while (n < alvo[k] && tent++ < 40) {
        const p = pick(perfis); if (p.para) continue;
        if (D.agendamentos.some(a => a.cliente_id === p.c.id && Math.abs(F.diasEntre(a.data, d)) < 10)) continue;
        const s = servico(p.sid);
        const livres = []; for (let t = hd.abre; t + s.duracao <= hd.fecha; t += 30) if (!conflito(d, F.hm(t), s.duracao)) livres.push(F.hm(t));
        if (!livres.length) break;
        const hora = livres[0];
        const passou = d === H && F.min(hora) + s.duracao <= agoraMin();
        const a = { id: uid('ag'), cliente_id: p.c.id, servico_id: s.id, data: d, hora, duracao: s.duracao, preco: s.preco, status: d === H ? 'confirmado' : (rnd() < .5 ? 'confirmado' : 'agendado'),
          origem: pick(['link', 'whatsapp', 'instagram']), obs: '', criado_em: F.addDias(d, -5) + 'T12:00:00.000Z' };
        if (passou) Object.assign(a, { status: 'concluido', extra: 0, desconto: 0, total: s.preco, forma: pick(formas), pago_em: d + 'T' + F.hm(F.min(hora) + s.duracao) + ':00', custo: custoServico(s) });
        D.agendamentos.push(a); n++;
      }
      k++;
    }
    // dois pedidos novos vindos do link, esperando confirmação
    [['Lara Menezes', '24998123456', 'sv4', 1], ['Bia Fontes', '21997654321', 'sv1', 2]].forEach(([nome, fone, sid, dd]) => {
      const s = servico(sid); let data = F.addDias(H, dd), livres = [];
      for (let k = 0; k < 8 && !livres.length; k++, data = F.addDias(data, 1)) livres = horariosLivres(data, s.duracao);
      data = F.addDias(data, -1); if (!livres.length) return;
      const c = { id: uid('cl'), nome, whatsapp: fone, aniversario: '', instagram: '', obs: '', criado_em: H, origem: 'link' }; D.clientes.push(c);
      D.agendamentos.push({ id: uid('ag'), cliente_id: c.id, servico_id: sid, data, hora: livres[Math.floor(livres.length / 2)], duracao: s.duracao, preco: s.preco,
        status: 'solicitado', origem: 'link', obs: dd === 2 ? 'Quero formato bailarina, se possível' : '', criado_em: agoraISO() });
    });
    // despesas: fixas por mês + compras de material
    for (let k = 5; k >= 0; k--) {
      const mes = F.addMeses(H.slice(0, 8) + '01', -k).slice(0, 7);
      const add = (dia, descricao, valor, categoria) => { const data = mes + '-' + String(dia).padStart(2, '0'); if (data <= H) D.despesas.push({ id: uid('dp'), data, descricao, valor, categoria }); };
      add(5, 'Aluguel da sala', 650, 'aluguel');
      add(10, 'Conta de luz', 95 + Math.round(rnd() * 40), 'contas');
      add(10, 'Internet', 99.9, 'contas');
      add(3, 'Reposição de géis e esmaltes', 380 + Math.round(rnd() * 160), 'material');
      add(18, 'Descartáveis (lixas, luvas, algodão)', 140 + Math.round(rnd() * 60), 'material');
      if (k % 2 === 0) add(14, 'Impulsionamento no Instagram', 60, 'divulgacao');
    }
    D.agendamentos.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    return D;
  }

  carregar();
  return {
    get S() { return S; }, ErroNegocio, hoje, agoraMin, salvar,
    cliente, servico, material, agendamento, servicosAtivos, custoUso, custoServico, lucroServico, margemServico,
    horarioDia, doDia, fim, ocupa, conflito, horariosLivres,
    criarAgendamento, editarAgendamento, mudarStatus, concluir, pedirPeloLink, pedidosPendentes,
    salvarCliente, excluirCliente, buscarClientes, historico, statsCliente, manutencoes, aniversariantes, precisaAnamnese, salvarAnamnese, salvarFicha,
    salvarServico, alternarServico, salvarMaterial, excluirMaterial,
    CAT_DESP, salvarDespesa, excluirDespesa, resumo, resumoMes, limitesMes, mesDe, meta, definirMeta,
    salvarEstudio, salvarHorarios, bloquearDia, desbloquearDia, exportar, importar, recomecar
  };
})();

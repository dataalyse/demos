// Ajustes (só ADM): loja, garantia, taxas, limites, alertas, avaliação, fiscal, impressão, mensagens, usuários e backup
window.Pages = window.Pages || {};
Pages.ajustes = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const VARS = ['{cliente}', '{aparelho}', '{os}', '{valor}', '{link}', '{previsao}', '{garantia}', '{loja}', '{acompanhar}'];

  // Bloco de formulário que salva sozinho no botão
  function bloco(id, titulo, ico, sub, fields, extra = '') {
    return `<div class="card pad" id="${id}"><h3 class="row" style="margin:0 0 4px;font-size:15px">${icon(ico, 17)} ${titulo}</h3>${sub ? `<p class="muted small" style="margin:0 0 12px">${sub}</p>` : ''}
      <form class="form-grid" novalidate>${fields.map(UI.campo).join('')}</form>${extra}<div class="row mt"><button class="btn primary sm" data-salvar="${id}">${icon('check', 14)} Salvar</button></div></div>`;
  }

  function render(root) {
    const c = DB.S.cfg, L = c.loja, G = c.garantia, A = c.alertas, T = c.taxas, AV = c.avaliacao, FI = c.fiscal;
    const defs = {
      loja: [{ name: 'nome', label: 'Nome da loja', value: L.nome }, { name: 'cnpj', label: 'CNPJ', value: F.doc(L.cnpj) }, { name: 'endereco', label: 'Endereço', value: L.endereco, span: true },
        { name: 'telefone', label: 'Telefone', value: F.fone(L.telefone) }, { name: 'whatsapp', label: 'WhatsApp', value: F.fone(L.whatsapp) }, { name: 'instagram', label: 'Instagram', value: L.instagram },
        { name: 'horario', label: 'Horário de funcionamento', value: L.horario, span: true, hint: 'Aparece na área do cliente quando o aparelho está pronto.' }],
      regras: [{ name: 'servicoDias', label: 'Garantia de serviço (dias)', type: 'number', value: G.servicoDias }, { name: 'aparelhoDias', label: 'Garantia de aparelho (dias)', type: 'number', value: G.aparelhoDias },
        { name: 'limite', label: 'Desconto máximo da atendente (%)', type: 'number', value: c.limiteDescontoAtendente, hint: 'Acima disso, pede o PIN do dono.' },
        { name: 'analiseHoras', label: 'Alerta: OS em análise há mais de (horas)', type: 'number', value: A.analiseHoras }, { name: 'prontoDias', label: 'Alerta: pronto sem retirada há mais de (dias)', type: 'number', value: A.prontoDias },
        { name: 'aparelhoParadoDias', label: 'Alerta: aparelho parado há mais de (dias)', type: 'number', value: A.aparelhoParadoDias }],
      taxas: [{ name: 'debito', label: 'Débito (%)', type: 'number', decimals: 2, value: T.debito }, { name: 'credito', label: 'Crédito à vista (%)', type: 'number', decimals: 2, value: T.credito }]
        .concat(Object.keys(T.parcelado).map(n => ({ name: 'p' + n, label: `Crédito ${n}x (%)`, type: 'number', decimals: 2, value: T.parcelado[n] }))),
      aval: [{ name: 'margemCompraPct', label: 'Margem na compra (%)', type: 'number', value: AV.margemCompraPct, hint: 'Quanto abaixo do preço de venda a loja paga.' }, { name: 'descontoDefeitoPct', label: 'Desconto por defeito (%)', type: 'number', value: AV.descontoDefeitoPct }, { name: 'descontoBateriaPct', label: 'Desconto bateria < 80% (%)', type: 'number', value: AV.descontoBateriaPct }],
      fiscal: [{ name: 'modo', label: 'Modo', type: 'select', options: [['simulado', 'Simulação (demonstração)'], ['producao', 'Produção (requer integração)']], value: FI.modo }, { name: 'regime', label: 'Regime tributário', type: 'select', options: ['Simples', 'Lucro Presumido', 'MEI'], value: FI.regime },
        { name: 'provedor', label: 'Provedor emissor', type: 'select', options: Fiscal.PROVEDORES, value: FI.provedor }, { name: 'token', label: 'Token da API do provedor', type: 'password', value: FI.token, placeholder: 'Fornecido pelo provedor' },
        { name: 'ie', label: 'Inscrição estadual', value: FI.ie }, { name: 'im', label: 'Inscrição municipal', value: FI.im }, { name: 'serieNFCe', label: 'Série da NFC-e', type: 'number', value: FI.serieNFCe }, { name: 'proxNumNFCe', label: 'Próximo nº NFC-e', type: 'number', value: FI.proxNumNFCe }]
    };
    const us = DB.S.usuarios;
    root.innerHTML = `<div class="grid g-2" style="align-items:start">
      ${bloco('cf-loja', 'Dados da loja', 'store', 'Aparecem nos comprovantes, termos e mensagens.', defs.loja)}
      ${bloco('cf-regras', 'Garantia, descontos e alertas', 'shield', 'Regras do dia a dia do balcão e da bancada.', defs.regras)}
      ${bloco('cf-taxas', 'Taxas da maquininha', 'card', 'Usadas para calcular o líquido de cada venda.', defs.taxas)}
      ${bloco('cf-aval', 'Avaliação de seminovos', 'swap', 'Base da faixa sugerida na compra ou troca (F6).', defs.aval)}
      ${bloco('cf-fiscal', 'Nota fiscal (NFC-e e NFS-e)', 'doc', '', defs.fiscal, `<div class="alert warn mt">${icon('info', 15)}<div>${e(Fiscal.AVISO)} Nesta demonstração, só o modo <b>Simulação</b> emite (com marca d'água).</div></div>
        <div class="field mt"><label>Certificado digital A1 (.pfx)</label><input type="file" class="input" id="cf-cert" accept=".pfx,.p12"><div class="hint">${FI.certificado ? 'Arquivo carregado: ' + e(FI.certificado) : 'Nenhum certificado carregado.'}</div></div>`)}
      <div class="card pad"><h3 class="row" style="margin:0 0 4px;font-size:15px">${icon('printer', 17)} Impressão</h3><p class="muted small" style="margin:0 0 12px">Formato que abre primeiro na prévia (dá para trocar na hora).</p>
        <div class="seg" id="cf-imp">${[['80mm', 'Cupom 80mm'], ['a4', 'Folha A4']].map(([k, l]) => `<button class="${c.impressao.padrao === k ? 'on' : ''}" data-imp="${k}">${l}</button>`).join('')}</div></div>
    </div>
    <div class="card pad mt"><h3 class="row" style="margin:0 0 4px;font-size:15px">${icon('message', 17)} Mensagens de WhatsApp</h3><p class="muted small" style="margin:0 0 12px">Variáveis: ${VARS.map(v => `<code>${v}</code>`).join(' ')}</p>
      <div class="grid g-2">${Object.keys(DB.MSG_NOMES).map(k => `<div class="field"><label>${DB.MSG_NOMES[k]}</label><textarea class="input" rows="3" data-msg="${k}">${e(c.msgs[k] || DB.MSG_PADRAO[k])}</textarea><div class="hint"><a href="#" data-pad="${k}">Voltar ao padrão</a></div></div>`).join('')}</div>
      <div class="row mt"><button class="btn primary sm" id="cf-msgs">${icon('check', 14)} Salvar mensagens</button></div></div>
    <div class="card mt"><div class="card-h"><h3>${icon('users', 16)} Usuários e PIN</h3><button class="btn sm" id="cf-novo" style="margin-left:auto">${icon('plus', 14)} Novo usuário</button></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>Nome</th><th>Perfil</th><th class="r">Comissão venda</th><th class="r">Comissão serviço</th><th class="r">Comissão OS</th><th class="r">Meta de OS</th><th>PIN</th><th>Situação</th><th></th></tr></thead><tbody>
      ${us.map(u => `<tr><td>${UI.avatar(u.nome, 'sm p-' + u.perfil)} <b>${e(u.nome)}</b></td><td>${DB.PERFIS[u.perfil]}${u.fazReparo ? ' · faz reparo' : ''}</td><td class="r">${u.comissaoVendaPct || 0}%</td><td class="r">${u.comissaoServicoPct || 0}%</td><td class="r">${u.comissaoOSPct || 0}%</td><td class="r">${u.metaOS ? u.metaOS + '/mês' : '—'}</td><td>••••</td><td>${u.ativo === false ? UI.badge('cancelada', 'Inativo') : UI.badge('paga', 'Ativo')}</td><td class="r"><button class="btn sm ghost" data-us="${u.id}">${icon('edit', 13)} Editar</button></td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="card pad mt"><h3 class="row" style="margin:0 0 4px;font-size:15px">${icon('download', 17)} Backup e dados de exemplo</h3><p class="muted small" style="margin:0 0 12px">Os dados ficam salvos neste navegador. Faça backup antes de trocar de computador.</p>
      <div class="row wrap"><button class="btn" id="cf-exp">${icon('download', 15)} Baixar backup</button><label class="btn" style="cursor:pointer">${icon('upload', 15)} Restaurar backup<input type="file" id="cf-imp-f" accept=".json" hidden></label>
        <button class="btn" id="cf-rest">${icon('refresh', 15)} Restaurar dados de exemplo</button><button class="btn danger" id="cf-zero">${icon('trash', 15)} Começar do zero</button></div></div>`;

    const ler = id => UI.lerCampos($(`#${id} form`), defs[id.replace('cf-', '')]);
    const salvar = (id, fn) => $(`[data-salvar="${id}"]`).onclick = () => { if (UI.run(() => fn(ler(id)), 'Ajustes salvos.')) App.refresh(); };
    salvar('cf-loja', d => DB.salvarCfg('loja', { nome: d.nome.trim() || 'Datacel', cnpj: d.cnpj.replace(/\D/g, ''), endereco: d.endereco, telefone: d.telefone.replace(/\D/g, ''), whatsapp: d.whatsapp.replace(/\D/g, ''), instagram: d.instagram, horario: d.horario.trim() }));
    salvar('cf-regras', d => {
      if ([d.servicoDias, d.aparelhoDias, d.analiseHoras, d.prontoDias, d.aparelhoParadoDias].some(x => !(x > 0))) DB.erro('Preencha os prazos com números maiores que zero.');
      if (!(d.limite >= 0 && d.limite <= 100)) DB.erro('O limite de desconto vai de 0 a 100%.');
      DB.salvarCfg('garantia', { servicoDias: Math.round(d.servicoDias), aparelhoDias: Math.round(d.aparelhoDias) });
      DB.salvarCfg('alertas', { analiseHoras: Math.round(d.analiseHoras), prontoDias: Math.round(d.prontoDias), aparelhoParadoDias: Math.round(d.aparelhoParadoDias) });
      DB.salvarCfg(null, { limiteDescontoAtendente: d.limite });
    });
    salvar('cf-taxas', d => { const par = {}; Object.keys(T.parcelado).forEach(n => { par[n] = d['p' + n] || 0; }); DB.salvarCfg('taxas', { debito: d.debito || 0, credito: d.credito || 0, parcelado: par }); });
    salvar('cf-aval', d => DB.salvarCfg('avaliacao', d));
    salvar('cf-fiscal', d => { if (d.modo === 'producao') DB.erro('Modo Produção ainda não está disponível nesta demonstração. ' + Fiscal.AVISO); DB.salvarCfg('fiscal', Object.assign(d, { serieNFCe: Math.max(1, Math.round(d.serieNFCe)), proxNumNFCe: Math.max(1, Math.round(d.proxNumNFCe)) })); });
    $('#cf-cert').onchange = ev => { const f = ev.target.files[0]; if (f && UI.run(() => DB.salvarCfg('fiscal', { certificado: f.name }), 'Certificado registrado (na demonstração, só o nome do arquivo).')) App.refresh(); };
    $$('[data-imp]').forEach(b => b.onclick = () => { if (UI.run(() => DB.salvarCfg('impressao', { padrao: b.dataset.imp }), 'Formato padrão salvo.')) App.refresh(); });
    $$('[data-pad]').forEach(a => a.onclick = ev => { ev.preventDefault(); $(`[data-msg="${a.dataset.pad}"]`).value = DB.MSG_PADRAO[a.dataset.pad]; });
    $('#cf-msgs').onclick = () => { const msgs = {}; $$('[data-msg]').forEach(t => { const v = t.value.trim(); if (v && v !== DB.MSG_PADRAO[t.dataset.msg]) msgs[t.dataset.msg] = v; }); if (UI.run(() => { DB.S.cfg.msgs = {}; DB.salvarCfg('msgs', msgs); }, 'Mensagens salvas.')) App.refresh(); };
    $('#cf-novo').onclick = () => usuario();
    $$('[data-us]').forEach(b => b.onclick = () => usuario(DB.usuario(b.dataset.us)));
    $('#cf-exp').onclick = () => UI.baixar(`datacel-backup-${DB.hoje()}.json`, DB.exportar(), 'application/json');
    $('#cf-imp-f').onchange = ev => { const f = ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { if (UI.run(() => DB.importar(r.result), 'Backup restaurado.')) { if (!DB.U) App.trocarUsuario(); else App.refresh(); } }; r.readAsText(f); };
    $('#cf-rest').onclick = async () => { if (await UI.confirmar('Restaurar os dados de exemplo? Tudo o que foi lançado nesta demonstração será substituído.', { ok: 'Restaurar dados de exemplo', danger: true })) { DB.restaurarExemplo(); UI.toast('Dados de exemplo restaurados.'); if (!DB.U) App.trocarUsuario(); else App.go('painel'); } };
    $('#cf-zero').onclick = async () => { if (await UI.confirmar('Apagar clientes, OS, estoque e vendas e começar do zero? Os usuários e os ajustes ficam.', { ok: 'Começar do zero', danger: true })) { DB.comecarDoZero(); UI.toast('Sistema zerado. Bom começo!'); App.go('painel'); } };
  }

  function usuario(u) {
    UI.form({ title: u ? 'Editar usuário' : 'Novo usuário', cols: 3,
      fields: [{ name: 'nome', label: 'Nome', value: u && u.nome, autofocus: true }, { name: 'perfil', label: 'Perfil', type: 'select', options: Object.entries(DB.PERFIS), value: u ? u.perfil : 'atendente' }, { name: 'pin', label: 'PIN (4 dígitos)', type: 'password', value: u ? u.pin : '' },
        { name: 'comissaoVendaPct', label: 'Comissão sobre vendas (%)', type: 'number', decimals: 1, value: u ? u.comissaoVendaPct : 0 }, { name: 'comissaoServicoPct', label: 'Comissão sobre mão de obra (%)', type: 'number', decimals: 1, value: u ? u.comissaoServicoPct : 0, hint: 'Técnico: sobre a mão de obra das OS que ele conserta.' },
        { name: 'comissaoOSPct', label: 'Comissão sobre OS abertas (%)', type: 'number', decimals: 1, value: u ? u.comissaoOSPct || 0 : 0, hint: 'Sobre o valor da OS que a pessoa abriu no balcão. Conta quando a OS é entregue e paga.' },
        { name: 'metaOS', label: 'Meta de OS por mês', type: 'number', value: u ? u.metaOS || 0 : 0, hint: 'Quantidade de OS abertas no balcão. 0 = sem meta.' },
        { name: 'ativo', label: 'Ativo', type: 'checkbox', value: u ? u.ativo !== false : true }],
      onSubmit: d => { const r = UI.run(() => DB.salvarUsuario(Object.assign({ id: u && u.id }, d)), 'Usuário salvo.'); if (r) App.refresh(); return r; } });
  }

  return { title: 'Ajustes', render };
})();

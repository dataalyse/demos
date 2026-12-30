// Dados de exemplo da Datacel. Datas sempre relativas a hoje, para a demonstração nunca parecer velha.
window.Seed = (function () {
  function gerar() {
    let seed = 20261215;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const r2 = F.r2;
    const H = F.hojeISO();
    const agora = new Date();
    const dia = off => F.addDias(H, off);
    // timestamp de um dia relativo, numa hora fixa (nunca no futuro)
    const ts = (off, h, m = 0) => {
      const d = F.parseData(dia(off)); d.setHours(h, m, 0, 0);
      if (d > agora) return new Date(agora.getTime() - 60000 * ri(5, 40)).toISOString();
      return d.toISOString();
    };
    const minAtras = min => new Date(agora.getTime() - min * 60000).toISOString();
    // histórico: os 3 meses anteriores completos + o mês atual (para "Mês anterior" comparar com um mês cheio)
    const DIAS_HIST = F.diasEntre(F.addMeses(H.slice(0, 8) + '01', -3), H);
    // pequeno crescimento mês a mês (o mês atual vende um pouco mais que os anteriores)
    const fatorMes = d => { const m = (+H.slice(0, 4) - +d.slice(0, 4)) * 12 + (+H.slice(5, 7) - +d.slice(5, 7)); return [1.08, 1, .96, .92][m] || .92; };
    const somaH = (iso, h) => { const d = new Date(new Date(iso).getTime() + h * 3600000); return (d > agora ? new Date(agora.getTime() - 120000) : d).toISOString(); };
    let n = 0; const id = p => p + (++n).toString(36);
    const imei = () => '35' + String(ri(1000000, 9999999)) + String(ri(100000, 999999));
    const cpf = () => String(ri(100, 999)) + String(ri(100, 999)) + String(ri(100, 999)) + String(ri(10, 99));

    const D = {
      versao: 3, gerado_em: H, alterado: false,
      cfg: {
        loja: { nome: 'Datacel', cnpj: '32456789000154', ie: '87.654.32-1', im: '0123456', endereco: 'Rua do Comércio, 120 · Centro · Angra dos Reis/RJ', telefone: '2433481200', whatsapp: '24998812000', instagram: '@datacel.angra', horario: 'Seg a sex, 9h às 18h · Sáb, 9h às 13h' },
        garantia: { aparelhoDias: 90, servicoDias: 90 },
        taxas: { pix: 0, dinheiro: 0, debito: 1.39, credito: 3.09, parcelado: { 2: 4.6, 3: 5.4, 4: 6.2, 5: 7.0, 6: 7.8, 7: 8.6, 8: 9.4, 9: 10.2, 10: 11.0, 11: 11.9, 12: 12.9 } },
        limiteDescontoAtendente: 10,
        alertas: { analiseHoras: 24, prontoDias: 15, aparelhoParadoDias: 30 },
        avaliacao: { margemCompraPct: 38, descontoDefeitoPct: 8, descontoBateriaPct: 10 },
        fiscal: { modo: 'simulado', regime: 'Simples', provedor: 'Focus NFe', token: '', certificado: null, serieNFCe: 1, proxNumNFCe: 1, proxNumNFSe: 1, cnpj: '32456789000154', ie: '87.654.32-1', im: '0123456' },
        impressao: { padrao: '80mm' },
        msgs: {}
      },
      usuarios: [
        { id: 'us_jef', nome: 'Jefferson', perfil: 'adm', pin: '0000', comissaoVendaPct: 0, comissaoServicoPct: 0, comissaoOSPct: 0, metaOS: 0, ativo: true, fazReparo: true },
        { id: 'us_ana', nome: 'Ana', perfil: 'atendente', pin: '0000', comissaoVendaPct: 2, comissaoServicoPct: 0, comissaoOSPct: 1, metaOS: 15, ativo: true },
        { id: 'us_raf', nome: 'Rafael', perfil: 'tecnico', pin: '0000', comissaoVendaPct: 0, comissaoServicoPct: 30, comissaoOSPct: 0, metaOS: 0, ativo: true },
        { id: 'us_bru', nome: 'Bruno', perfil: 'tecnico', pin: '0000', comissaoVendaPct: 0, comissaoServicoPct: 30, comissaoOSPct: 0, metaOS: 0, ativo: true }
      ],
      clientes: [], fornecedores: [], aparelhos: [], pecas: [], acessorios: [], movEstoque: [], rma: [], os: [], avaliacoes: [],
      vendas: [], caixas: [], contasPagar: [], comissoesPagas: [], notas: [], eventos: [], seq: { os: 1001, venda: 1, avaliacao: 1 }
    };
    const T = D.cfg.taxas;
    const taxa = (forma, parc) => forma === 'credito' ? (parc > 1 ? T.parcelado[parc] : T.credito) : T[forma] || 0;

    // ------------------------------------------------ clientes
    const nomes = ['Carlos Eduardo Silva', 'Mariana Costa', 'João Pedro Almeida', 'Fernanda Ribeiro', 'Lucas Martins', 'Juliana Rocha', 'Rafael Moura', 'Patrícia Gomes',
      'Thiago Barbosa', 'Camila Freitas', 'André Luiz Teixeira', 'Beatriz Araújo', 'Gabriel Santos', 'Larissa Oliveira', 'Diego Carvalho', 'Aline Pereira', 'Rodrigo Lima',
      'Vanessa Souza', 'Felipe Nunes', 'Tatiane Mendes', 'Marcelo Dias', 'Renata Cardoso', 'Bruno Henrique Lopes', 'Priscila Azevedo', 'Gustavo Pinto', 'Sabrina Correia',
      'Leandro Batista', 'Natália Vieira', 'Paulo Roberto Fonseca', 'Débora Monteiro', 'Vinícius Ramos', 'Elaine Cristina Duarte'];
    nomes.forEach((nome, i) => D.clientes.push({ id: 'cl' + (i + 1), nome, telefone: '249' + String(ri(81000000, 99899999)), cpfCnpj: rnd() < .75 ? cpf() : '',
      email: rnd() < .4 ? F.semAcento(nome.split(' ')[0]) + ri(10, 99) + '@gmail.com' : '', endereco: '', nascimento: rnd() < .5 ? `19${ri(70, 99)}-${F.pad(ri(1, 12))}-${F.pad(ri(1, 28))}` : '',
      obs: pick(['', '', '', 'Prefere contato pelo WhatsApp', 'Cliente antigo, sempre volta', 'Trabalha no comércio ao lado']), criadoEm: dia(-ri(20, 400)) }));
    const CL = i => D.clientes[i].id;

    // ------------------------------------------------ fornecedores
    D.fornecedores.push(
      { id: 'fn1', nome: 'Distribuidora Rio Peças', contato: 'Marcos', telefone: '21997451230', cnpj: '11222333000181', prazoEntregaDias: 2, obs: 'Telas e baterias. Entrega via motoboy.' },
      { id: 'fn2', nome: 'Cell Import', contato: 'Patrícia', telefone: '11988123400', cnpj: '22333444000172', prazoEntregaDias: 3, obs: 'Acessórios. Pedido mínimo R$ 300.' },
      { id: 'fn3', nome: 'Mega Parts', contato: 'Renato', telefone: '21991234567', cnpj: '33444555000163', prazoEntregaDias: 4, obs: 'Conectores, flex e telas paralelas.' });

    // ------------------------------------------------ peças
    const PC = [
      ['Tela iPhone 11 (Incell)', 'Tela', ['iPhone 11'], 'Premium', 'fn1', 1, 3, 145, 380, 'Gaveta A1'],
      ['Tela iPhone 11 Original', 'Tela', ['iPhone 11'], 'Original', 'fn1', 1, 1, 390, 750, 'Gaveta A1'],
      ['Tela iPhone XR (Incell)', 'Tela', ['iPhone XR'], 'Premium', 'fn1', 2, 2, 130, 350, 'Gaveta A2'],
      ['Tela iPhone 12 / 12 Pro (OLED)', 'Tela', ['iPhone 12', 'iPhone 12 Pro'], 'Premium', 'fn1', 2, 2, 260, 590, 'Gaveta A3'],
      ['Tela iPhone 13 (OLED)', 'Tela', ['iPhone 13'], 'Premium', 'fn1', 0, 1, 420, 890, 'Gaveta A3'],
      ['Tela Galaxy A15', 'Tela', ['Galaxy A15'], 'Paralela', 'fn3', 3, 2, 95, 260, 'Gaveta B1'],
      ['Tela Galaxy A34', 'Tela', ['Galaxy A34'], 'Premium', 'fn1', 2, 1, 180, 420, 'Gaveta B1'],
      ['Tela Galaxy A54', 'Tela', ['Galaxy A54'], 'Paralela', 'fn3', 1, 2, 160, 390, 'Gaveta B2'],
      ['Tela Galaxy S21 FE', 'Tela', ['Galaxy S21 FE'], 'Premium', 'fn1', 1, 1, 330, 720, 'Gaveta B2'],
      ['Tela Moto G84', 'Tela', ['Moto G84'], 'Paralela', 'fn3', 2, 1, 150, 360, 'Gaveta C1'],
      ['Tela Moto Edge 30', 'Tela', ['Edge 30'], 'Paralela', 'fn3', 0, 1, 280, 620, 'Gaveta C1'],
      ['Tela Redmi Note 13', 'Tela', ['Redmi Note 13'], 'Paralela', 'fn3', 2, 1, 120, 320, 'Gaveta C2'],
      ['Bateria iPhone 11', 'Bateria', ['iPhone 11'], 'Premium', 'fn1', 4, 3, 70, 220, 'Caixa D1'],
      ['Bateria iPhone XR', 'Bateria', ['iPhone XR'], 'Premium', 'fn1', 3, 2, 65, 200, 'Caixa D1'],
      ['Bateria iPhone 12 / 12 Pro', 'Bateria', ['iPhone 12', 'iPhone 12 Pro'], 'Premium', 'fn1', 3, 2, 85, 250, 'Caixa D1'],
      ['Bateria iPhone 13', 'Bateria', ['iPhone 13'], 'Original', 'fn1', 1, 2, 95, 270, 'Caixa D2'],
      ['Bateria Galaxy A54', 'Bateria', ['Galaxy A54'], 'Premium', 'fn1', 2, 1, 60, 180, 'Caixa D2'],
      ['Bateria Moto G84', 'Bateria', ['Moto G84'], 'Premium', 'fn1', 2, 1, 55, 170, 'Caixa D2'],
      ['Conector de carga iPhone 11 (flex)', 'Conector', ['iPhone 11'], 'Premium', 'fn3', 3, 2, 35, 160, 'Caixa E1'],
      ['Conector de carga Galaxy A15 / A34', 'Conector', ['Galaxy A15', 'Galaxy A34'], 'Paralela', 'fn3', 5, 3, 18, 120, 'Caixa E1'],
      ['Conector de carga Moto G84', 'Conector', ['Moto G84'], 'Paralela', 'fn3', 1, 2, 22, 130, 'Caixa E1'],
      ['Conector de carga Redmi Note 13', 'Conector', ['Redmi Note 13'], 'Paralela', 'fn3', 3, 2, 20, 120, 'Caixa E2'],
      ['Câmera traseira iPhone 11', 'Câmera', ['iPhone 11'], 'Original', 'fn1', 1, 1, 180, 420, 'Caixa F1'],
      ['Câmera frontal iPhone 12', 'Câmera', ['iPhone 12', 'iPhone 12 Pro'], 'Premium', 'fn1', 1, 1, 120, 300, 'Caixa F1'],
      ['Flex botão power iPhone XR', 'Flex', ['iPhone XR'], 'Premium', 'fn3', 2, 1, 25, 120, 'Caixa E2'],
      ['Tampa traseira Galaxy S21 FE', 'Tampa', ['Galaxy S21 FE'], 'Paralela', 'fn3', 1, 1, 70, 190, 'Caixa F2']
    ];
    PC.forEach(([nome, categoria, compativel, qualidade, fornecedorId, qtd, minimo, custo, precoSugerido, localizacao], i) =>
      D.pecas.push({ id: 'pc' + (i + 1), nome, categoria, compativel, qualidade, fornecedorId, qtd, minimo, custo, precoSugerido, localizacao, ncm: '85177099' }));
    const P = nome => D.pecas.find(p => p.nome === nome);
    const pecaPara = (modelo, cat) => D.pecas.filter(p => p.categoria === cat && p.compativel.includes(modelo)).sort((a, b) => a.custo - b.custo)[0];

    // ------------------------------------------------ acessórios
    const AC = [
      ['Película 3D iPhone 11 / XR', 'Películas', '7891234500011', '39199090', 14, 10, 4.5, 30, 'fn2'],
      ['Película 3D iPhone 12 / 13', 'Películas', '7891234500028', '39199090', 12, 10, 5, 30, 'fn2'],
      ['Película de privacidade iPhone', 'Películas', '7891234500035', '39199090', 3, 5, 9, 50, 'fn2'],
      ['Película 3D Galaxy linha A', 'Películas', '7891234500042', '39199090', 10, 8, 4, 25, 'fn2'],
      ['Capinha anti-impacto iPhone 11', 'Capinhas', '7891234500059', '39269090', 8, 5, 8, 45, 'fn2'],
      ['Capinha anti-impacto iPhone 12 / 13', 'Capinhas', '7891234500066', '39269090', 7, 5, 9, 49, 'fn2'],
      ['Capinha silicone Galaxy A54', 'Capinhas', '7891234500073', '39269090', 5, 4, 7, 39, 'fn2'],
      ['Carregador 20W USB-C (fonte)', 'Carregadores', '7891234500080', '85044010', 6, 5, 28, 89, 'fn2'],
      ['Cabo USB-C para Lightning 1 m', 'Cabos', '7891234500097', '85444200', 2, 6, 12, 59, 'fn2'],
      ['Cabo USB-C para USB-C 1 m', 'Cabos', '7891234500103', '85444200', 9, 6, 8, 39, 'fn2'],
      ['Fone Bluetooth TWS', 'Fones', '7891234500110', '85183000', 5, 3, 45, 129, 'fn2'],
      ['Fone com fio P2', 'Fones', '7891234500127', '85183000', 6, 3, 9, 35, 'fn2'],
      ['Suporte veicular magnético', 'Suportes', '7891234500134', '39269090', 4, 2, 14, 49, 'fn2'],
      ['Cartão de memória 64 GB', 'Memória', '7891234500141', '85235190', 1, 3, 22, 69, 'fn2'],
      ['Carregador veicular 2 USB', 'Carregadores', '7891234500158', '85044010', 5, 2, 15, 49, 'fn2']
    ];
    AC.forEach(([nome, categoria, codigoBarras, ncm, qtd, minimo, custo, preco, fornecedorId], i) =>
      D.acessorios.push({ id: 'ac' + (i + 1), nome, categoria, codigoBarras, ncm, qtd, minimo, custo, preco, fornecedorId }));
    const A = nome => D.acessorios.find(a => a.nome === nome);
    const peliculaPara = modelo => modelo.startsWith('iPhone 1') && !modelo.startsWith('iPhone 11') ? A('Película 3D iPhone 12 / 13') : modelo.startsWith('iPhone') ? A('Película 3D iPhone 11 / XR') : A('Película 3D Galaxy linha A');

    const mov = (dt, tipo, itemTipo, itemId, qtd, custo, ref, usuario) => D.movEstoque.push({ id: id('mv'), dt, tipo, itemTipo, itemId, qtd, custo, ref, usuario: usuario || 'us_jef' });

    // ------------------------------------------------ aparelhos
    // [modelo, marca, armaz., cor, origem, entrada(dias atrás), aVenda(dias atrás)|null, custo, preço, bateria, condição, status, vendidoHá, fornecedor]
    const AP = [
      ['iPhone 12 Pro', 'Apple', '128 GB', 'Azul-pacífico', 'compra', 41, 36, 2000, 2799, 86, 'Muito bom', 'a_venda'],
      ['Galaxy S21 FE', 'Samsung', '128 GB', 'Grafite', 'fornecedor', 45, 39, 1250, 1799, 91, 'Muito bom', 'a_venda', null, 'fn1'],
      ['iPhone 11', 'Apple', '64 GB', 'Preto', 'troca', 18, 15, 1050, 1649, 84, 'Bom', 'a_venda'],
      ['iPhone 11', 'Apple', '128 GB', 'Branco', 'fornecedor', 10, 8, 1200, 1849, 88, 'Muito bom', 'a_venda', null, 'fn1'],
      ['iPhone 13', 'Apple', '128 GB', 'Meia-noite', 'fornecedor', 12, 12, 2400, 3199, 90, 'Excelente', 'a_venda', null, 'fn1'],
      ['iPhone XR', 'Apple', '64 GB', 'Vermelho', 'fornecedor', 20, 19, 700, 1149, 82, 'Bom', 'a_venda', null, 'fn1'],
      ['Galaxy A54', 'Samsung', '128 GB', 'Grafite', 'fornecedor', 9, 9, 1050, 1499, 95, 'Excelente', 'a_venda', null, 'fn2'],
      ['Moto G84', 'Motorola', '256 GB', 'Azul', 'fornecedor', 7, 7, 800, 1199, 100, 'Excelente', 'a_venda', null, 'fn2'],
      ['Redmi Note 13', 'Xiaomi', '256 GB', 'Preto', 'fornecedor', 5, 5, 720, 1099, 100, 'Excelente', 'a_venda', null, 'fn2'],
      ['Galaxy A34', 'Samsung', '128 GB', 'Prata', 'fornecedor', 14, 12, 750, 1199, 87, 'Muito bom', 'a_venda', null, 'fn1'],
      ['iPhone 12', 'Apple', '64 GB', 'Branco', 'compra', 2, null, 1550, 0, 79, 'Bom', 'em_revisao'],
      ['Edge 30', 'Motorola', '128 GB', 'Cinza', 'troca', 3, null, 780, 0, 85, 'Muito bom', 'em_revisao'],
      ['iPhone 11', 'Apple', '128 GB', 'Roxo', 'fornecedor', 50, 48, 1180, 1799, 92, 'Excelente', 'vendido', 30, 'fn1'],
      ['Galaxy A15', 'Samsung', '128 GB', 'Azul', 'fornecedor', 40, 40, 560, 899, 100, 'Excelente', 'vendido', 25, 'fn2'],
      ['iPhone 12', 'Apple', '128 GB', 'Preto', 'fornecedor', 46, 43, 1700, 2499, 89, 'Muito bom', 'vendido', 20, 'fn1'],
      ['iPhone XR', 'Apple', '128 GB', 'Preto', 'troca', 30, 28, 650, 1199, 83, 'Bom', 'vendido', 12],
      ['Galaxy A54', 'Samsung', '256 GB', 'Verde', 'fornecedor', 30, 30, 1150, 1649, 100, 'Excelente', 'vendido', 8, 'fn2'],
      ['Redmi Note 13', 'Xiaomi', '128 GB', 'Azul', 'fornecedor', 28, 28, 620, 999, 100, 'Excelente', 'vendido', 3, 'fn2']
    ];
    AP.forEach(([modelo, marca, armazenamento, cor, origem, ent, av, custo, preco, bat, condicao, status, vendidoHa, fornecedorId], i) => {
      const a = { id: 'ap' + (i + 1), marca, modelo, armazenamento, cor, imei: imei(), imei2: marca === 'Apple' ? '' : imei(), serie: '', bateriaSaude: bat, condicao, ncm: '85171300',
        origem, origemRef: null, fornecedorId: fornecedorId || null, clienteOrigemId: null, custo, custoRevisao: 0, preco, precoMinimo: preco ? Math.round(Math.max(custo * 1.12, preco * .9) / 10) * 10 : 0,
        status: status === 'vendido' ? 'a_venda' : status, checklist: {}, fotos: [], entrada: dia(-ent), aVendaEm: av != null ? dia(-av) : null, vendaId: null, garantiaAte: null, obs: '', historico: [], _vendidoHa: vendidoHa };
      if (origem === 'fornecedor') {
        a.historico.push({ dt: ts(-ent, 10, 15), txt: `Entrada do fornecedor ${D.fornecedores.find(f => f.id === fornecedorId).nome} por ${F.moeda(custo)}` });
        mov(ts(-ent, 10, 15), 'entrada', 'aparelho', a.id, 1, custo, 'Entrada de aparelho');
      }
      D.aparelhos.push(a);
    });
    const AP_ = i => D.aparelhos[i];

    // ------------------------------------------------ avaliações (compra / troca / recusadas)
    const avaliar = (off, h, clienteIdx, apIdx, tipo, valor, extra = {}) => {
      const c = D.clientes[clienteIdx], a = apIdx != null ? AP_(apIdx) : null;
      const ap = a ? { marca: a.marca, modelo: a.modelo, armazenamento: a.armazenamento, cor: a.cor, imei: a.imei, imei2: a.imei2 } : extra.aparelho;
      const itens = {}; D.usuarios && ['Tela (sem manchas/trincos, touch ok)', 'Câmeras', 'Face ID / biometria', 'Alto-falante', 'Microfone', 'Botões', 'Carregamento', 'Sinal / chip', 'Wi-Fi', 'Sem sinais de abertura ou umidade'].forEach(k => { itens[k] = 'ok'; });
      if (extra.defeito) itens[extra.defeito] = 'defeito';
      if (!c.cpfCnpj) c.cpfCnpj = cpf();
      const av = { id: id('av'), num: 0, dt: ts(off, h, 20), clienteId: c.id, aparelho: ap,
        checklist: { imeiConferido: true, semRestricao: true, contaDesvinculada: extra.status !== 'recusada' || extra.icloud !== true, bateria: a ? a.bateriaSaude : extra.bateria, itens, caixa: rnd() < .6, nota: rnd() < .4, carregador: rnd() < .5 },
        bateria: a ? a.bateriaSaude : extra.bateria, valorOfertado: valor, valorFinal: extra.status === 'recusada' ? 0 : valor, tipo, status: extra.status || 'aceita', motivoRecusa: extra.motivo || '',
        docFoto: null, termoAceite: extra.status !== 'recusada', aparelhoId: a ? a.id : null, vendaId: null, usuarioId: pick(['us_ana', 'us_ana', 'us_jef']), pagamento: tipo === 'compra' ? (extra.pagamento || 'pix') : null };
      if (a) {
        a.origemRef = av.id; a.clienteOrigemId = c.id; a.checklist = av.checklist;
        a.historico.push({ dt: av.dt, txt: `${tipo === 'troca' ? 'Recebido na troca' : 'Comprado'} de ${c.nome} por ${F.moeda(valor)}` });
      }
      D.avaliacoes.push(av); return av;
    };
    const avCompra1 = avaliar(-41, 15, 6, 0, 'compra', 2000, { pagamento: 'pix' });
    const avTroca1 = avaliar(-18, 11, 9, 2, 'troca', 1050);
    const avTroca3 = avaliar(-30, 10, 2, 15, 'troca', 650);
    const avCompra2 = avaliar(-2, 14, 20, 10, 'compra', 1550, { pagamento: 'pix' });
    const avTroca2 = avaliar(-3, 10, 3, 11, 'troca', 780);
    avaliar(-6, 17, 12, null, 'compra', 1400, { status: 'recusada', icloud: true, motivo: 'iCloud vinculado: o cliente não lembra a senha da conta.', aparelho: { marca: 'Apple', modelo: 'iPhone 11', armazenamento: '128 GB', cor: 'Verde', imei: imei(), imei2: '' }, bateria: 81 });
    avaliar(-22, 12, 27, null, 'troca', 900, { status: 'recusada', defeito: 'Tela (sem manchas/trincos, touch ok)', motivo: 'Tela com manchas; cliente não aceitou o valor ofertado.', aparelho: { marca: 'Samsung', modelo: 'Galaxy S20', armazenamento: '128 GB', cor: 'Azul', imei: imei(), imei2: imei() }, bateria: 76 });
    [AP_(0), AP_(2), AP_(15)].forEach(a => { if (a.aVendaEm) a.historico.push({ dt: ts(-F.diasEntre(a.aVendaEm, H), 17), txt: `Colocado à venda por ${F.moeda(a.preco)}` }); });
    D.aparelhos.filter(a => a.origem === 'fornecedor' && a.aVendaEm).forEach(a => a.historico.push({ dt: ts(-F.diasEntre(a.aVendaEm, H), 17, 30), txt: `Colocado à venda por ${F.moeda(a.preco)}` }));

    // ------------------------------------------------ OS
    const TEC = { raf: 'us_raf', bru: 'us_bru' };
    const CK = () => { const c = {}; ['Liga', 'Tela', 'Touch', 'Câmera frontal', 'Câmera traseira', 'Alto-falante', 'Microfone', 'Carregamento', 'Wi-Fi', 'Bluetooth', 'Biometria/Face ID', 'Botões', 'Sinais de umidade', 'Tampa traseira'].forEach(k => { c[k] = rnd() < .08 ? 'nt' : 'ok'; }); return c; };
    const CAT_DEF = { 'Tela quebrada': 'Tela', 'Bateria viciada': 'Bateria', 'Não carrega': 'Conector', 'Câmera': 'Câmera', 'Botão': 'Flex' };
    const MO = { 'Tela quebrada': 100, 'Bateria viciada': 60, 'Não carrega': 80, 'Câmera': 90, 'Botão': 90, 'Software': 150, 'Molhou': 220, 'Sem áudio': 160, 'Não liga': 240 };
    const CORES = ['Preto', 'Branco', 'Azul', 'Grafite', 'Verde', 'Prata', 'Vermelho', 'Roxo'];
    const MARCA = m => m.startsWith('iPhone') ? 'Apple' : m.startsWith('Galaxy') ? 'Samsung' : m.startsWith('Redmi') ? 'Xiaomi' : 'Motorola';
    const orcamentoPara = (modelo, defeito, garantia) => {
      const itens = [];
      const cat = CAT_DEF[defeito];
      const p = cat && pecaPara(modelo, cat);
      if (p) itens.push({ tipo: 'peca', pecaId: p.id, desc: p.nome, qtd: 1, valor: garantia ? 0 : p.precoSugerido, custo: p.custo });
      itens.push({ tipo: 'mao_obra', pecaId: null, desc: p ? 'Mão de obra · troca de ' + cat.toLowerCase() : { Software: 'Reinstalação do sistema e backup', Molhou: 'Limpeza química e recuperação de placa', 'Sem áudio': 'Reparo do circuito de áudio', 'Não liga': 'Reparo de placa (curto na linha de energia)' }[defeito] || 'Mão de obra', qtd: 1, valor: garantia ? 0 : MO[defeito] || 100, custo: 0 });
      return { itens, total: r2(itens.reduce((s, i) => s + i.valor * i.qtd, 0)), validadeDias: 7, enviadoEm: null, linkToken: Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6) };
    };
    // assinatura de exemplo (traço feito à mão), sempre igual para o mesmo número
    const assinaturaFake = k => {
      let x = 18, d = `M${x} ${60 + (k % 7)}`;
      for (let i = 0; i < 9; i++) { const a = 14 + ((k * (i + 3)) % 17), h = 22 + ((k * (i + 5)) % 19); d += ` q${a / 2} ${-h} ${a} ${(i % 2 ? -4 : 5)} t${a} ${(i % 3) - 1}`; x += a * 2; }
      return d + ` m${-x * .7} 12 l${x * .55} -6`;
    };
    let nTermo = 0;
    const termoDe = (o) => {
      if (o.garantiaDe || o.interna) return null;
      const d = o.defeitos[0], iphone = o.aparelho.marca === 'Apple';
      const riscos = d === 'Molhou' ? ['Aparelho chegou molhado ou oxidado', 'Risco de perder os dados do aparelho']
        : d === 'Não liga' ? ['Aparelho não liga: funções não testadas na entrada', 'Risco de perder os dados do aparelho']
        : d === 'Bateria viciada' && iphone ? ['Tela pode trincar ou soltar ao desmontar'] : d === 'Câmera' && iphone ? ['Tampa traseira de vidro pode trincar', 'Face ID, biometria ou câmera podem parar de funcionar'] : null;
      if (!riscos) return null;
      const k = ++nTermo, tela = k % 4 === 0;
      return { riscos, obs: '', forma: tela ? 'tela' : 'papel', assinatura: tela ? assinaturaFake(k) : null, em: o.dt, usuarioId: o.atendenteId, assinadoEm: somaH(o.dt, .05), assinadoPor: o.atendenteId, ocorrido: null };
    };
    const hist = (o, dt, de, para, usuarioId, obs) => { o.historico.push({ dt, de, para, usuarioId, obs: obs || '' }); o.status = para; };
    const mkOS = ({ dt, clienteIdx, modelo, defeito, tecnico, prioridade, previsao, cor, imeiOS, garantiaDe, interna, aparelhoId, defeitoTxt, taxa }) => {
      const o = { id: id('os'), num: 0, token: F.token(), dt, clienteId: interna ? null : CL(clienteIdx),
        aparelho: { marca: MARCA(modelo), modelo, cor: cor || pick(CORES), imei: imeiOS || (rnd() < .7 ? imei() : '') },
        senha: rnd() < .5 ? String(ri(100000, 999999)) : '', padraoDesenho: rnd() < .25 ? pick(['1-2-3-6-9', '1-4-7-8-9', '3-5-7', '1-5-9-6']) : '',
        defeitoRelatado: defeitoTxt || { 'Tela quebrada': 'Caiu e a tela trincou, touch falhando no canto.', 'Bateria viciada': 'Bateria descarrega muito rápido e desliga com 20%.', 'Não carrega': 'Só carrega com o cabo torto.', 'Câmera': 'Câmera embaçada e sem foco.', 'Botão': 'Botão de ligar afundado.', Software: 'Travando na logo depois de atualização.', Molhou: 'Caiu na água, não liga mais.', 'Sem áudio': 'Sem som nas ligações e no alto-falante.', 'Não liga': 'Apagou do nada e não liga mais.' }[defeito] || defeito,
        defeitos: [defeito], checklistEntrada: CK(), acessoriosDeixados: rnd() < .4 ? [pick(['Capinha', 'Chip', 'Carregador'])] : [], fotosEntrada: [],
        tecnicoId: tecnico, atendenteId: pick(['us_ana', 'us_ana', 'us_jef']), prioridade: prioridade || (rnd() < .15 ? 'urgente' : 'normal'), previsao: previsao || F.addDias(F.diaLocal(dt), 2),
        taxaDiagnostico: taxa || 0, diagnostico: '', orcamento: null, aprovacao: null, status: 'analise', historico: [], pecasAguardando: [], garantiaDe: garantiaDe || null, garantiaAte: null,
        vendaId: null, entregueEm: null, interna: !!interna, internaAparelhoId: aparelhoId || null, semReparo: false, pecasBaixadas: false };
      o.historico.push({ dt, de: null, para: 'analise', usuarioId: o.atendenteId, obs: garantiaDe ? 'Retorno em garantia' : interna ? 'OS interna de revisão' : 'OS aberta no balcão' });
      o.termoRisco = termoDe(o);
      D.os.push(o); return o;
    };
    const diag = { 'Tela quebrada': 'Display trincado, touch com falha. Troca do conjunto.', 'Bateria viciada': 'Saúde da bateria baixa, ciclos altos. Troca recomendada.', 'Não carrega': 'Conector de carga oxidado.', 'Câmera': 'Módulo da câmera com defeito.', 'Botão': 'Flex do botão rompido.', Software: 'Sistema corrompido. Reinstalação com backup.', Molhou: 'Oxidação na placa. Limpeza química.', 'Sem áudio': 'Falha no CI de áudio.', 'Não liga': 'Curto na linha de energia. Reparo de placa.' };
    // ciclo completo até "pronto" (e opcionalmente entregue). Peças: saída do estoque na conclusão.
    const ciclo = (o, { aprovarH = 3, reparoH = 20, prontoH = 30, canal, ate = 'pronto', garantia }) => {
      o.orcamento = orcamentoPara(o.aparelho.modelo, o.defeitos[0], garantia || o.interna);
      o.diagnostico = diag[o.defeitos[0]] || '';
      const tOrc = somaH(o.dt, aprovarH * .5);
      if (!garantia && !o.interna) { hist(o, tOrc, 'analise', 'orcamento', o.tecnicoId, 'Orçamento enviado ao cliente'); o.orcamento.enviadoEm = tOrc; }
      if (ate === 'orcamento') return o;
      const tApr = somaH(o.dt, aprovarH);
      o.aprovacao = { status: 'aprovado', em: tApr, canal: canal || pick(['whatsapp', 'link', 'balcao']), motivoRecusa: '' };
      if (!garantia && !o.interna) hist(o, tApr, 'orcamento', 'aprovado', 'us_ana', 'Orçamento aprovado');
      if (ate === 'aprovado') return o;
      if (ate === 'aguardando_peca') return o;
      hist(o, somaH(o.dt, reparoH), o.status, 'em_reparo', o.tecnicoId, 'Peças reservadas para o reparo');
      if (ate === 'em_reparo') return o;
      const tPronto = somaH(o.dt, prontoH);
      o.orcamento.itens.filter(i => i.tipo === 'peca').forEach(i => mov(tPronto, 'saida_os', 'peca', i.pecaId, -i.qtd, i.custo, 'OS', o.tecnicoId));
      o.pecasBaixadas = true;
      hist(o, tPronto, 'em_reparo', 'pronto', o.tecnicoId, 'Reparo concluído');
      return o;
    };

    // OS entregues desde o início do histórico (volume parecido em todos os meses)
    const MODELOS_OS = ['iPhone 11', 'iPhone 11', 'iPhone 11', 'iPhone XR', 'iPhone 12', 'iPhone 13', 'iPhone 12 Pro', 'Galaxy A15', 'Galaxy A15', 'Galaxy A34', 'Galaxy A54', 'Galaxy S21 FE', 'Moto G84', 'Moto G84', 'Edge 30', 'Redmi Note 13', 'Redmi Note 13'];
    const DEF_W = ['Tela quebrada', 'Tela quebrada', 'Tela quebrada', 'Tela quebrada', 'Bateria viciada', 'Bateria viciada', 'Não carrega', 'Não carrega', 'Câmera', 'Software', 'Molhou', 'Sem áudio', 'Botão', 'Não liga'];
    const entregues = [];
    const offsets = [];
    for (let k = DIAS_HIST; k >= 3; k -= 1.8 / fatorMes(dia(-Math.round(k)))) offsets.push(Math.round(k));
    offsets.forEach((off, i) => {
      if (F.parseData(dia(-off)).getDay() === 0) off -= 1;
      const recente = off <= 30;
      const forcarIp11 = recente && i % 3 === 0;
      const modelo = forcarIp11 ? 'iPhone 11' : pick(MODELOS_OS);
      let defeito = forcarIp11 ? 'Tela quebrada' : pick(DEF_W);
      if (defeito === 'Botão' && !modelo.startsWith('iPhone XR')) defeito = 'Software';
      if (defeito === 'Câmera' && !['iPhone 11', 'iPhone 12', 'iPhone 12 Pro'].includes(modelo)) defeito = 'Bateria viciada';
      if (defeito === 'Bateria viciada' && !pecaPara(modelo, 'Bateria')) defeito = 'Não carrega';
      if (defeito === 'Não carrega' && !pecaPara(modelo, 'Conector')) defeito = 'Software';
      const tecnico = (i * 11) % 20 < 11 ? TEC.raf : TEC.bru;
      const o = mkOS({ dt: ts(-off, ri(9, 16), ri(0, 59)), clienteIdx: ri(0, 29), modelo, defeito, tecnico });
      // Rafael quase sempre no prazo; Bruno atrasa mais
      const atrasa = tecnico === TEC.bru ? rnd() < .4 : rnd() < .08;
      const prontoH = atrasa ? ri(56, 80) : ri(22, 44);
      ciclo(o, { aprovarH: ri(2, 6), reparoH: Math.min(prontoH - 4, ri(16, 24)), prontoH });
      entregues.push({ o, entregaH: prontoH + ri(2, 30) });
    });
    // OS recusadas (devolvidas sem reparo)
    [[-44, 'Galaxy S21 FE', 'Não liga', 50, TEC.bru], [-27, 'iPhone 12 Pro', 'Molhou', 0, TEC.raf], [-11, 'Moto G84', 'Não liga', 50, TEC.bru]].forEach(([off, modelo, defeito, taxa, tec]) => {
      const o = mkOS({ dt: ts(off, 10, 30), clienteIdx: ri(0, 29), modelo, defeito, tecnico: tec, taxa });
      o.orcamento = orcamentoPara(modelo, defeito); o.diagnostico = diag[defeito];
      const t1 = somaH(o.dt, 5), t2 = somaH(o.dt, 26);
      hist(o, t1, 'analise', 'orcamento', tec, 'Orçamento enviado ao cliente'); o.orcamento.enviadoEm = t1;
      o.aprovacao = { status: 'recusado', em: t2, canal: 'whatsapp', motivoRecusa: pick(['Achou caro, vai comprar um novo.', 'Vai pensar e volta depois.']) };
      o.semReparo = true;
      hist(o, t2, 'orcamento', 'pronto', 'us_ana', 'Orçamento recusado · devolução sem reparo');
      entregues.push({ o, entregaH: 30 });
    });
    // retornos em garantia (Bruno tem mais retornos). Só em modelos com volume, para a taxa por modelo ficar realista (até 20%).
    const reparosDoModelo = m => entregues.filter(x => !x.o.semReparo && !x.o.garantiaDe && x.o.aparelho.modelo === m && F.diasEntre(F.diaLocal(x.o.dt), H) <= 90).length;
    const retornosModelo = {};
    const doTec = (tec, minOff, maxOff) => entregues.find(x => x.o.tecnicoId === tec && !x.o.semReparo && !x.o.garantiaDe && F.diasEntre(F.diaLocal(x.o.dt), H) >= minOff && F.diasEntre(F.diaLocal(x.o.dt), H) <= maxOff
      && reparosDoModelo(x.o.aparelho.modelo) >= 5 * ((retornosModelo[x.o.aparelho.modelo] || 0) + 1));
    [[-(DIAS_HIST - 30), TEC.raf, DIAS_HIST - 22, DIAS_HIST], [-68, TEC.bru, 75, 100], [-38, TEC.bru, 45, 59], [-9, TEC.bru, 20, 40], [-4, TEC.raf, 15, 50]].forEach(([off, tec, a, b]) => {
      const orig = doTec(tec, a, b); if (!orig) return;
      const oo = orig.o;
      retornosModelo[oo.aparelho.modelo] = (retornosModelo[oo.aparelho.modelo] || 0) + 1;
      const o = mkOS({ dt: ts(off, 11, 10), clienteIdx: D.clientes.findIndex(c => c.id === oo.clienteId), modelo: oo.aparelho.modelo, defeito: oo.defeitos[0], tecnico: oo.tecnicoId, cor: oo.aparelho.cor, imeiOS: oo.aparelho.imei, garantiaDe: oo.id, defeitoTxt: 'Retorno: o mesmo defeito voltou depois do reparo.' });
      ciclo(o, { aprovarH: 1, reparoH: 3, prontoH: 20, garantia: true });
      entregues.push({ o, entregaH: 26, garantia: true });
    });

    // ------------------------------------------------ OS em aberto hoje
    const oA = mkOS({ dt: ts(-1, 10, 5), clienteIdx: 4, modelo: 'iPhone 11', defeito: 'Não liga', tecnico: TEC.raf, previsao: H });
    oA.dt = minAtras(60 * 27); oA.historico[0].dt = oA.dt;
    const oB = mkOS({ dt: minAtras(50), clienteIdx: 17, modelo: 'Galaxy A15', defeito: 'Tela quebrada', tecnico: TEC.bru, prioridade: 'urgente', previsao: dia(1) });
    const oC = mkOS({ dt: ts(-1, 9, 40), clienteIdx: 8, modelo: 'iPhone 12', defeito: 'Tela quebrada', tecnico: TEC.raf, previsao: dia(1) });
    ciclo(oC, { aprovarH: 7, ate: 'orcamento' });
    const oD = mkOS({ dt: ts(-2, 14, 15), clienteIdx: 21, modelo: 'Moto G84', defeito: 'Não carrega', tecnico: TEC.bru, previsao: H });
    ciclo(oD, { aprovarH: 4, ate: 'orcamento' });
    const oE = mkOS({ dt: ts(-3, 11, 0), clienteIdx: 1, modelo: 'iPhone 13', defeito: 'Tela quebrada', tecnico: TEC.raf, previsao: dia(2), prioridade: 'normal' });
    ciclo(oE, { aprovarH: 26, ate: 'aguardando_peca', canal: 'link' });
    oE.pecasAguardando = [{ pecaId: P('Tela iPhone 13 (OLED)').id, desc: 'Tela iPhone 13 (OLED)', pedidoEm: dia(-2), previsao: dia(1) }];
    hist(oE, somaH(oE.dt, 26.1), 'aprovado', 'aguardando_peca', 'us_ana', 'Sem estoque: Tela iPhone 13 (OLED)');
    const oF = mkOS({ dt: ts(-1, 15, 20), clienteIdx: 11, modelo: 'iPhone XR', defeito: 'Bateria viciada', tecnico: TEC.raf, previsao: H });
    ciclo(oF, { aprovarH: 2, reparoH: 17, ate: 'em_reparo' });
    const ap12 = AP_(10);
    const oG = mkOS({ dt: ts(-2, 16, 0), modelo: 'iPhone 12', defeito: 'Bateria viciada', tecnico: TEC.bru, interna: true, aparelhoId: ap12.id, cor: ap12.cor, imeiOS: ap12.imei, defeitoTxt: 'Revisão de seminovo: trocar bateria (saúde 79%) e higienizar.', previsao: dia(1) });
    ciclo(oG, { aprovarH: 1, reparoH: 18, ate: 'em_reparo' });
    ap12.historico.push({ dt: oG.dt, txt: 'OS interna aberta: trocar bateria (saúde 79%) e higienizar' });
    const oH = mkOS({ dt: ts(-3, 10, 0), clienteIdx: 13, modelo: 'iPhone 11', defeito: 'Tela quebrada', tecnico: TEC.raf, previsao: dia(-1) });
    ciclo(oH, { aprovarH: 3, reparoH: 20, prontoH: 40 });
    const oI = mkOS({ dt: ts(-1, 9, 15), clienteIdx: 24, modelo: 'Galaxy A34', defeito: 'Não carrega', tecnico: TEC.bru, previsao: H });
    ciclo(oI, { aprovarH: 2, reparoH: 5, prontoH: 22 });
    const oJ = mkOS({ dt: ts(-22, 11, 30), clienteIdx: 29, modelo: 'Redmi Note 13', defeito: 'Tela quebrada', tecnico: TEC.bru, previsao: dia(-20) });
    ciclo(oJ, { aprovarH: 3, reparoH: 20, prontoH: 52 });

    // OS interna já concluída do iPhone 12 vendido (histórico completo na ficha)
    const apVend = AP_(14);
    const oK = mkOS({ dt: ts(-45, 9, 30), modelo: 'iPhone 12', defeito: 'Bateria viciada', tecnico: TEC.raf, interna: true, aparelhoId: apVend.id, cor: apVend.cor, imeiOS: apVend.imei, defeitoTxt: 'Revisão de seminovo: trocar bateria e película.' });
    ciclo(oK, { aprovarH: 1, reparoH: 3, prontoH: 8 });
    oK.entregueEm = somaH(oK.dt, 8.1); hist(oK, oK.entregueEm, 'pronto', 'entregue', TEC.raf, 'Revisão interna concluída: aparelho liberado para venda');
    apVend.custoRevisao = 85;
    apVend.historico.push({ dt: oK.dt, txt: 'OS interna aberta: trocar bateria e película' }, { dt: oK.entregueEm, txt: 'Revisão concluída (peças: R$ 85,00)' });

    // ------------------------------------------------ vendas e caixas
    let caixaDoDia = {};
    const caixa = (diaIso) => {
      if (caixaDoDia[diaIso]) return caixaDoDia[diaIso];
      const off = F.diasEntre(H, diaIso);
      const c = { id: id('cx'), abertoEm: ts(off, 8, 55), abertoPor: pick(['us_ana', 'us_ana', 'us_jef']), valorInicial: 200, sangrias: [], suprimentos: [], fechadoEm: null, fechadoPor: null, contado: null, esperado: null, diferenca: null };
      D.caixas.push(c); caixaDoDia[diaIso] = c; return c;
    };
    const pagamentoDe = (total, troca) => {
      const aPagar = r2(total - (troca || 0));
      if (aPagar <= 0) return [{ forma: 'dinheiro', valor: 0, parcelas: 1, taxaPct: 0, taxaValor: 0 }];
      const x = rnd();
      const linha = (forma, valor, parcelas = 1) => { const t = taxa(forma, parcelas); return { forma, valor: r2(valor), parcelas, taxaPct: t, taxaValor: r2(valor * t / 100) }; };
      if (aPagar > 600 && x < .3) { const pix = Math.round(aPagar * (.3 + rnd() * .3) / 10) * 10; return [linha('pix', pix), linha('credito', aPagar - pix, ri(2, 6))]; }
      if (aPagar > 900 && x < .65) return [linha('credito', aPagar, ri(3, 10))];
      if (x < .4) return [linha('pix', aPagar)];
      if (x < .62) return [linha('dinheiro', aPagar)];
      if (x < .82) return [linha('debito', aPagar)];
      return [linha('credito', aPagar, 1)];
    };
    const novaVenda = (dt, itens, { clienteIdx, clienteId, vendedor, troca, desconto = 0 }) => {
      const subtotal = r2(itens.reduce((s, l) => s + l.preco * l.qtd, 0));
      const total = r2(subtotal - desconto);
      const vend = D.usuarios.find(u => u.id === vendedor);
      const comissao = [], parte = l => subtotal ? r2(total * (l.preco * l.qtd) / subtotal) : 0;
      const baseVenda = r2(itens.filter(l => l.tipo !== 'os').reduce((s, l) => s + parte(l), 0));
      if (vend.comissaoVendaPct && baseVenda > 0) comissao.push({ usuarioId: vend.id, base: baseVenda, pct: vend.comissaoVendaPct, valor: r2(baseVenda * vend.comissaoVendaPct / 100), tipo: 'venda' });
      itens.filter(l => l.tipo === 'os').forEach(l => {
        const o = D.os.find(x => x.id === l.ref); const t = D.usuarios.find(u => u.id === o.tecnicoId);
        const mo = o.semReparo ? 0 : o.orcamento.itens.filter(i => i.tipo === 'mao_obra').reduce((s, i) => s + i.valor, 0);
        if (mo > 0 && t.comissaoServicoPct) comissao.push({ usuarioId: t.id, base: mo, pct: t.comissaoServicoPct, valor: r2(mo * t.comissaoServicoPct / 100), tipo: 'servico', osId: o.id });
        const a = D.usuarios.find(u => u.id === o.atendenteId), b = parte(l);
        if (a && a.comissaoOSPct && !o.garantiaDe && !o.semReparo && b > 0) comissao.push({ usuarioId: a.id, base: b, pct: a.comissaoOSPct, valor: r2(b * a.comissaoOSPct / 100), tipo: 'os', osId: o.id });
      });
      const cx = caixa(F.diaLocal(dt));
      const v = { id: id('vd'), num: 0, dt, clienteId: clienteId || (clienteIdx != null ? CL(clienteIdx) : null), clienteDoc: '', itens, subtotal, desconto, trocaAbatimento: troca || null, total,
        pagamentos: pagamentoDe(total, troca ? troca.valor : 0), troco: 0, vendedorId: vendedor, comissao, caixaId: cx.id, status: 'ok', canceladaPor: null, motivoCancelamento: '', autorizadoPor: null, fiscal: { notas: [] } };
      const c = v.clienteId && D.clientes.find(x => x.id === v.clienteId); if (c) v.clienteDoc = c.cpfCnpj;
      if (v.pagamentos[0].forma === 'dinheiro' && rnd() < .4 && v.pagamentos.length === 1) { const rec = Math.ceil(v.pagamentos[0].valor / 50) * 50; v.troco = r2(rec - v.pagamentos[0].valor); }
      itens.forEach(l => {
        if (l.tipo === 'acessorio') mov(dt, 'saida_venda', 'acessorio', l.ref, -l.qtd, l.custo / l.qtd, 'Venda', vendedor);
      });
      D.vendas.push(v); return v;
    };
    const lAcess = (a, qtd = 1) => ({ tipo: 'acessorio', ref: a.id, desc: a.nome, qtd, preco: a.preco, custo: r2(a.custo * qtd), desconto: 0, area: 'acessorios' });
    // entregas de OS → venda (com película às vezes)
    entregues.forEach(({ o, entregaH }) => {
      const tEnt = somaH(o.dt, entregaH);
      const pd = F.diaLocal(tEnt);
      const dtEnt = F.parseData(pd).getDay() === 0 ? somaH(tEnt, 24) : tEnt;
      o.entregueEm = dtEnt;
      const valor = o.semReparo ? o.taxaDiagnostico : o.garantiaDe ? 0 : o.orcamento.total;
      if (!o.semReparo) o.garantiaAte = F.addDias(F.diaLocal(dtEnt), 90);
      if (valor > 0 || o.garantiaDe) {
        const itens = [{ tipo: 'os', ref: o.id, desc: `OS #? · ${o.aparelho.marca} ${o.aparelho.modelo}`, qtd: 1, preco: valor, custo: o.semReparo ? 0 : o.orcamento.itens.filter(i => i.tipo === 'peca').reduce((s, i) => s + i.custo, 0), desconto: 0, area: 'assistencia' }];
        if (!o.semReparo && !o.garantiaDe && o.defeitos[0] === 'Tela quebrada' && rnd() < .55) { const pl = peliculaPara(o.aparelho.modelo); itens.push(lAcess(pl)); if (rnd() < .5) itens.push({ tipo: 'servico', ref: null, desc: 'Aplicação de película', qtd: 1, preco: 0, custo: 0, desconto: 0, area: 'assistencia' }); }
        else if (!o.semReparo && !o.garantiaDe && rnd() < .2) itens.push(lAcess(pick(D.acessorios.filter(a => ['Capinhas', 'Carregadores', 'Cabos'].includes(a.categoria)))));
        const v = novaVenda(dtEnt, itens, { clienteId: o.clienteId, vendedor: rnd() < .75 ? 'us_ana' : 'us_jef' });
        o.vendaId = v.id;
      }
      hist(o, dtEnt, 'pronto', 'entregue', 'us_ana', o.semReparo ? 'Devolvido sem reparo' : 'Entregue e recebido');
    });
    // vendas de aparelhos (algumas com troca)
    const vendaAparelho = (apIdx, clienteIdx, trocaAv, extraAcess) => {
      const a = AP_(apIdx), off = -a._vendidoHa;
      const dt = ts(off, ri(10, 17), ri(0, 59));
      const itens = [{ tipo: 'aparelho', ref: a.id, desc: `${a.marca} ${a.modelo} ${a.armazenamento} · ${a.cor}`, qtd: 1, preco: a.preco, custo: a.custo + a.custoRevisao, desconto: 0, area: 'aparelhos' }];
      (extraAcess || []).forEach(x => itens.push(lAcess(x)));
      const troca = trocaAv ? { avaliacaoId: trocaAv.id, valor: trocaAv.valorFinal } : null;
      const v = novaVenda(dt, itens, { clienteIdx, vendedor: rnd() < .6 ? 'us_ana' : 'us_jef', troca, desconto: rnd() < .3 ? 50 : 0 });
      Object.assign(a, { status: 'vendido', vendaId: v.id, garantiaAte: F.addDias(F.diaLocal(dt), 90) });
      a.historico.push({ dt, txt: `Vendido para ${D.clientes[clienteIdx].nome} por ${F.moeda(a.preco - (v.desconto || 0))}` });
      mov(dt, 'saida_venda', 'aparelho', a.id, -1, a.custo, 'Venda', v.vendedorId);
      if (trocaAv) trocaAv.vendaId = v.id;
      return v;
    };
    vendaAparelho(12, 2, avTroca3, [A('Película 3D iPhone 11 / XR'), A('Capinha anti-impacto iPhone 11')]);
    vendaAparelho(13, 5, null, [A('Película 3D Galaxy linha A')]);
    vendaAparelho(14, 18, null, [A('Capinha anti-impacto iPhone 12 / 13')]);
    vendaAparelho(15, 22, null, [A('Película 3D iPhone 11 / XR')]);
    vendaAparelho(16, 26, null, [A('Capinha silicone Galaxy A54')]);
    vendaAparelho(17, 10, null, []);
    // aparelhos vendidos nessas trocas (já fora do estoque; entram como itens de venda históricos)
    const apTroca1 = { id: 'ap19', marca: 'Apple', modelo: 'iPhone 13', armazenamento: '128 GB', cor: 'Azul', imei: imei(), imei2: '', serie: '', bateriaSaude: 93, condicao: 'Excelente', ncm: '85171300', origem: 'fornecedor', origemRef: null, fornecedorId: 'fn1', clienteOrigemId: null, custo: 2350, custoRevisao: 0, preco: 3099, precoMinimo: 2790, status: 'vendido', checklist: {}, fotos: [], entrada: dia(-30), aVendaEm: dia(-30), vendaId: null, garantiaAte: null, obs: '', historico: [{ dt: ts(-30, 10), txt: 'Entrada do fornecedor Distribuidora Rio Peças por R$ 2.350,00' }] };
    const apTroca2 = { id: 'ap20', marca: 'Samsung', modelo: 'Galaxy S22', armazenamento: '256 GB', cor: 'Preto', imei: imei(), imei2: imei(), serie: '', bateriaSaude: 90, condicao: 'Muito bom', ncm: '85171300', origem: 'fornecedor', origemRef: null, fornecedorId: 'fn1', clienteOrigemId: null, custo: 1700, custoRevisao: 0, preco: 2399, precoMinimo: 2150, status: 'vendido', checklist: {}, fotos: [], entrada: dia(-16), aVendaEm: dia(-16), vendaId: null, garantiaAte: null, obs: '', historico: [{ dt: ts(-16, 10), txt: 'Entrada do fornecedor Distribuidora Rio Peças por R$ 1.700,00' }] };
    D.aparelhos.push(apTroca1, apTroca2);
    [[avTroca1, apTroca1, 9, A('Película 3D iPhone 12 / 13')], [avTroca2, apTroca2, 3, A('Película 3D Galaxy linha A')]].forEach(([av, ap, ci, pel]) => {
      const dt = somaH(av.dt, .4);
      const itens = [{ tipo: 'aparelho', ref: ap.id, desc: `${ap.marca} ${ap.modelo} ${ap.armazenamento} · ${ap.cor}`, qtd: 1, preco: ap.preco, custo: ap.custo, desconto: 0, area: 'aparelhos' }, lAcess(pel)];
      const v = novaVenda(dt, itens, { clienteIdx: ci, vendedor: 'us_ana', troca: { avaliacaoId: av.id, valor: av.valorFinal } });
      av.vendaId = v.id;
      Object.assign(ap, { vendaId: v.id, garantiaAte: F.addDias(F.diaLocal(dt), 90) });
      ap.historico.push({ dt, txt: `Vendido para ${D.clientes[ci].nome} por ${F.moeda(ap.preco)} (com ${F.moeda(av.valorFinal)} de crédito de troca)` });
      mov(dt, 'saida_venda', 'aparelho', ap.id, -1, ap.custo, 'Venda', 'us_ana');
      D.aparelhos.find(x => x.id === av.aparelhoId).historico.push({ dt, txt: 'Crédito de troca usado na venda' });
    });
    D.aparelhos.forEach(a => { delete a._vendidoHa; });
    // histórico de vendas de seminovos nos meses anteriores (volume parecido com o mês atual)
    const HIST_AP = [['iPhone 11', 'Apple', '64 GB', 1050, 1649], ['iPhone 12', 'Apple', '128 GB', 1650, 2399], ['Galaxy A15', 'Samsung', '128 GB', 560, 899], ['iPhone XR', 'Apple', '64 GB', 680, 1149],
      ['Galaxy A54', 'Samsung', '128 GB', 1050, 1549], ['Moto G84', 'Motorola', '256 GB', 790, 1199], ['iPhone 13', 'Apple', '128 GB', 2350, 3099], ['Redmi Note 13', 'Xiaomi', '128 GB', 620, 999], ['iPhone 12 Pro', 'Apple', '128 GB', 1950, 2749]];
    let nHist = 21;
    for (let off = DIAS_HIST - 2; off >= 31; off -= ri(4, 6)) {
      if (F.parseData(dia(-off)).getDay() === 0) continue;
      const [modelo, marca, armazenamento, custo, preco] = pick(HIST_AP);
      const ent = off + ri(8, 30), dt = ts(-off, ri(10, 17), ri(0, 59));
      const ap = { id: 'ap' + (nHist++), marca, modelo, armazenamento, cor: pick(['Preto', 'Branco', 'Azul', 'Verde', 'Prata']), imei: imei(), imei2: marca === 'Apple' ? '' : imei(), serie: '', bateriaSaude: ri(82, 100), condicao: pick(['Bom', 'Muito bom', 'Excelente']), ncm: '85171300',
        origem: 'fornecedor', origemRef: null, fornecedorId: pick(['fn1', 'fn2']), clienteOrigemId: null, custo, custoRevisao: 0, preco, precoMinimo: Math.round(preco * .9 / 10) * 10, status: 'vendido', checklist: {}, fotos: [], entrada: dia(-ent), aVendaEm: dia(-ent), vendaId: null, garantiaAte: null, obs: '',
        historico: [{ dt: ts(-ent, 10, 15), txt: `Entrada do fornecedor por ${F.moeda(custo)}` }] };
      mov(ts(-ent, 10, 15), 'entrada', 'aparelho', ap.id, 1, custo, 'Entrada de aparelho');
      D.aparelhos.push(ap);
      const ci = ri(0, 29), desc = rnd() < .3 ? 50 : 0;
      const itens = [{ tipo: 'aparelho', ref: ap.id, desc: `${marca} ${modelo} ${armazenamento} · ${ap.cor}`, qtd: 1, preco, custo, desconto: 0, area: 'aparelhos' }];
      if (rnd() < .6) itens.push(lAcess(peliculaPara(modelo)));
      const v = novaVenda(dt, itens, { clienteIdx: ci, vendedor: nHist % 3 === 0 ? 'us_jef' : 'us_ana', desconto: desc });
      Object.assign(ap, { vendaId: v.id, garantiaAte: F.addDias(F.diaLocal(dt), 90) });
      ap.historico.push({ dt, txt: `Vendido para ${D.clientes[ci].nome} por ${F.moeda(preco - desc)}` });
      mov(dt, 'saida_venda', 'aparelho', ap.id, -1, custo, 'Venda', v.vendedorId);
    }

    // OS de pós-venda no iPhone 12 vendido (mesmo IMEI): mostra o histórico completo na ficha
    const oPos = mkOS({ dt: ts(-6, 14, 40), clienteIdx: 18, modelo: 'iPhone 12', defeito: 'Software', tecnico: TEC.raf, cor: apVend.cor, imeiOS: apVend.imei, defeitoTxt: 'Atualizou o iOS e ficou lento. Backup e reinstalação.' });
    ciclo(oPos, { aprovarH: 2, reparoH: 4, prontoH: 24 });
    const vPos = novaVenda(somaH(oPos.dt, 28), [{ tipo: 'os', ref: oPos.id, desc: 'OS', qtd: 1, preco: oPos.orcamento.total, custo: 0, desconto: 0, area: 'assistencia' }], { clienteId: oPos.clienteId, vendedor: 'us_ana' });
    oPos.vendaId = vPos.id; oPos.entregueEm = vPos.dt; oPos.garantiaAte = F.addDias(F.diaLocal(vPos.dt), 90);
    hist(oPos, vPos.dt, 'pronto', 'entregue', 'us_ana', 'Entregue e recebido');
    apVend.historico.push({ dt: oPos.dt, txt: 'Cliente voltou para serviço (fora da garantia de serviço): reinstalação do sistema' });

    // balcão: acessórios, películas e peças avulsas, todos os dias do histórico (o mês atual vende um pouco mais)
    const mesAtual = H.slice(0, 7);
    const populares = ['Película 3D iPhone 11 / XR', 'Película 3D iPhone 12 / 13', 'Película 3D Galaxy linha A', 'Capinha anti-impacto iPhone 11', 'Capinha anti-impacto iPhone 12 / 13', 'Carregador 20W USB-C (fonte)',
      'Cabo USB-C para Lightning 1 m', 'Cabo USB-C para USB-C 1 m', 'Fone Bluetooth TWS', 'Fone com fio P2', 'Suporte veicular magnético', 'Cartão de memória 64 GB', 'Carregador veicular 2 USB', 'Película de privacidade iPhone', 'Capinha silicone Galaxy A54'];
    for (let off = -DIAS_HIST; off <= 0; off++) {
      const d = dia(off);
      if (F.parseData(d).getDay() === 0) continue;
      const fator = fatorMes(d);
      let qtdVendas = Math.round(ri(2, 5) * fator);
      if (off === 0) qtdVendas = Math.max(1, Math.min(qtdVendas, Math.floor((agora.getHours() - 9) / 2)));
      for (let k = 0; k < qtdVendas; k++) {
        const hh = 9 + Math.floor(rnd() * 9), mm = ri(0, 59);
        const dt = ts(off, hh, mm);
        if (off === 0 && new Date(dt) > agora) continue;
        const itens = [];
        const nIt = rnd() < .7 ? 1 : 2;
        for (let j = 0; j < nIt; j++) {
          const a = A(pick(populares));
          if (!itens.some(x => x.ref === a.id)) itens.push(lAcess(a, rnd() < .1 ? 2 : 1));
        }
        if (itens.some(x => x.desc.startsWith('Película')) && rnd() < .5) itens.push({ tipo: 'servico', ref: null, desc: 'Aplicação de película', qtd: 1, preco: 10, custo: 0, desconto: 0, area: 'assistencia' });
        if (rnd() < .06) { const p = pick(D.pecas.filter(p => p.categoria === 'Bateria')); itens.push({ tipo: 'peca', ref: p.id, desc: p.nome, qtd: 1, preco: p.precoSugerido, custo: p.custo, desconto: 0, area: 'assistencia' }); mov(dt, 'saida_venda', 'peca', p.id, -1, p.custo, 'Venda', 'us_ana'); }
        novaVenda(dt, itens, { clienteIdx: rnd() < .35 ? ri(0, 29) : null, vendedor: rnd() < .75 ? 'us_ana' : 'us_jef' });
      }
    }

    // numeração por ordem de data
    D.os.sort((a, b) => a.dt.localeCompare(b.dt)).forEach((o, i) => { o.num = 1001 + i; });
    D.vendas.sort((a, b) => a.dt.localeCompare(b.dt)).forEach((v, i) => { v.num = i + 1; v.itens.forEach(l => { if (l.tipo === 'os') { const o = D.os.find(x => x.id === l.ref); l.desc = `OS #${o.num} · ${o.aparelho.marca} ${o.aparelho.modelo}${o.semReparo ? ' (taxa de diagnóstico)' : o.garantiaDe ? ' (garantia)' : ''}`; } }); });
    D.avaliacoes.sort((a, b) => a.dt.localeCompare(b.dt)).forEach((a, i) => { a.num = i + 1; });
    // termo de risco: um caso em que o risco aconteceu (mês passado) e um termo de hoje ainda sem assinatura
    const comTermo = D.os.filter(o => o.termoRisco);
    const ocorreu = comTermo.find(o => o.status === 'entregue' && o.termoRisco.riscos[0].startsWith('Tela') && F.diasEntre(F.diaLocal(o.dt), H) > 20);
    if (ocorreu) ocorreu.termoRisco.ocorrido = { em: somaH(ocorreu.dt, 20), obs: 'A tela soltou ao abrir e trincou no canto. Cliente avisado; tela trocada com 50% de desconto na peça.', usuarioId: ocorreu.tecnicoId };
    const pendente = comTermo.filter(o => o.status === 'analise').sort((a, b) => b.dt.localeCompare(a.dt))[0];
    if (pendente) Object.assign(pendente.termoRisco, { forma: 'papel', assinatura: null, assinadoEm: null, assinadoPor: null });
    D.movEstoque.forEach(m => { if (m.ref === 'OS') { const o = D.os.find(x => x.orcamento && x.historico.some(h => h.dt === m.dt && h.para === 'pronto') && x.orcamento.itens.some(i => i.pecaId === m.itemId)); if (o) m.ref = 'OS #' + o.num; } if (m.ref === 'Venda') { const v = D.vendas.find(x => x.dt === m.dt); if (v) m.ref = 'Venda #' + v.num; } });
    D.seq = { os: 1001 + D.os.length, venda: D.vendas.length + 1, avaliacao: D.avaliacoes.length + 1 };
    // aparelhos: referência da avaliação no histórico
    D.avaliacoes.forEach(av => { const a = av.aparelhoId && D.aparelhos.find(x => x.id === av.aparelhoId); if (a) a.historico.forEach(h => { if (/^(Comprado|Recebido)/.test(h.txt) && !h.txt.includes('aval.')) h.txt += ` (avaliação #${av.num})`; }); });
    D.os.filter(o => o.interna).forEach(o => { const a = D.aparelhos.find(x => x.id === o.internaAparelhoId); if (a) a.historico.forEach(h => { if (h.txt.startsWith('OS interna aberta')) h.txt = h.txt.replace('OS interna aberta', `OS interna #${o.num} aberta`); if (h.txt.startsWith('Revisão concluída (')) h.txt = h.txt.replace('Revisão concluída', `Revisão concluída na OS #${o.num}`); }); });
    D.aparelhos.forEach(a => a.historico.sort((x, y) => x.dt.localeCompare(y.dt)));

    // evento de aprovação pelo link (aparece no feed do painel)
    D.eventos.push({ id: id('ev'), dt: oE.aprovacao.em, tipo: 'aprovacao', txt: `Cliente aprovou o orçamento da OS #${oE.num} (${oE.aparelho.marca} ${oE.aparelho.modelo}).`, osId: oE.id, lido: true });

    // ------------------------------------------------ fechamento dos caixas
    const ontemComCaixa = Object.keys(caixaDoDia).filter(d => d < H).sort().pop();
    Object.entries(caixaDoDia).forEach(([d, c]) => {
      const off = F.diasEntre(H, d);
      if (rnd() < .3 && d !== H) c.sangrias.push({ dt: ts(off, 14, 10), valor: 100 * ri(1, 3), motivo: pick(['Depósito no banco', 'Pagamento de motoboy', 'Retirada para troco do cofre']), usuarioId: 'us_jef', tipo: 'sangria' });
      if (d === H) return; // caixa de hoje continua aberto
      const vs = D.vendas.filter(v => v.caixaId === c.id);
      const pf = { dinheiro: 0, pix: 0, debito: 0, credito: 0 };
      vs.forEach(v => v.pagamentos.forEach(p => { pf[p.forma] = r2(pf[p.forma] + p.valor); }));
      const esp = r2(c.valorInicial + pf.dinheiro - c.sangrias.reduce((s, x) => s + x.valor, 0) + c.suprimentos.reduce((s, x) => s + x.valor, 0));
      const dif = d === ontemComCaixa ? -20 : (rnd() < .12 ? pick([-5, 2, -10, 5]) : 0);
      Object.assign(c, { fechadoEm: ts(off, 18, 10), fechadoPor: c.abertoPor, contado: { dinheiro: r2(esp + dif) }, esperado: Object.assign({}, pf, { dinheiroGaveta: esp }), diferenca: dif, obs: d === ontemComCaixa ? 'Faltaram R$ 20,00. Conferir os trocos da tarde.' : '' });
    });
    if (!caixaDoDia[H]) caixa(H);
    // ------------------------------------------------ entradas de mercadoria (histórico) e RMA
    const iniMes = H.slice(0, 8) + '01';
    const diaNoMes = off => { const d = dia(off); return d < iniMes ? iniMes : d; };
    D.pecas.forEach(p => {
      const saidas = D.movEstoque.filter(m => m.itemTipo === 'peca' && m.itemId === p.id && m.qtd < 0).reduce((s, m) => s - m.qtd, 0);
      const ant = Math.ceil((saidas + p.qtd) * .55), rec = saidas + p.qtd - ant;
      if (ant > 0) mov(ts(-58, 10), 'entrada', 'peca', p.id, ant, p.custo, 'Entrada · ' + D.fornecedores.find(f => f.id === p.fornecedorId).nome);
      if (rec > 0) mov(ts(-F.diasEntre(diaNoMes(-6), H), 11), 'entrada', 'peca', p.id, rec, p.custo, 'Entrada · ' + D.fornecedores.find(f => f.id === p.fornecedorId).nome);
    });
    D.acessorios.forEach(a => {
      const saidas = D.movEstoque.filter(m => m.itemTipo === 'acessorio' && m.itemId === a.id).reduce((s, m) => s - m.qtd, 0);
      const tot = saidas + a.qtd;
      mov(ts(-58, 10, 30), 'entrada', 'acessorio', a.id, Math.ceil(tot * .5), a.custo, 'Entrada · Cell Import');
      mov(ts(-F.diasEntre(diaNoMes(-8), H), 11, 30), 'entrada', 'acessorio', a.id, tot - Math.ceil(tot * .5), a.custo, 'Entrada · Cell Import');
    });
    // Mega Parts: 8 telas paralelas no mês e 2 devolvidas por defeito (25%)
    const megaTelas = D.pecas.filter(p => p.fornecedorId === 'fn3' && p.categoria === 'Tela');
    const entMega = D.movEstoque.filter(m => m.tipo === 'entrada' && m.itemTipo === 'peca' && megaTelas.some(p => p.id === m.itemId) && m.dt.slice(0, 7) === mesAtual);
    const qMega = entMega.reduce((s, m) => s + m.qtd, 0);
    if (qMega < 8) mov(ts(-F.diasEntre(diaNoMes(-4), H), 15), 'entrada', 'peca', P('Tela Galaxy A15').id, 8 - qMega, 95, 'Entrada · Mega Parts');
    const qMega2 = D.movEstoque.filter(m => m.tipo === 'entrada' && m.itemTipo === 'peca' && megaTelas.some(p => p.id === m.itemId) && m.dt.slice(0, 7) === mesAtual).reduce((s, m) => s + m.qtd, 0);
    const nRma = Math.max(2, Math.round(qMega2 * .25));
    const rmaDia = Math.max(-F.diasEntre(iniMes, H), -5);
    D.rma.push({ id: id('rm'), num: 1, pecaId: P('Tela Galaxy S21 FE').id, fornecedorId: 'fn1', qtd: 1, motivo: 'Touch fantasma depois de instalada.', osId: null, status: 'trocado', dt: ts(-40, 15), resolvidoEm: ts(-33, 11), valor: 330, doEstoque: true, historico: [{ dt: ts(-40, 15), para: 'aberto' }, { dt: ts(-38, 10), para: 'enviado' }, { dt: ts(-33, 11), para: 'trocado' }] });
    D.rma.push({ id: id('rm'), num: 2, pecaId: P('Tela Moto G84').id, fornecedorId: 'fn3', qtd: Math.ceil(nRma / 2), motivo: 'Manchas na tela e falha no touch (lote com defeito).', osId: null, status: 'enviado', dt: ts(rmaDia, 10), resolvidoEm: null, valor: 150 * Math.ceil(nRma / 2), doEstoque: true, historico: [{ dt: ts(rmaDia, 10), para: 'aberto' }, { dt: ts(Math.min(0, rmaDia + 1), 9), para: 'enviado' }] });
    D.rma.push({ id: id('rm'), num: 3, pecaId: P('Tela Galaxy A15').id, fornecedorId: 'fn3', qtd: Math.floor(nRma / 2), motivo: 'Tela não acende após instalação.', osId: null, status: 'aberto', dt: ts(Math.min(0, rmaDia + 2), 16), resolvidoEm: null, valor: 95 * Math.floor(nRma / 2), doEstoque: true, historico: [{ dt: ts(Math.min(0, rmaDia + 2), 16), para: 'aberto' }] });
    D.rma.forEach(r => mov(r.dt, 'devolucao_rma', 'peca', r.pecaId, -r.qtd, D.pecas.find(p => p.id === r.pecaId).custo, 'RMA #' + r.num));

    // ------------------------------------------------ contas a pagar
    const conta = (desc, categoria, valor, venc, pago, recorrente, fornecedorId) => D.contasPagar.push({ id: id('cp'), desc, categoria, fornecedorId: fornecedorId || null, valor, vencimento: venc, pagoEm: pago, formaPagamento: pago ? pick(['pix', 'pix', 'boleto']) : null, recorrente: recorrente ? 'mensal' : 'nao', obs: '' });
    const mesAnt = F.addMeses(iniMes, -1), mesAnt2 = F.addMeses(iniMes, -2), mesProx = F.addMeses(iniMes, 1);
    const venc = (mes, d) => mes.slice(0, 8) + F.pad(d);
    const pagoSe = d => d < H ? d : null;
    [mesAnt2, mesAnt].forEach(m => {
      conta('Aluguel da loja', 'Aluguel', 2800, venc(m, 10), venc(m, 9), false);
      conta('Energia elétrica', 'Energia', 450 + ri(0, 80), venc(m, 15), venc(m, 14), false);
      conta('Internet fibra 500 MB', 'Internet', 149.9, venc(m, 20), venc(m, 19), false);
      conta('Salário Ana', 'Salários', 1900, venc(m, 5), venc(m, 5), false);
      conta('Salário Rafael', 'Salários', 1600, venc(m, 5), venc(m, 5), false);
      conta('Salário Bruno', 'Salários', 1600, venc(m, 5), venc(m, 5), false);
      conta('DAS (Simples Nacional)', 'Impostos', 920 + ri(0, 140), venc(m, 20), venc(m, 18), false);
      conta('Compra de peças · Distribuidora Rio Peças', 'Fornecedor', 1400 + ri(0, 600), venc(m, 12), venc(m, 12), false, 'fn1');
      conta('Compra de acessórios · Cell Import', 'Fornecedor', 800 + ri(0, 300), venc(m, 25), venc(m, 24), false, 'fn2');
    });
    // mês atual: contas fixas (recorrentes); algumas já pagas
    conta('Aluguel da loja', 'Aluguel', 2800, venc(iniMes, 10), pagoSe(venc(iniMes, 9)), true);
    conta('Salário Ana', 'Salários', 1900, venc(iniMes, 5), pagoSe(venc(iniMes, 5)), true);
    conta('Salário Rafael', 'Salários', 1600, venc(iniMes, 5), pagoSe(venc(iniMes, 5)), true);
    conta('Salário Bruno', 'Salários', 1600, venc(iniMes, 5), pagoSe(venc(iniMes, 5)), true);
    conta('DAS (Simples Nacional)', 'Impostos', 1080, venc(iniMes, 20) > H ? venc(iniMes, 20) : venc(mesProx, 20), null, true);
    conta('Energia elétrica', 'Energia', 486.3, dia(-2), null, true);                 // vencida
    conta('Internet fibra 500 MB', 'Internet', 149.9, dia(2), null, true);             // vence em 2 dias
    conta('Compra de peças · Distribuidora Rio Peças', 'Fornecedor', 1700.1, dia(1), null, false, 'fn1'); // vence amanhã
    conta('Compra de acessórios · Cell Import', 'Fornecedor', 980, dia(9), null, false, 'fn2');
    conta('Compra de conectores · Mega Parts', 'Fornecedor', 640, diaNoMes(-4), diaNoMes(-4), false, 'fn3');
    conta('Contador', 'Outros', 450, venc(mesProx, 8), null, true);
    // comissões do mês anterior já pagas
    const dePrev = mesAnt, atePrev = F.addDias(iniMes, -1);
    const totCom = {};
    D.vendas.filter(v => F.diaLocal(v.dt) >= dePrev && F.diaLocal(v.dt) <= atePrev).forEach(v => v.comissao.forEach(c => { totCom[c.usuarioId] = r2((totCom[c.usuarioId] || 0) + c.valor); }));
    if (H >= venc(iniMes, 5)) Object.entries(totCom).forEach(([u, v]) => D.comissoesPagas.push({ id: id('cm'), usuarioId: u, periodo: mesAnt.slice(0, 7), valor: v, pagoEm: venc(iniMes, 5) }));

    // ------------------------------------------------ notas fiscais (simulação) das vendas mais recentes
    const recentes = D.vendas.filter(v => F.diasEntre(F.diaLocal(v.dt), H) <= 6 && v.total > 0).slice(-14);
    recentes.forEach((v, i) => {
      if (i % 2) return;
      const temProd = v.itens.some(l => ['aparelho', 'acessorio', 'peca'].includes(l.tipo)), temServ = v.itens.some(l => ['os', 'servico'].includes(l.tipo) && l.preco > 0);
      [['NFC-e', temProd], ['NFS-e', temServ]].forEach(([tipo, ok]) => {
        if (!ok) return;
        const f = D.cfg.fiscal, numero = tipo === 'NFC-e' ? f.proxNumNFCe++ : f.proxNumNFSe++;
        const valor = r2(v.itens.filter(l => tipo === 'NFC-e' ? ['aparelho', 'acessorio', 'peca'].includes(l.tipo) : ['os', 'servico'].includes(l.tipo)).reduce((s, l) => s + l.preco * l.qtd - l.desconto, 0));
        const nt = { id: id('nf'), tipo, numero, serie: tipo === 'NFC-e' ? f.serieNFCe : 1, vendaId: v.id, clienteDoc: v.clienteDoc, valor, status: 'emitida', emitidaEm: somaH(v.dt, .05), chave: '33' + F.diaLocal(v.dt).slice(2, 4) + F.diaLocal(v.dt).slice(5, 7) + D.cfg.loja.cnpj + (tipo === 'NFC-e' ? '65' : '99') + String(f.serieNFCe).padStart(3, '0') + String(numero).padStart(9, '0') + '1' + String(ri(10000000, 99999999)) + ri(0, 9), xmlSimulado: '' };
        D.notas.push(nt); v.fiscal.notas.push(nt.id);
      });
    });
    return D;
  }
  return { gerar };
})();

# Especificação — Sistema Datacel (loja de celulares + assistência técnica)

**Projeto:** Datalyse · protótipo de demonstração
**Autora:** Thainá Ferreira
**Cliente da demo:** Datacel (loja de seminovos, acessórios e assistência técnica)

---

## 0. Instruções para o Claude Code

1. **Use o projeto Thainail como base.** Copie a estrutura, o CSS, os componentes, o painel, o tema claro/escuro, o layout responsivo (menu lateral no computador e barra inferior no celular) e os logos da Datalyse. Não comece do zero e não troque de stack.
   Estrutura de referência do Thainail:
   ```
   index.html
   assets/style.css · assets/thainail.css · assets/dl-icon.png · assets/dl-d.png · assets/dl-word.png · assets/dl-word-dark.png · assets/logo-*.png
   js/format.js · js/db.js · js/ui.js · js/app.js
   js/pages/painel.js · agenda.js · clientes.js · servicos.js · financeiro.js · config.js
   ```
   Crie `assets/datacel.css` no lugar de `thainail.css` e novas páginas em `js/pages/`, seguindo os mesmos padrões de código, nomes e componentes (cards, modais, toasts, chips, tabelas, KPIs).
2. **Os dados ficam salvos no aparelho** (localStorage), como no Thainail, sempre com `try/catch`. A demo já deve abrir **preenchida com dados de exemplo** (seção 14) e ter, em Ajustes, os botões "Restaurar dados de exemplo" e "Começar do zero".
3. **Identidade visual:**
   - As cores do sistema são as da **Datacel**: azul `#2563EB` como principal, ciano `#06B6D4` como destaque e menu lateral escuro `#0F172A`. Crie o logo da Datacel em texto, com um ícone simples de celular.
   - **Só o painel leva a identidade da Datalyse:** faixa com gradiente `#4F3EF7 → #D92484` e o logo real da Datalyse (`dl-icon.png`). Nunca troque o logo por ícone genérico.
   - Fontes **Sora** (títulos e números) e **Inter** (textos).
   - No rodapé do menu: "Sistema desenvolvido por" + `dl-word.png`.
   - Não use fundo quadriculado nem grades decorativas.
4. Todo o sistema é em **português do Brasil**, com moeda em R$ e datas em dd/mm/aaaa.
5. Ao terminar, teste no computador (1366px) e no celular (390px): todos os fluxos da seção 15 devem funcionar sem erro no console.

---

## 1. Visão geral

A Datacel vende **aparelhos seminovos**, **acessórios** e faz **assistência técnica**. Também **compra seminovos** de clientes e **aceita aparelhos na troca**. Hoje as vendas são anotadas no caderno e o estoque é controlado pelas notas de compra.

Equipe da demo:

| Nome | Perfil | Observação |
|---|---|---|
| Jefferson | Dono (ADM) | Também atende e faz reparos |
| Ana | Atendente / vendedora | Balcão, vendas, abertura de OS |
| Rafael | Técnico | Bancada |
| Bruno | Técnico | Bancada |

A loja tem **computador no balcão** (atalhos de teclado) e os técnicos usam o sistema no computador ou no celular.

---

## 2. Login e perfis

### 2.1 Tela de entrada
- Mostra os cards dos usuários (avatar com iniciais, nome e perfil) e pede um **PIN de 4 dígitos**.
- PIN da demo: **`0000` para todos os usuários**. Mostre numa dica discreta: "Demonstração: PIN 0000".
- O botão "Trocar usuário" fica no topo, ao lado do avatar.

### 2.2 Permissões

| Recurso | Dono (ADM) | Atendente | Técnico |
|---|---|---|---|
| Painel completo (faturamento, lucro, custos, comissões) | ✅ | ❌ (painel operacional) | ❌ (painel da bancada) |
| Ver custo de peça/aparelho e margem | ✅ | ❌ | ❌ |
| Vender (PDV) | ✅ | ✅ | ❌ |
| Abrir OS | ✅ | ✅ | ✅ |
| Fazer orçamento e diagnóstico | ✅ | ✅ (só valor) | ✅ |
| Mover OS na bancada | ✅ | ✅ | ✅ (só as dele) |
| Entregar OS e receber | ✅ | ✅ | ❌ |
| Avaliar, comprar e aceitar seminovo na troca | ✅ | ✅ | ❌ (pode fazer o checklist técnico) |
| Estoque: consultar | ✅ | ✅ (sem custo) | ✅ peças (sem custo) |
| Estoque: entrada, ajuste, preço | ✅ | ❌ | ❌ |
| Caixa: abrir, sangria, fechar | ✅ | ✅ | ❌ |
| Financeiro, contas a pagar, comissões, notas fiscais | ✅ | ❌ | ❌ |
| Cancelar venda / estornar | ✅ | ❌ (pede PIN do dono) | ❌ |
| Desconto acima do limite (padrão 10%) | ✅ | ❌ (pede PIN do dono) | ❌ |
| Ajustes e usuários | ✅ | ❌ | ❌ |

**Regra de ouro:** para quem não é ADM, os campos de custo, lucro, margem, faturamento total e comissão dos outros **não são renderizados** (não basta escondê-los com CSS).

---

## 3. Navegação e atalhos

### 3.1 Menu
Painel · Vender · Assistência · Seminovos · Estoque · Clientes · Caixa · Financeiro (ADM) · Ajustes (ADM).
Na barra inferior do celular: Painel, Assistência, **Vender** (botão central em destaque), Estoque e Mais (abre o restante).
O item Assistência mostra um badge com a quantidade de OS em aberto.

### 3.2 Barra de ação rápida (topo, em todas as telas)
- **+ Nova OS** (botão principal) — `F2`
- **+ Venda rápida** — `F4`
- **Avaliar aparelho / troca** — `F6`
- **Busca global** — `Ctrl+K` ou `/`: um campo único que procura por **IMEI, nº da OS, nome, telefone, CPF ou modelo**. Os resultados vêm agrupados (Clientes, OS, Aparelhos, Vendas) e, ao clicar, abrem a ficha correspondente.
- `Esc` fecha modais. Num modal de formulário, `Ctrl+Enter` salva.
- Mostre os atalhos como dicas nos botões (ex.: "Nova OS · F2"). No celular, os atalhos ficam escondidos.

---

## 4. Modelo de dados (localStorage)

Chave: `datacel-demo-v1`. Estrutura sugerida (adapte ao padrão do `db.js` do Thainail):

```js
{
  cfg: {
    loja: { nome: 'Datacel', cnpj, endereco, telefone, whatsapp, instagram },
    garantia: { aparelhoDias: 90, servicoDias: 90 },
    taxas: { pix: 0, dinheiro: 0, debito: 1.39, credito: 3.09, parcelado: { 2: 4.6, 3: 5.4, ... 12: 12.9 } }, // % editáveis
    limiteDescontoAtendente: 10,         // %
    alertas: { analiseHoras: 24, prontoDias: 15, aparelhoParadoDias: 30 },
    fiscal: { modo: 'simulado', regime: 'MEI|Simples|Outro', provedor: '', certificado: null, serieNFCe: 1, proxNumNFCe: 1, proxNumNFSe: 1 },
    impressao: { padrao: '80mm' | 'A4' }
  },
  usuarios: [{ id, nome, perfil: 'adm'|'atendente'|'tecnico', pin, comissaoVendaPct, comissaoServicoPct, ativo }],
  clientes: [{ id, nome, telefone, cpfCnpj, email, endereco, nascimento, obs, criadoEm }],
  fornecedores: [{ id, nome, contato, telefone, cnpj, prazoEntregaDias, obs }],
  aparelhos: [{ id, marca, modelo, armazenamento, cor, imei, imei2, serie, bateriaSaude,
                condicao: 'Excelente'|'Muito bom'|'Bom'|'Com marcas de uso',
                origem: 'compra'|'troca'|'fornecedor', origemRef, fornecedorId, clienteOrigemId,
                custo, custoRevisao, preco, precoMinimo,
                status: 'em_revisao'|'a_venda'|'reservado'|'vendido'|'devolvido',
                checklist: {...}, fotos: [], entrada, vendaId, garantiaAte, obs, historico: [] }],
  pecas: [{ id, nome, categoria: 'Tela'|'Bateria'|'Conector'|'Câmera'|'Flex'|'Tampa'|'Outro',
            compativel: ['iPhone 11', ...], qualidade: 'Original'|'Premium'|'Paralela', fornecedorId,
            qtd, minimo, custo, precoSugerido, localizacao, giro30d }],
  acessorios: [{ id, nome, categoria, codigoBarras, ncm, qtd, minimo, custo, preco, fornecedorId }],
  movEstoque: [{ id, dt, tipo: 'entrada'|'saida_venda'|'saida_os'|'ajuste'|'devolucao_rma', itemTipo, itemId, qtd, custo, ref, usuario }],
  rma: [{ id, pecaId, fornecedorId, qtd, motivo, osId, status: 'aberto'|'enviado'|'trocado'|'reembolsado'|'negado', dt, resolvidoEm }],
  os: [{ id, num, dt, clienteId, aparelho: { marca, modelo, cor, imei }, senha, padraoDesenho,
         defeitoRelatado, checklistEntrada: {...}, acessoriosDeixados: [], fotosEntrada: [],
         tecnicoId, atendenteId, prioridade: 'normal'|'urgente', previsao,
         diagnostico, orcamento: { itens: [{ tipo: 'peca'|'mao_obra', pecaId, desc, qtd, valor, custo }], total, validadeDias, enviadoEm, linkToken },
         aprovacao: { status: 'pendente'|'aprovado'|'recusado', em, canal: 'link'|'whatsapp'|'balcao', motivoRecusa },
         status, historico: [{ dt, de, para, usuarioId, obs }],
         pecasAguardando: [{ pecaId, desc, pedidoEm, previsao }],
         garantiaDe: osIdOriginal | null, garantiaAte,
         vendaId, entregueEm, internaAparelhoId | null }],
  avaliacoes: [{ id, dt, clienteId, aparelho: {...}, checklist: {...}, bateria, valorOfertado, valorFinal,
                 tipo: 'compra'|'troca', status: 'aberta'|'aceita'|'recusada', docFoto, termoAceite, aparelhoId, vendaId, usuarioId }],
  vendas: [{ id, num, dt, clienteId, itens: [{ tipo: 'aparelho'|'acessorio'|'peca'|'servico'|'os', ref, desc, qtd, preco, custo, desconto }],
             subtotal, desconto, trocaAbatimento: { avaliacaoId, valor } | null, total,
             pagamentos: [{ forma, valor, parcelas, taxaPct, taxaValor }],
             vendedorId, comissao: [{ usuarioId, base, pct, valor }],
             caixaId, status: 'ok'|'cancelada', canceladaPor, motivoCancelamento,
             fiscal: { tipo: 'NFC-e'|'NFS-e'|null, numero, status: 'nao_emitida'|'emitida'|'cancelada', chave, emitidaEm } }],
  caixas: [{ id, abertoEm, abertoPor, valorInicial, sangrias: [{ dt, valor, motivo, usuarioId }], suprimentos: [], fechadoEm, fechadoPor, contado: { dinheiro, ... }, diferenca }],
  contasPagar: [{ id, desc, categoria: 'Fornecedor'|'Aluguel'|'Energia'|'Internet'|'Salários'|'Impostos'|'Outros', fornecedorId, valor, vencimento, pagoEm, formaPagamento, recorrente: 'nao'|'mensal', obs }],
  comissoesPagas: [{ id, usuarioId, periodo, valor, pagoEm }],
  notas: [{ id, tipo: 'NFC-e'|'NFS-e', numero, serie, vendaId, clienteDoc, valor, status, emitidaEm, xmlSimulado }],
  seq: { os: 1001, venda: 1, avaliacao: 1 }
}
```

Toda alteração de estoque gera um registro em `movEstoque`, e toda mudança de status de OS gera um item em `historico`.

---

## 5. Painel (muda conforme o perfil)

### 5.1 Painel do dono (ADM)
**Faixa Datalyse** no topo: logo Datalyse, título "Painel da Datacel em tempo real", data e filtro de período **Hoje · 7 dias · Mês · Mês anterior · Personalizado**.

**KPIs** (cards), cada um com a **comparação percentual com o período anterior equivalente** (seta verde ou vermelha):
1. **Faturamento bruto × lucro líquido real.** Lucro líquido = vendas − custo dos aparelhos − custo das peças usadas − custo dos acessórios − taxas da maquininha − comissões.
2. **Ticket médio por OS** (e quanto das OS teve acessório vendido junto, em %).
3. **Taxa de aprovação de orçamentos** = aprovados ÷ (aprovados + recusados) no período.
4. **Taxa de retorno em garantia** = OS de garantia abertas no período ÷ OS entregues no período.

**Blocos:**
- **Funil da bancada (mini-kanban):** colunas Aguardando análise · Aguardando aprovação · Aguardando peça · Em reparo · Pronto p/ retirada, com contador e os 3 primeiros cards de cada coluna.
  - Card vermelho quando está em "Aguardando análise" há mais de 24h.
  - Em "Aguardando aprovação", o card tem um botão **Reenviar no WhatsApp**.
  - Em "Aguardando peça", aparece qual peça falta e a previsão de chegada.
  - Em "Pronto p/ retirada", mostra o valor a receber e quantos dias está parado ("dinheiro na prateleira").
- **Faturamento por área:** gráfico de barras empilhadas dos últimos 14 dias com Aparelhos, Assistência e Acessórios, e um resumo por área com o lucro de cada uma.
- **Formas de pagamento:** valor bruto, taxa paga e valor líquido por forma.
- **Radar de ruptura de estoque:** as 5 peças/acessórios de **maior giro** (saídas nos últimos 30 dias) que estão abaixo do mínimo, com o botão **Gerar lista de cotação**. Esse botão abre um modal com a lista agrupada por fornecedor e dá as opções de copiar o texto ou enviar pelo WhatsApp ao fornecedor.
- **Ranking de defeitos e margem por modelo:** tabela/gráfico com os 8 modelos mais atendidos: quantidade de OS, defeito mais comum, faturamento, margem média (%) e taxa de retorno. Destaque em verde os que dão boa margem e em vermelho os que dão mais retorno.
- **Desempenho por técnico:** OS concluídas, % entregues no prazo, retornos em garantia, tempo médio de bancada e comissão do período.
- **Seminovos:** aparelhos à venda, valor investido, lucro previsto, aparelhos parados há mais de 30 dias e compras/trocas do mês.
- **Feed de alertas automáticos** (frases geradas pelo sistema, cada uma clicável e levando à tela correspondente):
  - "3 aparelhos estão prontos há mais de 15 dias sem retirada."
  - "Você tem R$ 4.200,00 em orçamentos aguardando resposta."
  - "O fornecedor X teve 25% de devolução (RMA) em telas neste mês."
  - "Tela iPhone 11 acabando: 1 unidade e média de 6 saídas por mês."
  - "iPhone 12 Pro parado há 34 dias: considere revisar o preço."
  - "2 contas vencem nos próximos 3 dias (R$ 1.850,00)."
  - "O caixa de ontem fechou com diferença de R$ 20,00."
- **Últimas vendas** (6 linhas) e **Contas a vencer** (próximos 7 dias).

### 5.2 Painel do atendente
Sem valores consolidados. Mostra: barra rápida; **Prontos para retirada** (com botão de avisar no WhatsApp); **orçamentos aguardando resposta**; **OS que vencem hoje**; **aparelhos à venda** (com preço de venda, sem custo); **acessórios em falta**; e as vendas do dia feitas por ele (quantidade e a **comissão dele**).

### 5.3 Painel do técnico
Sem valores financeiros. Mostra: a **fila dele** em kanban (análise → aguardando peça → em reparo → pronto), com prazo, prioridade e tempo na etapa; as **OS urgentes** no topo; **peças reservadas** para as OS dele; o **histórico técnico** do aparelho ao abrir o card; e a comissão dele no mês (só a dele).

---

## 6. Assistência técnica (OS)

### 6.1 Status e fluxo
```
Aguardando análise → Orçamento enviado → (Aprovado | Recusado)
Aprovado → [Aguardando peça] → Em reparo → Pronto p/ retirada → Entregue
Recusado → Pronto p/ retirada (devolução sem reparo, com ou sem taxa de diagnóstico) → Entregue
```
- **Retorno em garantia:** é uma nova OS ligada à OS original (`garantiaDe`). Ela só pode ser aberta se a OS original estiver dentro do prazo de garantia (mostre "Garantia até dd/mm"). Por padrão, tem valor R$ 0,00 e vem marcada com uma etiqueta "Garantia".
- **OS interna:** usada para revisar um seminovo comprado ou recebido na troca antes de colocá-lo à venda. Fica ligada ao aparelho, e o custo das peças usadas soma ao `custoRevisao` dele.
- Toda mudança de status registra data, hora, usuário e observação opcional.

### 6.2 Abrir OS (F2)
- **Cliente:** busca pelo nome, telefone ou CPF; se não existir, cadastro rápido com nome, WhatsApp e CPF (opcional).
- **Aparelho:** marca e modelo (com autocompletar a partir do histórico), cor e IMEI. Se o IMEI já existir no sistema, mostrar o histórico desse aparelho.
- **Senha / padrão:** campo de texto e uma **grade 3×3 para desenhar o padrão** de desbloqueio.
- **Defeito relatado** (texto) + **chips de defeitos comuns**: Tela quebrada, Não carrega, Bateria viciada, Não liga, Molhou, Sem áudio, Câmera, Botão, Software.
- **Checklist de entrada** (marcar OK / Com defeito / Não testado): Liga, Tela, Touch, Câmera frontal, Câmera traseira, Alto-falante, Microfone, Carregamento, Wi-Fi, Bluetooth, Biometria/Face ID, Botões, Sinais de umidade, Tampa traseira.
- **Acessórios deixados:** Chip, Cartão de memória, Capinha, Carregador, Caixa e Outro.
- **Fotos de entrada:** até 4 (input de arquivo/câmera, salvas como base64 reduzido).
- **Técnico responsável**, **prioridade**, **previsão de entrega** e **taxa de diagnóstico** (opcional).
- Ao salvar, oferecer: **Imprimir via do cliente** (80mm ou A4) e **Avisar no WhatsApp**.

### 6.3 Orçamento
- Itens de **peça** (escolhida do estoque filtrado pelo modelo compatível, mostrando qualidade e quantidade disponível) e de **mão de obra**.
- O preço sugerido de venda vem da peça. Custo e margem aparecem só para o ADM.
- Validade do orçamento (padrão 7 dias).
- Botão **Enviar orçamento**: abre o WhatsApp com a mensagem e o **link de aprovação**.
- **Link de aprovação (simulado na demo):** gera um link interno `#aprovar/<token>` que abre uma página pública, sem menu, com o logo da Datacel, o resumo da OS, os itens, o total, a garantia e os botões **Aprovar** e **Recusar** (com o motivo). Ao clicar, o status da OS muda e um alerta aparece no painel ("Cliente aprovou o orçamento da OS #1013"). Mostre essa página como uma tela de verdade, para impressionar na apresentação.
- Também dá pra aprovar ou recusar manualmente no balcão.

### 6.4 Aguardando peça
- Se a peça aprovada não tem estoque, a OS vai para "Aguardando peça" e entra na **lista de cotação**.
- Ao dar entrada na peça no estoque, o sistema avisa: "Chegou a peça da OS #1015. Mover para Em reparo?"

### 6.5 Reparo e entrega
- Ao mover para **Em reparo**, as peças do orçamento ficam **reservadas** e, ao concluir, **baixam do estoque** (`saida_os`).
- **Pronto p/ retirada:** botão de avisar o cliente no WhatsApp.
- **Entregar e receber** abre o PDV já com a OS no carrinho. Dá pra **adicionar acessórios** na mesma venda (ex.: película após troca de tela) e aceitar pagamento dividido. Ao finalizar: status Entregue, garantia calculada, comissão do técnico (sobre a mão de obra) e do atendente, e opção de emitir NFS-e/NFC-e.

### 6.6 Tela da Assistência
- Duas visualizações: **Kanban** (arrastar entre colunas no computador) e **Lista** (filtros por status, técnico, período, prioridade e garantia).
- KPIs no topo: em aberto, prontas, aguardando aprovação (com o valor), entregues no mês. O ADM também vê o faturamento do mês.
- Ficha da OS: linha do tempo, fotos, checklist, orçamento, mensagens de WhatsApp e impressão.

### 6.7 Mensagens de WhatsApp (modelo por etapa)
Use `https://wa.me/55<telefone>?text=<mensagem>`. As mensagens ficam editáveis em Ajustes, com as variáveis `{cliente}`, `{aparelho}`, `{os}`, `{valor}`, `{link}`, `{previsao}`, `{garantia}` e `{loja}`:
- **Recebido:** "Olá, {cliente}! Recebemos seu {aparelho} na {loja}. Sua OS é a nº {os}. Assim que tivermos o orçamento, avisamos por aqui."
- **Orçamento:** "Olá, {cliente}! O orçamento do seu {aparelho} (OS {os}) ficou em {valor}, com garantia de {garantia} dias. Para aprovar, é só acessar: {link}"
- **Aguardando peça:** "…a peça foi encomendada, com previsão para {previsao}."
- **Pronto:** "Olá, {cliente}! Seu {aparelho} está pronto para retirada 🎉 Valor: {valor}. Te esperamos na {loja}!"
- **Entregue:** "Obrigado pela confiança! Seu serviço tem garantia de {garantia} dias."
- **Lembrete de retirada** (prontos há mais de 15 dias).

---

## 7. Seminovos (compra, troca e venda)

### 7.1 Avaliar aparelho (F6)
Usada para **comprar** um aparelho de um cliente ou **aceitá-lo na troca**.
- **Vendedor do aparelho:** cliente (nome, CPF obrigatório, telefone) e **foto do documento**.
- **Aparelho:** marca, modelo, armazenamento, cor, IMEI 1 e 2.
- **Checklist técnico de avaliação:**
  - IMEI conferido (*#06#) e igual ao da caixa/nota.
  - **Sem restrição / bloqueio** (marcar "Consultado") — mostrar uma dica com o link de consulta pública de IMEI.
  - **iCloud / conta Google desvinculada** (obrigatório para aceitar).
  - Saúde da bateria (%).
  - Tela (sem manchas, sem trincado, touch ok), câmeras, Face ID / biometria, alto-falante, microfone, botões, carregamento, sinal/chip, Wi-Fi e sinais de abertura ou umidade.
  - Tem caixa, nota de compra e carregador.
- **Sugestão de valor:** o sistema sugere uma faixa com base no preço de venda médio do mesmo modelo no estoque e nos itens com defeito (cada defeito desconta um percentual configurável). O atendente define o **valor ofertado**.
- **Termo de compra/troca** (imprimível): declaração de procedência do aparelho, dados do vendedor, IMEI, valor e assinatura.
- Resultado:
  - **Compra:** gera um pagamento ao cliente (saída de caixa ou Pix) e o aparelho entra no estoque como **Em revisão**.
  - **Troca:** o valor vira **crédito de troca** e abre o PDV com o abatimento já aplicado.
  - **Recusada:** a avaliação fica registrada com o motivo.

### 7.2 Revisão e colocar à venda
- Um aparelho **Em revisão** pode abrir uma **OS interna** (ex.: troca de bateria). O custo das peças soma ao custo do aparelho.
- Botão **Colocar à venda**: define o preço de venda e o preço mínimo (só o ADM vê o mínimo e a margem), confirma as fotos e muda o status para **À venda**.

### 7.3 Ficha do aparelho
Linha do tempo completa: de quem foi comprado e por quanto, revisões/OS internas, preço, venda (cliente, data, forma de pagamento), garantia até e OS de garantia depois da venda. Também mostra os dias em estoque e o custo total (compra + revisão). Margem só para o ADM.

---

## 8. Vender — PDV (F4)

- Busca por nome, modelo, IMEI ou **código de barras** (o campo aceita leitor USB, que funciona como teclado). Atalhos para os acessórios mais vendidos.
- **Carrinho** com aparelhos (1 por IMEI), acessórios (com quantidade), peças avulsas, serviço rápido (ex.: aplicação de película) e OS para entregar.
- **Desconto** por item ou no total. Acima do limite do atendente, o sistema pede o PIN do dono.
- **Troca como abatimento:** o botão "Receber aparelho na troca" abre a avaliação (7.1) e, ao concluir, aplica o crédito.
- **Pagamento dividido:** várias linhas (ex.: R$ 500 no Pix + R$ 1.299 em crédito 6x). Mostre quanto falta e o troco no dinheiro. A **taxa** de cada forma é calculada pela tabela de Ajustes (visível só ao ADM).
- **Cliente:** obrigatório quando há aparelho (para a garantia); opcional nos outros casos. Campo de CPF/CNPJ para a nota.
- **Vendedor** = usuário logado (o ADM pode trocar).
- Ao finalizar: baixa de estoque, garantia, comissão e opção de **comprovante** (impressão 80mm/A4 ou WhatsApp) e de **emitir nota** (seção 11).
- Venda cancelada (só ADM, com motivo): estorna o estoque, as comissões e o caixa.

---

## 9. Estoque

Três abas, mais Fornecedores e RMA:
1. **Aparelhos:** filtros por status (Em revisão, À venda, Reservado, Vendido), marca e dias em estoque. Colunas: modelo, armazenamento, cor, IMEI, bateria, condição, preço, dias na loja e status. Custo e margem só para o ADM.
2. **Peças:** busca por **modelo compatível** (ex.: "iPhone 11" mostra telas, baterias e conectores compatíveis). Colunas: peça, qualidade, compatíveis, quantidade, mínimo, giro em 30 dias, localização (gaveta/caixa) e custo (ADM).
3. **Acessórios:** nome, categoria, código de barras, quantidade, mínimo, preço e custo (ADM).
- **Entrada de mercadoria:** escolhe o fornecedor e lança vários itens de uma vez, com quantidade e custo. Opcionalmente gera uma **conta a pagar** (à vista ou com vencimento).
- **Ajuste de estoque** (ADM, com motivo) e **histórico de movimentações** de cada item.
- **Lista de cotação:** itens abaixo do mínimo, agrupados por fornecedor, com quantidade sugerida = (mínimo × 2) − atual. Pode ser copiada ou enviada pelo WhatsApp.
- **Fornecedores:** cadastro e indicadores (itens comprados, valor no mês e **% de RMA**).
- **RMA (devolução de peça com defeito):** abre a partir da OS ou do estoque com peça, quantidade, motivo e fornecedor. Status: Aberto → Enviado → Trocado / Reembolsado / Negado. Ao resolver, o estoque e o financeiro são ajustados.

---

## 10. Clientes

- Lista com busca (nome, telefone, CPF), total gasto (ADM), última visita e indicadores: garantia ativa, OS aberta e aparelho vendido para a loja.
- **Ficha do cliente:** dados, **histórico completo** (compras, OS, avaliações/trocas, aparelhos vendidos à loja), **garantias ativas** com data de fim, botão de WhatsApp e observações.
- Aniversariantes do mês (opcional, no painel do atendente).

---

## 11. Nota fiscal (modo simulado, pronto para integrar)

- **Ajustes > Fiscal** (ADM): regime (MEI / Simples Nacional / Outro), CNPJ, inscrição estadual e municipal, provedor emissor (lista: Focus NFe, PlugNotas, NFE.io e "Outro"), token da API, certificado digital A1 (upload simulado), série e próximo número, e **modo: Simulado / Produção** (na demo, só Simulado funciona).
  Mostre o aviso: "Para emitir notas reais, são necessários certificado digital, credenciamento na Sefaz-RJ e contrato com um provedor emissor."
- **Campos fiscais:** NCM nos acessórios, peças e aparelhos; CPF/CNPJ do cliente na venda.
- **Emissão:** na conclusão da venda e na entrega da OS, botão **Emitir nota**. Produtos geram **NFC-e** e serviços geram **NFS-e**. Uma venda mista gera as duas.
  No modo simulado, o sistema gera número, chave fictícia, status "Emitida (simulação)" e um **DANFE/recibo simplificado imprimível** com a marca d'água "SIMULAÇÃO — SEM VALOR FISCAL".
- **Financeiro > Notas emitidas:** lista com filtros, status, reimpressão e cancelamento (simulado).
- Isolar o código em `js/fiscal.js`, com a interface `emitirNota(venda, tipo)`, para trocar depois pela integração real.

---

## 12. Caixa e financeiro

### 12.1 Caixa (ADM e atendente)
- **Abrir caixa** com o valor inicial (troco). Sem caixa aberto, o PDV pede para abrir.
- **Sangria** (retirada) e **suprimento**, com motivo.
- **Pagamento de compra de seminovo** pode sair do caixa (dinheiro) ou por Pix (registrado).
- **Fechar caixa:** resumo por forma de pagamento (esperado), **contagem do dinheiro na gaveta** (informado) e **diferença** (sobra/falta). O fechamento é imprimível em 80mm.
- Histórico de caixas.

### 12.2 Financeiro (só ADM)
- **Visão geral do mês:** entradas (vendas por área), saídas (contas pagas, compras de seminovos, comissões pagas), taxas de cartão e **resultado do mês**. Gráfico de entradas × saídas por dia.
- **Contas a pagar:** cadastro, recorrência mensal, vencimento, marcar como paga (data e forma) e filtros: A vencer · Vencidas · Pagas. Alertas no painel.
- **Comissões:** por pessoa e período, com a base (vendas para o vendedor; mão de obra para o técnico), percentual, valor e o botão **Marcar como paga**. Percentuais configuráveis por usuário em Ajustes. Padrão na demo: atendente 2% sobre as vendas; técnicos 30% sobre a mão de obra; dono sem comissão.
- **Taxas da maquininha:** relatório do quanto foi pago em taxas por forma de pagamento.
- **Notas emitidas** (seção 11).

---

## 13. Impressão (80mm e A4)

Os modelos usam CSS `@media print`. O formato padrão fica em Ajustes e, em cada impressão, aparecem as opções **Cupom 80mm** e **Folha A4**.
- **Via da OS (cliente):** dados da loja, nº da OS, cliente, aparelho, IMEI, checklist, acessórios deixados, defeito relatado, previsão, termos e assinatura.
- **Orçamento.**
- **Comprovante de venda** (não fiscal).
- **Termo de garantia** (aparelho e serviço): prazo e o que não cobre (queda, líquido, mau uso, violação de selo).
- **Termo de compra/troca de seminovo.**
- **Fechamento de caixa.**
- **Lista de cotação.**
- No 80mm, a largura útil é ~72mm, a fonte é monoespaçada ou compacta e não há cores. No A4, use o logo da Datacel e layout em tabela.

---

## 14. Dados de exemplo (seed)

Datas sempre relativas ao dia de hoje, para a demo nunca parecer velha.
- **Clientes:** ~30, com nomes brasileiros e telefones (24) 9xxxx-xxxx.
- **Fornecedores:** 3, por exemplo "Distribuidora Rio Peças" (telas e baterias), "Cell Import" (acessórios) e "Mega Parts" (conectores e flex). A Mega Parts tem ~25% de RMA em telas no mês, para gerar o alerta.
- **Aparelhos:** ~18 (iPhone XR, 11, 12, 12 Pro, 13; Galaxy A15, A34, A54, S21 FE; Moto G84, Edge 30; Redmi Note 13), com origens variadas (compra, troca e fornecedor). Status: ~10 À venda, 2 Em revisão (1 com OS interna) e ~6 Vendidos. Pelo menos 2 parados há mais de 30 dias.
- **Peças:** ~25 (telas, baterias, conectores e câmeras para os modelos acima, em qualidades diferentes). Pelo menos 4 abaixo do mínimo, sendo uma de alto giro (Tela iPhone 11).
- **Acessórios:** ~15 (películas 3D e de privacidade, capinhas, carregadores 20W, cabos USB-C e Lightning, fones, suportes, cartões de memória). 2 ou 3 abaixo do mínimo.
- **OS:** ~45 nos últimos 60 dias, divididas entre Rafael e Bruno (Rafael com melhor % no prazo, Bruno com mais retornos). Hoje: 2 aguardando análise (1 há mais de 24h), 2 com orçamento enviado, 1 aguardando peça, 2 em reparo e 3 prontas (1 há mais de 15 dias). Além disso: 3 recusadas, 2 retornos em garantia e o restante entregue.
- **Vendas:** ~35 dias de histórico, com 3 a 8 vendas por dia, mistura de formas de pagamento (incluindo pagamentos divididos e parcelados) e ~3 vendas com troca.
- **Avaliações:** ~6 (4 aceitas: 2 compras e 2 trocas; 2 recusadas, uma por iCloud vinculado).
- **Caixa:** fechamentos diários; o de ontem com diferença de −R$ 20,00.
- **Contas a pagar:** aluguel, energia, internet, fornecedores; 2 vencendo nos próximos 3 dias e 1 vencida.
- **Notas:** algumas emitidas em simulação.
- O mês atual precisa ter números melhores que o anterior em faturamento, e um pouco piores em retorno, para os comparativos mostrarem as duas cores.

---

## 15. Checklist de aceite (testar antes de entregar)

1. Entrar como **Jefferson**: o painel completo aparece com todos os blocos preenchidos e os comparativos com setas.
2. Entrar como **Ana**: nenhum custo, lucro ou faturamento total aparece em nenhuma tela. Desconto acima de 10% pede o PIN do dono.
3. Entrar como **Rafael**: o painel mostra só a fila dele, sem valores.
4. **F2** abre a Nova OS; preencher, desenhar o padrão, salvar, imprimir em 80mm e em A4 e avisar no WhatsApp.
5. Fazer o orçamento com uma peça do estoque, enviar e **aprovar pelo link** (`#aprovar/<token>`): o status muda e o alerta aparece no painel.
6. Orçamento com peça sem estoque → Aguardando peça → dar entrada na peça → o aviso aparece → Em reparo → Pronto → Entregar com película no mesmo carrinho e pagamento dividido. O estoque baixa, a comissão é calculada e a NFS-e e a NFC-e são emitidas em simulação.
7. Abrir um **retorno em garantia** a partir de uma OS entregue dentro do prazo.
8. **F6**: avaliar um aparelho como troca, sendo bloqueado ao marcar iCloud vinculado; depois aceitar, usar o crédito no PDV e o aparelho entrar como Em revisão → OS interna → Colocar à venda.
9. **Busca global** pelo IMEI de um aparelho vendido: abre a ficha com o histórico completo.
10. **Abrir caixa, sangria e fechar caixa** com diferença.
11. Lançar uma **conta a pagar** e marcá-la como paga; ver o resultado do mês.
12. **Lista de cotação** a partir do radar de ruptura, enviando ao fornecedor pelo WhatsApp.
13. Abrir uma **RMA** e resolvê-la como "Trocado".
14. O tema escuro e o claro funcionam em todas as telas; o layout funciona em 390px; não há erros no console.
15. Ajustes > "Restaurar dados de exemplo" funciona.

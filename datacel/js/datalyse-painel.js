/* =====================================================================
   Kit painel Datalyse · v1
   O mesmo painel com a marca Datalyse em todos os sistemas de clientes.

   Como usar num sistema novo:
   1) Copie para o projeto:
        assets/datalyse-painel.css
        js/datalyse-painel.js
        assets/dl-icon.png, dl-word.png, dl-word-dark.png, dl-d.png
   2) Carregue o CSS depois do tema da loja e o JS antes das páginas.
   3) Na tela do painel do dono, coloque a classe "dl-kit" no contêiner
      principal (o resto do sistema continua com a cara da loja).
   4) Monte a tela com DLKit.faixa({...}) no topo e DLKit.assinatura() no fim.
      Cores de gráfico: DLKit.cores() (já ajustadas para claro e escuro).

   Regras da marca:
   - Verde e vermelho continuam sendo "subiu/caiu", "ok/problema". Nunca roxo.
   - Roxo (#4f3ef7) e rosa (#d92484) são a assinatura; o resto é neutro.
   ===================================================================== */
window.DLKit = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const escuro = () => document.documentElement.getAttribute('data-theme') === 'dark';

  // Paleta para séries de gráfico: índigo, rosa e turquesa (claro e escuro)
  function cores() {
    return escuro() ? ['#8f84f9', '#f06fb5', '#5eead4'] : ['#4f3ef7', '#d92484', '#14b8a6'];
  }

  // Destaques da faixa: [{ rot, val, nota, tom: 'up'|'down'|'o', href, id }] (id sem href: a tela liga o clique)
  function destaques(lista) {
    const l = (lista || []).filter(Boolean);
    if (!l.length) return '';
    return `<div class="dl-stats">${l.map(s => {
      const tag = s.href ? 'a' : 'div', clica = s.href || s.id;
      return `<${tag} class="dl-st${clica ? ' click' : ''}"${s.href ? ` href="${esc(s.href)}"` : ''}${s.id ? ` id="${esc(s.id)}"` : ''}${!s.href && s.id ? ' role="button" tabindex="0"' : ''}><small>${esc(s.rot)}</small><b>${s.val}</b>${s.nota ? `<em class="${s.tom || ''}">${s.nota}</em>` : ''}</${tag}>`;
    }).join('')}</div>`;
  }

  // Faixa do topo: logo, etiqueta, título, subtítulo, destaques e filtros (HTML livre)
  function faixa({ tag = 'Painel de gestão', titulo = '', sub = '', stats = null, extra = '', aoVivo = true } = {}) {
    return `<section class="dl-band">
        <div class="dl-top"><img class="ic" src="assets/dl-icon.png" alt=""><img class="wd" src="assets/dl-word.png" alt="Datalyse"><span class="tag">${esc(tag)}</span>${aoVivo ? '<span class="dl-live"><i></i>Atualizado agora</span>' : ''}</div>
        <div class="dl-tit">${titulo}</div>
        ${sub ? `<div class="dl-sub">${sub}</div>` : ''}
        ${destaques(stats)}
        ${extra}
      </section>`;
  }

  const assinatura = () => '<div class="dl-sign">Inteligência de dados por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>';

  return { versao: 1, cores, faixa, destaques, assinatura };
})();

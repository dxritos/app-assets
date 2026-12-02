// Dificulta copiar texto e salvar imagens do site (campos de digitar e itens marcados .copiavel continuam normais).
(() => {
  const livre = (el) => !!(el && el.closest && el.closest('input, textarea, select, [contenteditable], .copiavel'));
  document.addEventListener('contextmenu', (e) => { if (!livre(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (e.target.tagName === 'IMG' || !livre(e.target)) e.preventDefault(); });
  document.addEventListener('selectstart', (e) => { if (!livre(e.target)) e.preventDefault(); });
  for (const t of ['copy', 'cut']) document.addEventListener(t, (e) => { if (!livre(document.activeElement) && !livre(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', (e) => {
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ['s', 'u', 'p'].includes(k)) e.preventDefault(); // salvar, ver código, imprimir
  });
})();

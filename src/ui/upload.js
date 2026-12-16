// ============================================================
// UPLOAD — liga as áreas "escolher arquivo" (.upload).
// Mostra o nome do arquivo e avisa quando algo mudou.
// ============================================================

export function iniciarUploads(raiz = document, aoMudar = () => {}) {
  raiz.addEventListener('change', e => {
    if (e.target.type !== 'file') return;
    const area = e.target.closest('.upload');
    if (!area) return;

    const arquivo = e.target.files[0];
    area.classList.toggle('tem-arquivo', !!arquivo);

    const nome = area.querySelector('.upload__nome');
    if (nome) nome.textContent = arquivo ? arquivo.name : (nome.dataset.padrao ?? '');

    aoMudar();
  });
}

export function limparUploads(raiz = document) {
  raiz.querySelectorAll('.upload').forEach(area => {
    area.classList.remove('tem-arquivo');
    const input = area.querySelector('input[type=file]');
    if (input) input.value = '';
    const nome = area.querySelector('.upload__nome');
    if (nome) nome.textContent = nome.dataset.padrao ?? '';
  });
}

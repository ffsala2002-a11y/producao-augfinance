// Registra o Service Worker (app instalável + funciona offline após o 1º acesso).
export function registrarPWA() {
  if (window.cordova) return;            // app instalado (Cordova): arquivos já vão dentro do APK
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sem SW: o app segue normal */ });
  });
}

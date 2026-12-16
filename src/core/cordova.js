// ============================================================
// CORDOVA — ajudas para o app instalado (no navegador não fazem nada).
// ============================================================

export const ehCordova = () => typeof window !== 'undefined' && !!window.cordova;

// Pede a permissão de câmera do Android antes de abrir o scanner.
// Precisa do plugin cordova-plugin-android-permissions.
export function garantirCameraCordova() {
  return new Promise(resolve => {
    const perms = window.cordova?.plugins?.permissions;
    if (!perms) { resolve(true); return; }
    const camera = perms.CAMERA;
    perms.checkPermission(camera, estado => {
      if (estado.hasPermission) { resolve(true); return; }
      perms.requestPermission(camera, r => resolve(!!r.hasPermission), () => resolve(false));
    }, () => resolve(false));
  });
}

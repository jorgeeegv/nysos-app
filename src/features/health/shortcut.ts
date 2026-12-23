/** Nombre que la guía pide poner al Atajo: con él se puede lanzar desde la app. */
export const SHORTCUT_NAME = 'Cultus Salud';

/** https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios */
export const RUN_SHORTCUT_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`;

export const isIphone = () => /iPhone/.test(navigator.userAgent);

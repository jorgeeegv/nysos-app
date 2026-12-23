import { afterEach, describe, expect, it, vi } from 'vitest';
import { guideFor, requestInstall } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('guideFor', () => {
  it('distingue Safari, otros navegadores y navegadores incrustados en iPhone', () => {
    expect(guideFor(`${IPHONE} Version/27.0 Mobile/15E148 Safari/604.1`, true)).toBe('ios-safari');
    expect(guideFor(`${IPHONE} CriOS/158.0.0.0 Mobile/15E148 Safari/604.1`, true)).toBe('ios-browser');
    expect(guideFor(`${IPHONE} Mobile/15E148 Instagram 400.0`, true)).toBe('ios-inapp');
  });
  it('reconoce el iPad, que se anuncia como Mac', () => {
    expect(guideFor('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', true)).toBe('ios-safari');
  });
  it('Android sí, escritorio no', () => {
    expect(guideFor('Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0', false)).toBe('android');
    expect(guideFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/158.0 Safari/537.36', false)).toBeNull();
  });
});

describe('requestInstall', () => {
  afterEach(() => vi.unstubAllGlobals());
  const withInstall = (install?: () => Promise<unknown>) => vi.stubGlobal('navigator', { install });

  it('sin API devuelve unavailable para mostrar la guía', async () => {
    withInstall();
    expect(await requestInstall()).toBe('unavailable');
  });
  it('cancelar el diálogo no es un fallo', async () => {
    withInstall(() => Promise.reject(new DOMException('', 'AbortError')));
    expect(await requestInstall()).toBe('dismissed');
  });
  it('cualquier otro error cae a la guía', async () => {
    withInstall(() => Promise.reject(new DOMException('', 'DataError')));
    expect(await requestInstall()).toBe('unavailable');
  });
  it('instala', async () => {
    withInstall(() => Promise.resolve({}));
    expect(await requestInstall()).toBe('installed');
  });
});

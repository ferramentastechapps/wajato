export interface SigmaPackageTarget {
  packageId: string;
  serverId: string;
  label: string;
  appName: string;
}

// Mapeamento de termos de aplicativo/dispositivo para pacotes de teste do Sigma
// Cada entrada tem o ID do pacote e o ID do servidor correspondente
export const APP_PACKAGE_MAP: Record<string, SigmaPackageTarget> = {
  roku: {
    packageId: 'ayb1BOPLPR', // APP CLASSE PLAY (TV ROKU - SAMSUNG)
    serverId: 'rdqLkQWAE9',
    label: 'Classe Play (Roku TV)',
    appName: 'Classe Play',
  },
  samsung: {
    packageId: 'ayb1BOPLPR',
    serverId: 'rdqLkQWAE9',
    label: 'Classe Play (Smart TV Samsung)',
    appName: 'Classe Play',
  },
  lg: {
    packageId: '64vLb2RLgG', // APP LOTUS (Roku - Samsung - LG - Android)
    serverId: 'ANKWPKDPRq',
    label: 'Lótus / IBO Player (Smart TV LG)',
    appName: 'Lótus ou IBO Player',
  },
  firestick: {
    packageId: 'rdqLkQpWAE', // XCIPTV PLAYER
    serverId: 'rdqLkQWAE9',
    label: 'XCIPTV Player (Fire Stick)',
    appName: 'XCIPTV Player',
  },
  android: {
    packageId: 'rdqLkQpWAE', // XCIPTV PLAYER
    serverId: 'rdqLkQWAE9',
    label: 'XCIPTV Player (Android)',
    appName: 'XCIPTV Player ou UniTv',
  },
  ios: {
    packageId: 'XKjLM2xD04', // TESTE 4 HORAS IPHONE - IOS
    serverId: 'rdqLkQWAE9',
    label: 'iPhone / iPad (iOS)',
    appName: 'XCIPTV ou UniTv',
  },
  pc: {
    packageId: 'we6WnB7WK8', // TESTE 4 HORAS PC E NOTEBOOK
    serverId: 'rdqLkQWAE9',
    label: 'Computador / Notebook Windows',
    appName: 'IPTV Smarters ou Web Player',
  },
  unitv: {
    packageId: 'ryJDzOYWge', // UniTv TESTE COMPLETO
    serverId: 'rdqLkQWAE9',
    label: 'UniTv',
    appName: 'UniTv',
  },
  default: {
    packageId: 'ayb1BOPLPR',
    serverId: 'rdqLkQWAE9',
    label: 'Classe Play / XCIPTV',
    appName: 'Classe Play ou XCIPTV',
  },
};

/**
 * Detecta o tipo de dispositivo/app mencionado pelo lead
 */
export function detectDeviceType(text: string): string {
  const clean = text.toLowerCase();
  if (clean.includes('roku')) return 'roku';
  if (clean.includes('samsung') || clean.includes('tizen')) return 'samsung';
  if (clean.includes('lg') || clean.includes('webos')) return 'lg';
  if (
    clean.includes('fire') ||
    clean.includes('stick') ||
    clean.includes('amazon')
  )
    return 'firestick';
  if (
    clean.includes('iphone') ||
    clean.includes('ipad') ||
    clean.includes('ios') ||
    clean.includes('apple')
  )
    return 'ios';
  if (
    clean.includes('pc') ||
    clean.includes('computador') ||
    clean.includes('notebook') ||
    clean.includes('windows')
  )
    return 'pc';
  if (clean.includes('unitv')) return 'unitv';
  if (
    clean.includes('android') ||
    clean.includes('box') ||
    clean.includes('celular') ||
    clean.includes('xiaomi') ||
    clean.includes('tv box')
  )
    return 'android';
  return 'default';
}

/**
 * Identifica o APLICATIVO escolhido pelo lead, para o bloqueio de teste
 * duplicado ser por aplicativo (1 teste por app): a pessoa testa um app e,
 * se não gostar, pode gerar o teste em outro. Sem app reconhecível, cai
 * para a chave do aparelho.
 */
export function detectAppKey(deviceInput: string, deviceKey: string): string {
  const clean = (deviceInput || '').toLowerCase();
  if (clean.includes('zuxo')) return 'zuxo';
  if (clean.includes('media station') || clean.includes('msx')) return 'msx';
  if (clean.includes('unitv')) return 'unitv';
  if (clean.includes('xciptv')) return 'xciptv';
  if (clean.includes('lótus') || clean.includes('lotus')) return 'lotus';
  if (clean.includes('classe')) return 'classeplay';
  if (clean.includes('purple')) return 'rxpurple';
  if (clean.includes('zink')) return 'zink';
  if (clean.includes('thunder')) return 'thunder';
  if (clean.includes('titan')) return 'titan';
  if (clean.includes('marksman')) return 'marksman';
  if (clean.includes('panic') || clean.includes('cactus')) return 'panic';
  if (clean.includes('smarters')) return 'smarters';
  if (clean.includes('slim')) return 'slim';
  if (clean.includes('ibo')) return 'ibo';
  if (
    clean.includes('portal') ||
    clean.includes('navegador') ||
    clean.includes('browser') ||
    clean.includes('webplayer')
  )
    return 'portal';
  return `device-${deviceKey}`;
}

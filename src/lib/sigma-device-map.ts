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

const DEVICE_MATCHERS: Array<[string[], string]> = [
  [['roku'], 'roku'],
  [['samsung', 'tizen'], 'samsung'],
  [['lg', 'webos'], 'lg'],
  [['fire', 'stick', 'amazon'], 'firestick'],
  [['iphone', 'ipad', 'ios', 'apple'], 'ios'],
  [['pc', 'computador', 'notebook', 'windows'], 'pc'],
  [['unitv'], 'unitv'],
  [['android', 'box', 'celular', 'xiaomi', 'tv box'], 'android'],
];

const APP_KEY_MATCHERS: Array<[string[], string]> = [
  [['zuxo'], 'zuxo'],
  [['media station', 'msx'], 'msx'],
  [['unitv'], 'unitv'],
  [['xciptv'], 'xciptv'],
  [['lótus', 'lotus'], 'lotus'],
  [['classe'], 'classeplay'],
  [['purple'], 'rxpurple'],
  [['zink'], 'zink'],
  [['thunder'], 'thunder'],
  [['titan'], 'titan'],
  [['marksman'], 'marksman'],
  [['panic', 'cactus'], 'panic'],
  [['smarters'], 'smarters'],
  [['slim'], 'slim'],
  [['ibo'], 'ibo'],
  [['portal', 'navegador', 'browser', 'webplayer'], 'portal'],
];

/**
 * Detecta o tipo de dispositivo/app mencionado pelo lead
 */
export function detectDeviceType(text: string): string {
  const clean = text.toLowerCase();
  const match = DEVICE_MATCHERS.find(([terms]) =>
    terms.some((term) => clean.includes(term))
  );
  return match ? match[1] : 'default';
}

/**
 * Identifica o APLICATIVO escolhido pelo lead, para o bloqueio de teste
 * duplicado ser por aplicativo (1 teste por app): a pessoa testa um app e,
 * se não gostar, pode gerar o teste em outro. Sem app reconhecível, cai
 * para a chave do aparelho.
 */
export function detectAppKey(deviceInput: string, deviceKey: string): string {
  const clean = (deviceInput || '').toLowerCase();
  const match = APP_KEY_MATCHERS.find(([terms]) =>
    terms.some((term) => clean.includes(term))
  );
  return match ? match[1] : `device-${deviceKey}`;
}

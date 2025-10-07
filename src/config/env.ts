export interface CoolifyConfig {
  url: string;
  token: string;
}

export interface CoolifyConfigOverrides {
  url?: string;
  token?: string;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export function resolveLogLevel(): LogLevel {
  const value = process.env.LOG_LEVEL?.trim().toLowerCase();

  switch (value) {
    case 'debug':
    case 'info':
    case 'warn':
    case 'error':
    case 'silent':
      return value;
    default:
      return 'info';
  }
}

/**
 * Retourne l'URL et le token Coolify à partir des variables d'environnement.
 * Les overrides permettent de fournir des valeurs alternatives via les options CLI.
 */
export function resolveCoolifyConfig(overrides: CoolifyConfigOverrides = {}): CoolifyConfig {
  const url = overrides.url ?? process.env.COOLIFY_URL;
  const token = overrides.token ?? process.env.COOLIFY_TOKEN;

  if (!url) {
    throw new Error('COOLIFY_URL manquant. Définissez la variable d\'environnement ou utilisez --url.');
  }

  if (!token) {
    throw new Error('COOLIFY_TOKEN manquant. Définissez la variable d\'environnement ou utilisez --token.');
  }

  return { url, token };
}

const logLevel = resolveLogLevel();

function shouldLog(level: LogLevel): boolean {
  const order: LogLevel[] = ['debug', 'info', 'warn', 'error', 'silent'];
  const currentIndex = order.indexOf(logLevel);
  const targetIndex = order.indexOf(level);

  return currentIndex <= targetIndex;
}

export const logger = {
  debug: (...args: unknown[]) => {
    if (shouldLog('debug')) {
      console.log(...args);
    }
  },
  info: (...args: unknown[]) => {
    if (shouldLog('info')) {
      console.log(...args);
    }
  },
  warn: (...args: unknown[]) => {
    if (shouldLog('warn')) {
      console.warn(...args);
    }
  },
  error: (...args: unknown[]) => {
    if (shouldLog('error')) {
      console.error(...args);
    }
  },
};

import type { CoolifyConfig, CoolifyConfigOverrides } from '../config/env.js';
import { resolveCoolifyConfig, logger } from '../config/env.js';

const fetchFn = globalThis.fetch;

if (!fetchFn) {
  throw new Error("L'API fetch n'est pas disponible dans cet environnement Node.js.");
}

interface DeployOptions {
  resourceUuid: string;
  force?: boolean;
}

interface DeploymentResponseItem {
  message?: string;
  resource_uuid?: string;
  deployment_uuid?: string;
}

interface DeploymentResponseBody {
  deployments?: DeploymentResponseItem[];
}

function buildUrl(base: string, path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(base);
  const sanitizedPath = path.startsWith('/') ? path : `/${path}`;
  url.pathname = `${url.pathname.replace(/\/$/, '')}${sanitizedPath}`;

  if (params) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) {
        continue;
      }

      searchParams.set(key, typeof value === 'boolean' ? String(value) : String(value));
    }
    url.search = searchParams.toString();
  }

  return url.toString();
}

async function readJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch (error) {
    logger.debug('[debug] deploy response json parse error', error);
    return null;
  }
}

async function readTextSafe(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    return `Impossible de lire la réponse (${String(error)})`;
  }
}

export async function triggerDeployment(
  options: DeployOptions,
  overrides: CoolifyConfigOverrides = {},
): Promise<DeploymentResponseItem[]> {
  const config = resolveCoolifyConfig(overrides);

  if (!options.resourceUuid) {
    throw new Error("Le paramètre 'resourceUuid' est requis pour déclencher un déploiement.");
  }

  const url = buildUrl(config.url, '/deploy', {
    uuid: options.resourceUuid,
    force: options.force,
  });

  const response = await fetchFn(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const payload = await readTextSafe(response);
    throw new Error(`Échec du déclenchement du déploiement (${response.status} ${response.statusText}) : ${payload}`);
  }

  const payload = await readJsonSafe<DeploymentResponseBody>(response);
  const deployments = payload?.deployments ?? [];

  if (deployments.length === 0) {
    logger.debug('[debug] triggerDeployment: aucune entrée retournée', payload);
  }

  return deployments;
}

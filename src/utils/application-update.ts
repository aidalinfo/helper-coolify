import type { CoolifyConfig, CoolifyConfigOverrides } from '../config/env.js';
import { resolveCoolifyConfig } from '../config/env.js';
import { canonicalizeRepository } from './git.js';

const fetchFn = globalThis.fetch;

if (!fetchFn) {
  throw new Error("L'API fetch n'est pas disponible dans cet environnement Node.js.");
}

function buildUrl(base: string, path: string): string {
  const url = new URL(base);
  const sanitizedBasePath = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  const sanitizedPath = path.startsWith('/') ? path : `/${path}`;
  url.pathname = `${sanitizedBasePath}${sanitizedPath}`;
  return url.toString();
}

async function safeReadBody(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    return `Impossible de lire la réponse (${String(error)})`;
  }
}

export async function updateApplicationGitBranch(
  applicationUuid: string,
  params: {
    branch: string;
    repository?: string;
  },
  overrides: CoolifyConfigOverrides = {},
): Promise<void> {
  const { branch, repository } = params;
  const config = resolveCoolifyConfig(overrides);

  if (!branch.trim()) {
    throw new Error('La branche git est requise.');
  }

  const body: Record<string, unknown> = {
    git_branch: branch.trim(),
  };

  const canonicalRepository = canonicalizeRepository(repository);

  if (canonicalRepository) {
    body.git_repository = canonicalRepository;
  }

  const url = buildUrl(config.url, `/applications/${encodeURIComponent(applicationUuid)}`);

  const response = await fetchFn(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = await safeReadBody(response);
    throw new Error(`Impossible de mettre à jour l'application (${response.status} ${response.statusText}) : ${payload}`);
  }
}

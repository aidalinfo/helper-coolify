import type { CoolifyConfig, CoolifyConfigOverrides } from '../config/env.js';
import { resolveCoolifyConfig, logger } from '../config/env.js';
import { canonicalizeRepository } from './git.js';

export interface CoolifyEnvironment {
  id: number;
  name: string;
  projectId: number;
  description?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CoolifyProject {
  id: number;
  uuid: string;
  name: string;
  description?: string | null;
  environments: CoolifyEnvironment[];
}

export interface CoolifyApplication {
  id: number;
  uuid: string;
  name: string;
  environmentId: number;
  fqdn?: string | null;
  gitRepository?: string | null;
  gitBranch?: string | null;
  buildPack?: string | null;
  projectUuid?: string | null;
  projectId?: number | null;
}

export interface ProjectResources {
  project: CoolifyProject;
  environments: CoolifyEnvironment[];
  applications: CoolifyApplication[];
  selectedEnvironment?: CoolifyEnvironment;
}

interface EnvironmentWithResources {
  environment: CoolifyEnvironment;
  applications: CoolifyApplication[];
}

const fetchFn = globalThis.fetch;

if (!fetchFn) {
  throw new Error('L\'API fetch n\'est pas disponible dans cet environnement Node.js.');
}

function buildUrl(base: string, path: string): string {
  const url = new URL(base);
  const sanitizedBasePath = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  const sanitizedPath = path.startsWith('/') ? path : `/${path}`;
  url.pathname = `${sanitizedBasePath}${sanitizedPath}`;
  return url.toString();
}

async function getJson<T>(url: string, config: CoolifyConfig): Promise<T> {
  const response = await fetchFn(url, {
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const body = await safeReadBody(response);
    throw new Error(`Requête Coolify échouée (${response.status} ${response.statusText}) : ${body}`);
  }

  return (await response.json()) as T;
}

async function fetchProjectByUuid(uuid: string, config: CoolifyConfig): Promise<CoolifyProject | null> {
  const url = buildUrl(config.url, `/projects/${encodeURIComponent(uuid)}`);
  try {
    const payload = await getJson<unknown>(url, config);
    logger.debug(
      '[debug] fetchProjectByUuid payload keys',
      typeof payload === 'object' && payload ? Object.keys(payload as Record<string, unknown>) : payload,
    );
    const project = mapProject(payload);
    if (!project) {
      logger.debug('[debug] fetchProjectByUuid: payload non conforme', payload);
    }
    return project ?? null;
  } catch (error) {
    logger.debug('[debug] fetchProjectByUuid error', (error as Error).message);
    return null;
  }
}

async function safeReadBody(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    return `Impossible de lire la réponse (${String(error)})`;
  }
}

function mapEnvironment(raw: unknown): CoolifyEnvironment | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }

  const candidate = raw as Record<string, unknown>;
  const id = Number(candidate.id ?? candidate.environment_id);
  const projectId = Number(candidate.project_id);
  const name = typeof candidate.name === 'string' ? candidate.name : String(candidate.name ?? '');

  if (!Number.isFinite(id) || !name) {
    return undefined;
  }

  return {
    id,
    projectId: Number.isFinite(projectId) ? projectId : -1,
    name,
    description: typeof candidate.description === 'string' ? candidate.description : null,
    createdAt: typeof candidate.created_at === 'string' ? candidate.created_at : null,
    updatedAt: typeof candidate.updated_at === 'string' ? candidate.updated_at : null,
  };
}

function mapProject(raw: unknown): CoolifyProject | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }

  const candidate = raw as Record<string, unknown>;
  const id = Number(candidate.id);
  const uuid = typeof candidate.uuid === 'string' ? candidate.uuid : '';
  const name = typeof candidate.name === 'string' ? candidate.name : '';

  if (!Number.isFinite(id) || !uuid || !name) {
    return undefined;
  }

  const environmentsRaw = Array.isArray(candidate.environments) ? candidate.environments : [];
  const environments = environmentsRaw
    .map((env) => mapEnvironment(env))
    .filter((env): env is CoolifyEnvironment => Boolean(env));

  return {
    id,
    uuid,
    name,
    description: typeof candidate.description === 'string' ? candidate.description : null,
    environments,
  };
}

function mapApplication(raw: unknown): CoolifyApplication | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }

  const candidate = raw as Record<string, unknown>;
  const id = Number(candidate.id);
  const uuid = typeof candidate.uuid === 'string' ? candidate.uuid : '';
  const name = typeof candidate.name === 'string' ? candidate.name : '';

  const environmentValue = candidate.environment_id ?? candidate.environment;
  let environmentId = Number(environmentValue);

  if (!Number.isFinite(environmentId) && typeof environmentValue === 'object' && environmentValue !== null) {
    const envRecord = environmentValue as Record<string, unknown>;
    environmentId = Number(envRecord.id ?? envRecord.environment_id);
  }

  if (!Number.isFinite(id) || !uuid || !name) {
    return undefined;
  }

  return {
    id,
    uuid,
    name,
    environmentId: Number.isFinite(environmentId) ? environmentId : -1,
    fqdn: typeof candidate.fqdn === 'string' ? candidate.fqdn : null,
    gitRepository: typeof candidate.git_repository === 'string' ? candidate.git_repository : null,
    gitBranch: typeof candidate.git_branch === 'string' ? candidate.git_branch : null,
    buildPack: typeof candidate.build_pack === 'string' ? candidate.build_pack : null,
    projectUuid: typeof candidate.project_uuid === 'string' ? candidate.project_uuid : null,
    projectId: Number.isFinite(Number(candidate.project_id)) ? Number(candidate.project_id) : null,
  };
}

async function listProjects(config: CoolifyConfig): Promise<CoolifyProject[]> {
  const url = buildUrl(config.url, '/projects');
  const payload = await getJson<unknown[]>(url, config);

  if (!Array.isArray(payload)) {
    throw new Error('Réponse inattendue lors de la récupération des projets.');
  }

  return payload
    .map((item) => mapProject(item))
    .filter((project): project is CoolifyProject => Boolean(project));
}

async function listApplications(config: CoolifyConfig): Promise<CoolifyApplication[]> {
  const url = buildUrl(config.url, '/applications');
  const payload = await getJson<unknown[]>(url, config);

  if (!Array.isArray(payload)) {
    throw new Error('Réponse inattendue lors de la récupération des applications.');
  }

  const applications = payload
    .map((item) => mapApplication(item))
    .filter((application): application is CoolifyApplication => Boolean(application));

  logger.debug('[debug] listApplications count', applications.length);
  logger.debug('[debug] sample application canonical repositories', applications.slice(0, 5).map((app) => ({
    name: app.name,
    uuid: app.uuid,
    gitRepository: app.gitRepository,
    canonicalRepository: canonicalizeRepository(app.gitRepository),
    projectUuid: app.projectUuid,
    projectId: app.projectId,
    environmentId: app.environmentId,
  })));

  return applications;
}

async function fetchEnvironmentByName(
  projectUuid: string,
  environmentName: string,
  config: CoolifyConfig,
): Promise<EnvironmentWithResources | null> {
  const url = buildUrl(config.url, `/projects/${encodeURIComponent(projectUuid)}/${encodeURIComponent(environmentName)}`);
  const payload = await getJson<unknown>(url, config);

  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  const environment = mapEnvironment(candidate);

  if (!environment) {
    return null;
  }

  const applicationsRaw = Array.isArray(candidate.applications)
    ? candidate.applications
    : Array.isArray((candidate.environment as Record<string, unknown> | undefined)?.applications)
      ? ((candidate.environment as Record<string, unknown>).applications as unknown[])
      : [];

  const applications = applicationsRaw
    .map((item) => mapApplication(item))
    .filter((app): app is CoolifyApplication => Boolean(app));

  if (applications.length === 0) {
    logger.debug('[debug] fetchEnvironmentByName: aucune application retournée directement');
  }

  return { environment, applications };
}

export async function fetchProjects(overrides: CoolifyConfigOverrides = {}): Promise<CoolifyProject[]> {
  const config = resolveCoolifyConfig(overrides);
  return listProjects(config);
}

export async function findProjectResourcesByName(
  projectName: string,
  environmentName?: string,
  overrides: CoolifyConfigOverrides = {},
): Promise<ProjectResources | null> {
  const trimmedName = projectName.trim();

  if (!trimmedName) {
    throw new Error('Le nom du projet est requis.');
  }

  const config = resolveCoolifyConfig(overrides);
  const projects = await listProjects(config);
  const normalized = trimmedName.toLowerCase();

  const project =
    projects.find((candidate) => candidate.name.toLowerCase() === normalized) ??
    projects.find((candidate) => candidate.name.toLowerCase().includes(normalized));

  if (!project) {
    return null;
  }

  let enrichedProject = project;

  if (!project.environments || project.environments.length === 0) {
    const detailedProject = await fetchProjectByUuid(project.uuid, config);

    if (detailedProject) {
      enrichedProject = detailedProject;
    }

    logger.debug('[debug] project environments after enrichment', enrichedProject.environments.map((env) => env.name));
  }

  const trimmedEnvironment = environmentName?.trim();
  const normalizedEnvironment = trimmedEnvironment?.toLowerCase();

  let selectedEnvironment: CoolifyEnvironment | undefined;
  let scopedApplications: CoolifyApplication[] = [];

  if (normalizedEnvironment) {
    selectedEnvironment =
      enrichedProject.environments.find((env) => env.name.toLowerCase() === normalizedEnvironment) ??
      enrichedProject.environments.find((env) => env.name.toLowerCase().includes(normalizedEnvironment));

    if (!selectedEnvironment) {
      throw new Error(
        `Environnement "${trimmedEnvironment}" introuvable dans le projet ${project.name}. Environnements disponibles : ${enrichedProject.environments
          .map((env) => env.name)
          .join(', ') || 'aucun'}.`,
      );
    }

    const environmentResources = await fetchEnvironmentByName(project.uuid, selectedEnvironment.name, config);

    if (environmentResources) {
      selectedEnvironment = environmentResources.environment;
      scopedApplications = environmentResources.applications;
    }
  }

  if (scopedApplications.length === 0) {
    const environmentIds = new Set(enrichedProject.environments.map((env) => env.id));
    const applications = await listApplications(config);

    scopedApplications = applications.filter((application) => {
      if (selectedEnvironment) {
        return (
          application.environmentId === selectedEnvironment.id ||
          application.projectUuid === project.uuid ||
          application.projectId === project.id
        );
      }

      if (application.projectUuid) {
        return application.projectUuid === project.uuid;
      }

      if (application.projectId && application.projectId === project.id) {
        return true;
      }

      if (environmentIds.size > 0 && application.environmentId >= 0) {
        return environmentIds.has(application.environmentId);
      }

      return false;
    });
  }

  return {
    project: enrichedProject,
    environments: enrichedProject.environments,
    applications: scopedApplications,
    selectedEnvironment,
  };
}

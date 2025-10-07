import { findProjectResourcesByName } from '../utils/project-search.js';
import { updateApplicationGitBranch } from '../utils/application-update.js';
import type { CoolifyConfigOverrides } from '../config/env.js';
import { canonicalizeRepository, repositoriesMatch } from '../utils/git.js';
import { logger } from '../config/env.js';
import { triggerDeployment } from '../utils/deploy.js';

interface FlagOptions extends CoolifyConfigOverrides {
  projectName: string;
  repository: string;
  branch: string;
  environment: string;
  redeploy: boolean;
  forceRebuild: boolean;
}

function parseFlags(args: string[]): FlagOptions {
  type BooleanFlagKey = 'redeploy' | 'forceRebuild';
  const options: Partial<FlagOptions> = {};
  const booleanMappings: Record<string, BooleanFlagKey> = {
    redeploy: 'redeploy',
    force: 'forceRebuild',
    'force-redeploy': 'forceRebuild',
  };

  for (let index = 0; index < args.length; index += 1) {
    const current = args[index];

    if (!current.startsWith('--')) {
      continue;
    }

    const key = current.slice(2);
    const value = args[index + 1];
    const mappedBooleanKey = booleanMappings[key];

    if (mappedBooleanKey) {
      options[mappedBooleanKey] = true;

      if (!value || value.startsWith('--')) {
        continue;
      }

      const normalizedValue = value.toLowerCase();
      if (['true', '1', 'yes'].includes(normalizedValue)) {
        options[mappedBooleanKey] = true;
        index += 1;
        continue;
      }

      if (['false', '0', 'no'].includes(normalizedValue)) {
        options[mappedBooleanKey] = false;
        index += 1;
        continue;
      }

      continue;
    }

    if (!value || value.startsWith('--')) {
      throw new Error(`La valeur de l'option --${key} est manquante.`);
    }

    switch (key) {
      case 'project':
        options.projectName = value;
        break;
      case 'repository':
        options.repository = value;
        break;
      case 'branch':
        options.branch = value;
        break;
      case 'environment':
        options.environment = value;
        break;
      case 'url':
        options.url = value;
        break;
      case 'token':
        options.token = value;
        break;
      default:
        throw new Error(`Option inconnue : --${key}`);
    }
  }

  if (!options.projectName) {
    throw new Error("L'option --project est requise.");
  }

  if (!options.repository) {
    throw new Error("L'option --repository est requise.");
  }

  if (!options.branch) {
    throw new Error("L'option --branch est requise.");
  }

  if (!options.environment) {
    throw new Error("L'option --environment est requise.");
  }

  return {
    redeploy: false,
    forceRebuild: false,
    ...options,
  } as FlagOptions;
}

export async function handleAppSetBranch(args: string[]): Promise<void> {
  const options = parseFlags(args);
  const canonicalInputRepo = canonicalizeRepository(options.repository);

  logger.debug('[debug] options', {
    project: options.projectName,
    environment: options.environment,
    repositoryRaw: options.repository,
    repositoryCanonical: canonicalInputRepo,
    branch: options.branch,
    redeploy: options.redeploy,
    forceRebuild: options.forceRebuild,
  });

  if (!canonicalInputRepo) {
    throw new Error(
      "Le dépôt fourni n'est pas valide. Format attendu : organisation/nom-du-repo (ex: aidalinfo/frontend-pulse-myit).",
    );
  }

  const projectResources = await findProjectResourcesByName(
    options.projectName,
    options.environment,
    {
      url: options.url,
      token: options.token,
    },
  );

  logger.debug('[debug] projectResources', projectResources?.project?.uuid, projectResources?.applications.length);
  logger.debug('[debug] selectedEnvironment', projectResources?.selectedEnvironment);

  if (!projectResources) {
    throw new Error(`Projet introuvable : ${options.projectName}`);
  }

  const inspectedRepos = projectResources.applications.map((application) => ({
    application: application.name,
    uuid: application.uuid,
    gitRepositoryRaw: application.gitRepository,
    gitRepositoryCanonical: canonicalizeRepository(application.gitRepository),
  }));

  logger.debug('[debug] applications', inspectedRepos);

  const candidates = projectResources.applications.filter((application) =>
    repositoriesMatch(application.gitRepository ?? '', canonicalInputRepo),
  );

  logger.debug('[debug] matchingApplications', candidates.map((app) => app.uuid));

  if (candidates.length === 0) {
    const availableRepos = inspectedRepos
      .map((repo) => `- ${repo.gitRepositoryCanonical || repo.gitRepositoryRaw || '(non défini)'} → ${repo.application}`)
      .join('\n');

    throw new Error(
      `Aucune application ne correspond au dépôt ${canonicalInputRepo} dans le projet ${projectResources.project.name}.\n` +
        (availableRepos ? `Dépôts disponibles :\n${availableRepos}` : 'Aucun dépôt configuré pour les applications du projet.'),
    );
  }

  if (candidates.length > 1) {
    const list = candidates.map((app) => `- ${app.name} (${app.uuid})`).join('\n');
    throw new Error(
      `Plusieurs applications partagent ce dépôt. Merci de préciser en sélectionnant l'UUID.\n${list}`,
    );
  }

  const [application] = candidates;

  await updateApplicationGitBranch(
    application.uuid,
    {
      branch: options.branch,
      repository: canonicalInputRepo,
    },
    {
      url: options.url,
      token: options.token,
    },
  );

  logger.info(
    `Branche mise à jour pour ${application.name} (${application.uuid}) [${projectResources.selectedEnvironment?.name ?? 'env inconnu'}] → ${options.branch}`,
  );

  if (options.redeploy) {
    const deployments = await triggerDeployment(
      {
        resourceUuid: application.uuid,
        force: options.forceRebuild,
      },
      {
        url: options.url,
        token: options.token,
      },
    );

    if (deployments.length === 0) {
      logger.info('Déploiement déclenché, aucun identifiant retourné par l’API.');
    } else {
      deployments.forEach((deployment) => {
        logger.info(
          `Déploiement déclenché pour ${deployment.resource_uuid ?? application.uuid} → ${deployment.deployment_uuid ?? 'uuid indisponible'}${
            options.forceRebuild ? ' (force rebuild)' : ''
          }${deployment.message ? ` (${deployment.message})` : ''}`,
        );
      });
    }
  }
}

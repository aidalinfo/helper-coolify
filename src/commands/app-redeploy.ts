import { findProjectResourcesByName } from '../utils/project-search.js';
import { canonicalizeRepository, repositoriesMatch } from '../utils/git.js';
import type { CoolifyConfigOverrides } from '../config/env.js';
import { logger } from '../config/env.js';
import { triggerDeployment } from '../utils/deploy.js';

interface FlagOptions extends CoolifyConfigOverrides {
  projectName: string;
  environment: string;
  repository: string;
  forceRebuild: boolean;
}

function parseFlags(args: string[]): FlagOptions {
  type BooleanFlagKey = 'forceRebuild';
  const options: Partial<FlagOptions> = {};
  const booleanMappings: Record<string, BooleanFlagKey> = {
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
      case 'environment':
        options.environment = value;
        break;
      case 'repository':
        options.repository = value;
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

  if (!options.environment) {
    throw new Error("L'option --environment est requise.");
  }

  if (!options.repository) {
    throw new Error("L'option --repository est requise.");
  }

  return {
    forceRebuild: false,
    ...options,
  } as FlagOptions;
}

export async function handleAppRedeploy(args: string[]): Promise<void> {
  const options = parseFlags(args);
  const canonicalRepo = canonicalizeRepository(options.repository);

  if (!canonicalRepo) {
    throw new Error(
      "Le dépôt fourni n'est pas valide. Format attendu : organisation/nom-du-repo (ex: aidalinfo/frontend-pulse-myit).",
    );
  }

  logger.debug('[debug] redeploy options', {
    project: options.projectName,
    environment: options.environment,
    repositoryRaw: options.repository,
    repositoryCanonical: canonicalRepo,
    forceRebuild: options.forceRebuild,
  });

  const projectResources = await findProjectResourcesByName(
    options.projectName,
    options.environment,
    {
      url: options.url,
      token: options.token,
    },
  );

  if (!projectResources) {
    throw new Error(`Projet introuvable : ${options.projectName}`);
  }

  const candidates = projectResources.applications.filter((application) =>
    repositoriesMatch(application.gitRepository ?? '', canonicalRepo),
  );

  if (candidates.length === 0) {
    const availableRepos = projectResources.applications
      .map((application) => canonicalizeRepository(application.gitRepository))
      .filter((repo): repo is string => Boolean(repo))
      .map((repo) => `- ${repo}`)
      .join('\n');

    throw new Error(
      `Aucune application ne correspond au dépôt ${canonicalRepo} dans le projet ${projectResources.project.name}.\n` +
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
    logger.info(`Déploiement déclenché pour ${application.name} (${application.uuid}), en attente d'identifiant.`);
    return;
  }

  deployments.forEach((deployment) => {
    logger.info(
      `Déploiement déclenché pour ${application.name} (${application.uuid}) → ${deployment.deployment_uuid ?? 'uuid indisponible'}${
        options.forceRebuild ? ' (force rebuild)' : ''
      }${deployment.message ? ` (${deployment.message})` : ''}`,
    );
  });
}

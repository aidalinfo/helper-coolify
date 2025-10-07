# Helper Coolify CLI

Un CLI minimal pour piloter l'API Coolify : changer la branche Git d'une application, relancer un déploiement, et préparer d'autres automatisations.

## Prérequis

- Node.js 20+
- pnpm 10.15+ (`corepack enable` recommandé)
- Une instance Coolify accessible avec un token API actif

## Variables d'environnement

Exportez ces variables avant d'utiliser le CLI (ou fournissez-les via `--url` / `--token`).

```bash
export COOLIFY_URL="https://coolify.exemple.com/api/v1"
export COOLIFY_TOKEN="token-secret"
# optionnel : pour activer les logs de debug
export LOG_LEVEL=debug
```

## Installation rapide

```bash
pnpm install
pnpm run build
```

## Utilisation via `npx`

Sans installation locale, vous pouvez invoquer le CLI directement depuis GitHub :

```bash
# via HTTPS
LOG_LEVEL=debug npx github:aidalinfo/helper-coolify --help

# via SSH (si votre clé GitHub est configurée)
LOG_LEVEL=debug npx git+ssh://git@github.com/aidalinfo/helper-coolify.git --help
```

Toutes les commandes fonctionnent ensuite de la même façon :

```bash
npx github:aidalinfo/helper-coolify app set-branch \
  --project beta-pulsemyit \
  --environment production \
  --repository aidalinfo/ms-admin-provider \
  --branch cycle-2025-41 \
  --redeploy --force
```

## Commandes principales

### `app set-branch`

Change la branche Git d'une application et, si demandé, redéploie immédiatement.

Paramètres requis :
- `--project <nom>` : nom du projet Coolify
- `--environment <nom>` : environnement cible dans le projet
- `--repository <organisation/repo>` : dépôt Git tel qu'enregistré dans Coolify (ex. `aidalinfo/ms-admin-provider`)
- `--branch <nom>` : nouvelle branche de référence

Options :
- `--redeploy` : déclenche `/deploy?uuid=<app_uuid>` après la mise à jour
- `--force` (ou `--force-redeploy`) : force un rebuild sans cache
- `--url`, `--token` : surchargent respectivement `COOLIFY_URL`, `COOLIFY_TOKEN`

Exemple complet :

```bash
helper-coolify app set-branch \
  --project beta-pulsemyit \
  --environment production \
  --repository aidalinfo/ms-admin-provider \
  --branch cycle-2025-41 \
  --redeploy --force
```

### Autres commandes

Les commandes suivantes servent de base et peuvent être étendues :
- `create application <nom>` : placeholder d'exemple
- (à venir) `app find`, `app update`, `app create` pour automatiser toute la gestion des applications

## Logs

- `LOG_LEVEL=debug` affiche la traçabilité complète (projet trouvé, dépôt détecté, UUID de déploiement…).
- Valeur par défaut : `info` (messages essentiels seulement).

## Développement

```bash
pnpm dev       # lance le CLI en mode développement (tsx)
pnpm run build # compile TypeScript vers dist/
```

## Licence

Licence ISC. Voir `package.json` pour plus de détails.

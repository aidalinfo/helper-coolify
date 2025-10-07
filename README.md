# Helper Coolify CLI

Un CLI minimal pour piloter l'API Coolify : changer la branche Git d'une application, relancer un déploiement, et préparer d'autres automatisations.

## Prérequis

- Node.js 20+
- pnpm 10.15+ (`corepack enable` recommandé)
- Une instance Coolify accessible avec un token API actif

## Variables d'environnement

```bash
export COOLIFY_URL="https://coolify.exemple.com/api/v1"
export COOLIFY_TOKEN="token-secret"
# optionnel : activer les logs de debug
export LOG_LEVEL=debug
```

## Installation locale

```bash
pnpm install
pnpm run build
```

## Utilisation via `npx`

Sans installation :

```bash
LOG_LEVEL=debug npx github:aidalinfo/helper-coolify --help
# ou via SSH
LOG_LEVEL=debug npx git+ssh://git@github.com/aidalinfo/helper-coolify.git --help
```

## Commandes principales

### Changer la branche et redeployer (optionnel)

```bash
helper-coolify app set-branch \
  --project beta-pulsemyit \
  --environment production \
  --repository aidalinfo/ms-admin-provider \
  --branch cycle-2025-41 \
  --redeploy --force
```

- `--redeploy` déclenche `/deploy?uuid=...`
- `--force` force un rebuild sans cache
- `--url`, `--token` permettent de surcharger les variables d'environnement

### Redéployer une application existante

```bash
helper-coolify app redeploy \
  --project beta-pulsemyit \
  --environment production \
  --repository aidalinfo/ms-admin-provider \
  --force
```

Utilisez `--force` uniquement si vous avez besoin de reconstruire sans cache.

## Logs

`LOG_LEVEL=debug` affiche la traçabilité complète (projet trouvé, dépôt détecté, UUID de déploiement). Niveau par défaut : `info`.

## Développement

```bash
pnpm dev       # exécute le CLI via tsx
pnpm run build # compile TypeScript vers dist/
```

## Licence

Licence ISC.

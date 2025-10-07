#!/usr/bin/env node
import 'dotenv/config';
import { handleAppCreate } from './commands/app-create.js';
import { handleAppSetBranch } from './commands/app-set-branch.js';

function printHelp(): void {
  console.log('Helper Coolify CLI');
  console.log('Usage: cli <commande> [options]');
  console.log('');
  console.log('Commandes:');
  console.log('  create application <nom>               Crée une nouvelle application (placeholder).');
  console.log(
    '  app set-branch --project --environment --repository --branch [--redeploy] [--force]   Met à jour la branche git et peut relancer un déploiement.',
  );
}

async function handleAppCommand(args: string[]): Promise<void> {
  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case 'set-branch':
      await handleAppSetBranch(rest);
      break;
    default:
      throw new Error(`Sous-commande inconnue pour app : ${subcommand ?? '(vide)'}`);
  }
}

async function run(): Promise<void> {
  const [, , ...argv] = process.argv;

  if (argv.length === 0) {
    printHelp();
    return;
  }

  const [command, ...rest] = argv;

  try {
    switch (command) {
      case 'create':
        handleAppCreate(rest);
        break;
      case 'app':
        await handleAppCommand(rest);
        break;
      case 'help':
      case '--help':
      case '-h':
        printHelp();
        break;
      default:
        console.error(`Commande inconnue : ${command}`);
        printHelp();
        process.exitCode = 1;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erreur inconnue';
    console.error(message);
    process.exitCode = 1;
  }
}

run();

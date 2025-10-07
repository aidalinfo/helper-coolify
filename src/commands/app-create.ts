interface AppCreateOptions {
  applicationName: string;
}

function parseArguments(args: string[]): AppCreateOptions {
  const [resource, applicationName] = args;

  if (resource !== 'application') {
    throw new Error('Commande invalide : utilisez "create application <nom>".');
  }

  if (!applicationName) {
    throw new Error('Veuillez fournir un nom d\'application.');
  }

  return { applicationName };
}

export function handleAppCreate(args: string[]): void {
  const { applicationName } = parseArguments(args);

  console.log(`Création de l'application : ${applicationName}`);
}

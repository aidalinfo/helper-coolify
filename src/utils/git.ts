export function canonicalizeRepository(value: string | undefined | null): string {
  if (!value) {
    return '';
  }

  let sanitized = value.trim();

  if (!sanitized) {
    return '';
  }

  // Convert SSH syntax (git@host:owner/repo.git) to host/owner/repo
  sanitized = sanitized.replace(/^git@([^:]+):(.*)$/i, (_, host: string, path: string) => `${host}/${path}`);

  // Convert HTTP(S) or SSH URLs to host/path
  sanitized = sanitized.replace(/^(?:ssh|https?):\/\/([^/]+)\/(.*)$/i, (_, host: string, path: string) => `${host}/${path}`);

  // Drop trailing .git and slashes
  sanitized = sanitized.replace(/\.git$/i, '');
  sanitized = sanitized.replace(/\/+$/, '');

  const segments = sanitized.split('/').filter(Boolean);

  if (segments.length === 0) {
    return '';
  }

  // If the first segment looks like a host (contains a dot or colon), remove it
  if (segments[0].includes('.') || segments[0].includes(':')) {
    segments.shift();
  }

  return segments.join('/');
}

export function normalizeRepository(value: string | undefined | null): string {
  return canonicalizeRepository(value).toLowerCase();
}

export function repositoriesMatch(repositoryA: string, repositoryB: string): boolean {
  const normalizedA = normalizeRepository(repositoryA);
  const normalizedB = normalizeRepository(repositoryB);

  if (!normalizedA || !normalizedB) {
    return false;
  }

  return normalizedA === normalizedB;
}

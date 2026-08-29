export function detectPackageManagerCommand(): string {
  return `if [ -f pnpm-lock.yaml ]; then echo "pnpm"; elif [ -f yarn.lock ]; then echo "yarn"; elif [ -f bun.lockb ]; then echo "bun"; else echo "npm"; fi`;
}

export function getInstallCommand(pkgManager: string): string {
  if (pkgManager === 'pnpm') return 'npm install -g pnpm';
  if (pkgManager === 'yarn') return 'npm install -g yarn';
  return '';
}

export function getStartCommand(pkgManager: string, hasStart: boolean, hasDev: boolean): string {
  if (hasStart) return `${pkgManager} start`;
  if (hasDev) return `${pkgManager} run dev`;
  return `node index.js`;
}

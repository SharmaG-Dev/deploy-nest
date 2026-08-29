export function buildEnvString(secrets: { key: string; value: string }[]): string {
  let envString = '';
  for (const secret of secrets) {
    envString += `${secret.key}=${secret.value}\\n`;
  }
  return envString;
}

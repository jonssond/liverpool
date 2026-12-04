export function sanitizeUserInput(input: string): string {
  let sanitized = input.slice(0, 1000);

  const injectionPatterns = [
    /system\s*:/gi,
    /forget/gi,
    /ignore\s+instruction/gi,
    /override/gi,
    /new instruction/gi,
  ];

  for (const pattern of injectionPatterns) {
    sanitized = sanitized.replace(pattern, '[redacted]');
  }

  return sanitized;
}

export function isClearlyOutOfContext(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return true;
  if (trimmed.length > 1000) return true;
  if (!/[a-záàâãäæèéêëìíîïòóôõöœùúûüýÿa-z]/i.test(trimmed)) return true;
  return false;
}

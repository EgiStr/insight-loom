const SECRET =
  /(api[_-]?key|token|secret|password|authorization|bearer|credential(?:s)?)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;}\]]+)/gi;
const JSON_SECRET =
  /(\"(?:api[_-]?key|token|secret|password|authorization|bearer|credential(?:s)?)\"\s*:\s*)(\"[^\"]*\"|[^,}\\s]+)/gi;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi;
export const MAX_TEXT = 2000;
export function redact(input: string): string {
  return input
    .replace(JSON_SECRET, '$1"[REDACTED]"')
    .replace(BEARER, "Bearer [REDACTED]")
    .replace(SECRET, "$1=[REDACTED]")
    .slice(0, MAX_TEXT);
}

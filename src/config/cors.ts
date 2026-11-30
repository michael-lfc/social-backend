// The frontend address(es) allowed to call the API and open the WebSocket.
// Set FRONTEND_URL in .env. Separate several addresses with commas.
export function getAllowedOrigins(): string[] {
  const raw = process.env.FRONTEND_URL ?? 'http://localhost:5173';

  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

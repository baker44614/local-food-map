/** Identifies this app on public directory requests. No credentials are sent. */
export const PUBLIC_FETCH_HEADERS = {
  Accept: "text/html,application/json",
  "User-Agent": "local-food-map/0.1 (+https://github.com/baker44614/local-food-map)",
} as const;

export function isHttpStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

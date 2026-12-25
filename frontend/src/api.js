export function apiFetch(path, options = {}) {
  const { authenticated = true, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);

  headers.set("Accept", "application/json");
  if (fetchOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = localStorage.getItem("access_token");
  if (authenticated && token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`/api${path}`, {
    ...fetchOptions,
    headers,
  });
}

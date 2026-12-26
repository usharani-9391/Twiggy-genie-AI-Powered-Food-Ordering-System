export const AUTH_CHANGE_EVENT = "twiggy:auth-change";

export function notifyAuthChange() {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function clearAuthState() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("currentUser");
  notifyAuthChange();
}

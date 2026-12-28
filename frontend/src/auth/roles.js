export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  USER: 'USER',
});

export function getDefaultRouteForRole(role) {
  return role === ROLES.ADMIN ? '/admin' : '/dashboard';
}

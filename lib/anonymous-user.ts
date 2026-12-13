const ANONYMOUS_USER_KEY = 'healthify-anonymous-user';

export function getAnonymousUserId(): string {
  let userId = localStorage.getItem(ANONYMOUS_USER_KEY);
  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem(ANONYMOUS_USER_KEY, userId);
  }
  return userId;
}

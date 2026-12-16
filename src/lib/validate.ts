/** For optional links that visitors follow. */
export const httpsOnly = (value: unknown) =>
  !value || /^https:\/\/\S+$/.test(String(value)) || 'Use a full link starting with https://'

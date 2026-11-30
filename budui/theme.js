const themes = new Set(['light', 'dark', 'system']);

export function getTheme(element = document.documentElement) {
  const theme = element.getAttribute('data-bu-theme');
  return themes.has(theme) ? theme : 'system';
}

export function setTheme(theme, element = document.documentElement) {
  if (!themes.has(theme)) throw new RangeError('Theme must be light, dark, or system.');
  element.setAttribute('data-bu-theme', theme);
}

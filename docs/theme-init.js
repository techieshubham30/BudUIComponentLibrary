try {
  const theme = localStorage.getItem('budui-docs-theme');
  if (theme === 'light' || theme === 'dark' || theme === 'system') {
    document.documentElement.dataset.buTheme = theme;
  }
} catch {
  // The page still follows the system theme when storage is unavailable.
}

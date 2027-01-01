// Apply the saved panel theme before the first paint, even on the login screen.
const adminTheme = (() => {
  const key = '1flower.admin.theme';
  const root = document.documentElement;
  try {
    if (localStorage.getItem(key) === 'dark') root.dataset.theme = 'dark';
  } catch {} // Storage can be disabled.
  return {
    get dark() { return root.dataset.theme === 'dark' },
    toggle() {
      root.dataset.theme = this.dark ? 'light' : 'dark';
      try { localStorage.setItem(key, root.dataset.theme) } catch {}
    }
  };
})();

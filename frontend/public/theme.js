// Runs before the page is drawn, so a dark page never flashes white. src/lib/theme.ts keeps the choice.
try {
  if (localStorage.getItem('sb-portal-theme') === 'dark') document.documentElement.classList.add('dark')
} catch {
  // Private windows can refuse storage. The page is then light.
}

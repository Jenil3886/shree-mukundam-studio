function editorBase() {
  const configured =
    import.meta.env.VITE_PORTFOLIO_EDITOR_URL ||
    import.meta.env.VITE_PORTFOLIO_URL ||
    (import.meta.env.DEV ? 'http://localhost:5175' : '');
  if (!configured) return;
  try {
    const portfolio = new URL(configured, window.location.origin);
    if (
      !(
        portfolio.protocol === 'https:' ||
        (import.meta.env.DEV && portfolio.protocol === 'http:')
      ) ||
      portfolio.username ||
      portfolio.password ||
      portfolio.search ||
      portfolio.hash
    )
      return;
    if (!portfolio.pathname.endsWith('/')) portfolio.pathname += '/';
    return portfolio;
  } catch {
    return;
  }
}

export function portfolioReturn(
  search: string,
  destination: 'editor' | 'login',
) {
  if (new URLSearchParams(search).get('returnTo') !== 'portfolio') return;
  const portfolio = editorBase();
  if (!portfolio) return;
  return new URL(
    destination === 'editor' ? '?edit=1' : 'studio/login',
    portfolio,
  ).href;
}

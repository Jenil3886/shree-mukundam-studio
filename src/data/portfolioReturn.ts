export function portfolioReturn(
  search: string,
  destination: 'editor' | 'login',
) {
  if (new URLSearchParams(search).get('returnTo') !== 'portfolio') return;
  const configured =
    import.meta.env.VITE_PORTFOLIO_URL ||
    (import.meta.env.DEV ? 'http://localhost:5175' : '');
  if (!configured) return;
  try {
    const portfolio = new URL(configured);
    if (
      !(
        portfolio.protocol === 'https:' ||
        (import.meta.env.DEV && portfolio.protocol === 'http:')
      ) ||
      portfolio.username ||
      portfolio.password
    )
      return;
    return new URL(
      destination === 'editor' ? '/?edit=1' : '/studio/login',
      portfolio.origin,
    ).href;
  } catch {
    return;
  }
}

export const appearanceKey = 'studio-appearance';
export const appearances = ['light', 'dark', 'system'] as const;
export type Appearance = (typeof appearances)[number];

export function currentAppearance(): Appearance {
  const appearance = document.documentElement.dataset.appearance;
  return appearance === 'dark' || appearance === 'system'
    ? appearance
    : 'light';
}

export function setAppearance(appearance: Appearance) {
  document.documentElement.dataset.appearance = appearance;
  try {
    localStorage.setItem(appearanceKey, appearance);
  } catch {
    // The current page still works when the browser denies storage.
  }
}

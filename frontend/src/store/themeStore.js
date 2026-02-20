import { create } from 'zustand';

const THEME_KEY = 'theme-preference';

const getSystemTheme = () => {
  if (typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
};

const getInitialTheme = () => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
    return 'system';
  }
  return 'system';
};

const saveTheme = (theme) => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      console.error('Failed to save theme preference:', e);
    }
  }
};

/** Resolved theme for DOM: either 'light' or 'dark' */
const resolveTheme = (theme) => (theme === 'system' ? getSystemTheme() : theme);

const applyTheme = (theme) => {
  if (typeof window !== 'undefined' && document?.documentElement) {
    const root = document.documentElement;
    const resolved = resolveTheme(theme);
    root.classList.remove('light', 'dark');
    root.classList.add(resolved);
    root.setAttribute('data-theme', theme);
  }
};

let initialTheme = 'system';
if (typeof window !== 'undefined') {
  initialTheme = getInitialTheme();
  applyTheme(initialTheme);
}

export const useThemeStore = create((set, get) => ({
  theme: initialTheme,

  /** Resolved theme for UI (light or dark). Use this for conditional styling. */
  resolvedTheme: resolveTheme(initialTheme),

  setTheme: (theme) => {
    if (theme !== 'light' && theme !== 'dark' && theme !== 'system') return;
    applyTheme(theme);
    saveTheme(theme);
    set({ theme, resolvedTheme: resolveTheme(theme) });
  },

  toggleTheme: () => {
    const current = get().resolvedTheme;
    const next = current === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },

  initializeTheme: () => {
    const theme = getInitialTheme();
    applyTheme(theme);
    set({ theme, resolvedTheme: resolveTheme(theme) });
  },
}));

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const { theme } = useThemeStore.getState();
    if (theme === 'system') {
      applyTheme('system');
      useThemeStore.setState({ resolvedTheme: getSystemTheme() });
    }
  });
}

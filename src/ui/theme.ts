export type Theme = 'light' | 'dark';

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
  addListener?: (listener: () => void) => void;
  removeListener?: (listener: () => void) => void;
}

export interface ThemeEnvironment {
  getThemeAttr: () => string | null;
  setThemeAttr: (theme: Theme) => void;
  matchDarkScheme: () => MediaQueryListLike | null;
}

export function createBrowserThemeEnv(
  doc: Document = document,
  win: Window = window
): ThemeEnvironment {
  return {
    getThemeAttr: () => doc.documentElement.getAttribute('data-theme'),
    setThemeAttr: (theme: Theme) => doc.documentElement.setAttribute('data-theme', theme),
    matchDarkScheme: () =>
      typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-color-scheme: dark)') : null,
  };
}

export function parseThemeAttr(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

export class ThemeController {
  private env: ThemeEnvironment;
  private mql: MediaQueryListLike | null;
  private onChangeCallback: ((theme: Theme) => void) | null = null;
  private handleSystemChange = () => {
    // Only follow system changes when no explicit data-theme is set on <html>
    if (this.getExplicitTheme() !== null) return;
    if (this.onChangeCallback) {
      this.onChangeCallback(this.getActiveTheme());
    }
  };

  constructor(env: ThemeEnvironment = createBrowserThemeEnv()) {
    this.env = env;
    this.mql = this.env.matchDarkScheme();
    if (this.mql) {
      if (typeof this.mql.addEventListener === 'function') {
        this.mql.addEventListener('change', this.handleSystemChange);
      } else if (typeof this.mql.addListener === 'function') {
        this.mql.addListener(this.handleSystemChange);
      }
    }
  }

  getExplicitTheme(): Theme | null {
    return parseThemeAttr(this.env.getThemeAttr());
  }

  getSystemTheme(): Theme {
    return this.mql?.matches ? 'dark' : 'light';
  }

  getActiveTheme(): Theme {
    return this.getExplicitTheme() ?? this.getSystemTheme();
  }

  toggle(): Theme {
    const next: Theme = this.getActiveTheme() === 'dark' ? 'light' : 'dark';
    this.env.setThemeAttr(next);
    return next;
  }

  onSystemThemeChange(cb: (theme: Theme) => void) {
    this.onChangeCallback = cb;
  }

  destroy() {
    if (!this.mql) return;
    if (typeof this.mql.removeEventListener === 'function') {
      this.mql.removeEventListener('change', this.handleSystemChange);
    } else if (typeof this.mql.removeListener === 'function') {
      this.mql.removeListener(this.handleSystemChange);
    }
  }
}

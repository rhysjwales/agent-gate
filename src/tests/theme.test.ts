/// <reference types="vite/client" />
import { describe, it, expect, vi } from 'vitest';
import { MediaQueryListLike, Theme, ThemeController, ThemeEnvironment } from '../ui/theme';

async function readProjectFile(relativePath: string): Promise<string> {
  const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
    readFileSync: (fileUrl: URL, encoding: string) => string;
  };
  return fsMod.readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf-8');
}

function createMockEnv(initialAttr: string | null, initialSystemDark: boolean) {
  let attr: string | null = initialAttr;
  const listeners = new Set<() => void>();
  const mql: MediaQueryListLike = {
    matches: initialSystemDark,
    addEventListener: (_type, fn) => listeners.add(fn),
    removeEventListener: (_type, fn) => listeners.delete(fn),
  };

  const setAttrSpy = vi.fn((next: Theme) => {
    attr = next;
  });

  const env: ThemeEnvironment = {
    getThemeAttr: () => attr,
    setThemeAttr: setAttrSpy,
    matchDarkScheme: () => mql,
  };

  const triggerSystemChange = (dark: boolean) => {
    mql.matches = dark;
    for (const fn of listeners) fn();
  };

  return {
    env,
    getAttr: () => attr,
    setAttrSpy,
    triggerSystemChange,
  };
}

describe('ThemeController behaviour', () => {
  it('starts following system prefers-color-scheme (light) without setting data-theme', () => {
    const mock = createMockEnv(null, false);
    const controller = new ThemeController(mock.env);

    expect(controller.getActiveTheme()).toBe('light');
    expect(mock.getAttr()).toBeNull();
    expect(mock.setAttrSpy).not.toHaveBeenCalled();
  });

  it('starts following system prefers-color-scheme (dark) without setting data-theme', () => {
    const mock = createMockEnv(null, true);
    const controller = new ThemeController(mock.env);

    expect(controller.getActiveTheme()).toBe('dark');
    expect(mock.getAttr()).toBeNull();
    expect(mock.setAttrSpy).not.toHaveBeenCalled();
  });

  it('respects an existing html data-theme attribute over system preference', () => {
    const lightOverride = createMockEnv('light', true);
    const c1 = new ThemeController(lightOverride.env);
    expect(c1.getActiveTheme()).toBe('light');
    expect(lightOverride.setAttrSpy).not.toHaveBeenCalled();

    const darkOverride = createMockEnv('dark', false);
    const c2 = new ThemeController(darkOverride.env);
    expect(c2.getActiveTheme()).toBe('dark');
    expect(darkOverride.setAttrSpy).not.toHaveBeenCalled();
  });

  it('reacts to system preference changes until the visitor clicks the switch', () => {
    const mock = createMockEnv(null, false);
    const controller = new ThemeController(mock.env);
    const onChange = vi.fn();
    controller.onSystemThemeChange(onChange);

    mock.triggerSystemChange(true);
    expect(controller.getActiveTheme()).toBe('dark');
    expect(onChange).toHaveBeenCalledWith('dark');
    expect(mock.getAttr()).toBeNull();

    // Clicking the switch sets data-theme explicitly
    const toggled = controller.toggle();
    expect(toggled).toBe('light');
    expect(mock.getAttr()).toBe('light');
    expect(mock.setAttrSpy).toHaveBeenCalledWith('light');

    // Subsequent system changes do not override the visitor's explicit choice
    onChange.mockClear();
    mock.triggerSystemChange(false);
    mock.triggerSystemChange(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(controller.getActiveTheme()).toBe('light');
  });
});

describe('rhysj.wales theme integration & HTML shell', () => {
  it('preserves the exact CSP meta tag and links /tokens.css with an absolute path', async () => {
    const indexHtml = await readProjectFile('index.html');
    expect(indexHtml).toContain(
      `content="default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';"`
    );
    expect(indexHtml).toContain('<link rel="stylesheet" href="/tokens.css" />');
    expect(indexHtml.indexOf('/tokens.css')).toBeLessThan(indexHtml.indexOf('/src/styles/tokens.css'));
  });

  it('includes the slim site bar links with accessible full names', async () => {
    const indexHtml = await readProjectFile('index.html');
    expect(indexHtml).toContain('href="/"');
    expect(indexHtml).toContain('Rhys Jones');
    expect(indexHtml).toContain('href="/future/"');
    expect(indexHtml).toContain('Where things are heading');
    expect(indexHtml).toContain('aria-label="Where things are heading"');
    expect(indexHtml).toContain('href="/tools/"');
    expect(indexHtml).toContain('Tools');
    expect(indexHtml).toContain('href="https://github.com/rhysjwales/agent-gate"');
    expect(indexHtml).toContain('GitHub');
  });

  it('maps game tokens to all required site variables without overwriting any site variable', async () => {
    const tokensCss = await readProjectFile('src/styles/tokens.css');
    const mainCss = await readProjectFile('src/styles/main.css');

    const siteVars = [
      '--bg',
      '--surface',
      '--surface-deep',
      '--footer-bg',
      '--text',
      '--text-muted',
      '--accent',
      '--accent-hover',
      '--on-accent',
      '--border',
      '--border-control',
      '--focus',
      '--ok',
      '--warn',
      '--danger',
      '--ok-bg',
      '--warn-bg',
      '--danger-bg',
      '--font-display',
      '--font-body',
      '--font-mono',
      '--radius-card',
      '--radius-pill',
    ];

    const combinedCss = `${tokensCss}\n${mainCss}`;
    for (const v of siteVars) {
      const defPattern = new RegExp(`^\\s*${v}\\s*:`, 'm');
      expect(combinedCss).not.toMatch(defPattern);
    }

    const requiredReferencedVars = [
      '--bg',
      '--surface',
      '--surface-deep',
      '--text',
      '--text-muted',
      '--accent',
      '--accent-hover',
      '--on-accent',
      '--border',
      '--border-control',
      '--focus',
      '--ok',
      '--warn',
      '--danger',
      '--font-display',
      '--font-body',
      '--font-mono',
      '--radius-card',
    ];

    for (const v of requiredReferencedVars) {
      expect(tokensCss).toContain(`var(${v},`);
    }

    expect(tokensCss).toContain('@media (prefers-color-scheme: dark)');
    expect(tokensCss).toContain('html[data-theme="light"]');
    expect(tokensCss).toContain('html[data-theme="dark"]');
  });

  it('contains no em dashes or en dashes in HTML, CSS, or README', async () => {
    const indexHtml = await readProjectFile('index.html');
    const tokensCss = await readProjectFile('src/styles/tokens.css');
    const mainCss = await readProjectFile('src/styles/main.css');
    const readmeMd = await readProjectFile('README.md');
    const dashPattern = /[\u2014\u2013]/;
    expect(indexHtml).not.toMatch(dashPattern);
    expect(tokensCss).not.toMatch(dashPattern);
    expect(mainCss).not.toMatch(dashPattern);
    expect(readmeMd).not.toMatch(dashPattern);
  });
});

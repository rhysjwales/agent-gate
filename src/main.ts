import { GameEngine } from './engine/state';
import { App } from './ui/app';

function initSiteLogo() {
  const logoEl = document.querySelector<HTMLElement>('.site-bar-logo');
  if (!logoEl) return;

  const probe = new Image();
  probe.onload = () => {
    logoEl.style.setProperty('-webkit-mask-image', 'url("/logo.svg")');
    logoEl.style.setProperty('mask-image', 'url("/logo.svg")');
    logoEl.classList.add('is-loaded');
  };
  probe.onerror = () => {
    logoEl.classList.remove('is-loaded');
  };
  probe.src = '/logo.svg';
}

document.addEventListener('DOMContentLoaded', () => {
  initSiteLogo();

  const root = document.getElementById('app');
  if (!root) {
    console.error('Root element #app not found');
    return;
  }

  const engine = new GameEngine();
  engine.applyRouteFromSearch(window.location.search);
  const app = new App(engine, root);

  // Keyboard accessibility: number keys 1 to 4 for decisions, 1 to 3 for reason selection
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const keyNum = Number(e.key);
    if (engine.state.screen === 'desk' && keyNum >= 1 && keyNum <= 4) {
      const request = engine.getCurrentRequest();
      if (!request) return;
      const index = keyNum - 1;
      if (index >= 0 && index < request.options.length) {
        e.preventDefault();
        engine.makeDecision(request.options[index].action);
        app.render();
      }
      return;
    }

    if (
      engine.state.screen === 'feedback' &&
      engine.state.lastDecision &&
      !engine.state.lastDecision.reasonPicked &&
      keyNum >= 1 &&
      keyNum <= 3
    ) {
      const request = engine.getCurrentRequest();
      if (!request) return;
      const opt = request.options.find((o) => o.action === engine.state.lastDecision!.action);
      const index = keyNum - 1;
      if (opt && index >= 0 && index < opt.reasonOptions.length) {
        e.preventDefault();
        engine.pickReason(index);
        app.render();
      }
    }
  });
});

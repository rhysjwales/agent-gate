import { GameEngine } from './engine/state';
import { App } from './ui/app';

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('app');
  if (!root) {
    console.error('Root element #app not found');
    return;
  }

  const engine = new GameEngine();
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

import { Ezygrid } from './ezygrid.esm.js';
export { Ezygrid };
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Ezygrid.initAll(), { once: true });
  } else {
    Ezygrid.initAll();
  }
}

'use strict';
const { Ezygrid } = require('./ezygrid.cjs');
exports.Ezygrid = Ezygrid;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Ezygrid.initAll(), { once: true });
  } else {
    Ezygrid.initAll();
  }
}

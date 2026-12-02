(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'), require('./instruments.js'));
  else factory(root.HD.DSP, root.HD.Instruments);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP, Instruments) {
  'use strict';
  return {};
});

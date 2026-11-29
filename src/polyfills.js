// Chrome 57 already has ES2015 built-ins. Ship only the newer APIs we use.
import 'core-js/es/array/flat-map';
import 'core-js/es/string/pad-start';
import 'core-js/es/promise/finally';
import 'core-js/es/object/entries';
import 'core-js/es/object/values';
import 'core-js/actual/global-this';
import 'whatwg-fetch';

if (!Element.prototype.matches) Element.prototype.matches = Element.prototype.webkitMatchesSelector;
if (!Element.prototype.closest) {
  Element.prototype.closest = function (selector) {
    let element = this;
    while (element) {
      if (element.matches(selector)) return element;
      element = element.parentElement;
    }
    return null;
  };
}
if (!NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
if (!Element.prototype.remove) Element.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
if (!Element.prototype.prepend) Element.prototype.prepend = function (node) { this.insertBefore(node, this.firstChild); };
if (!Element.prototype.scrollBy) Element.prototype.scrollBy = function (options) {
  this.scrollTop += options.top || 0;
  this.scrollLeft += options.left || 0;
};
if (!('isConnected' in Node.prototype)) {
  Object.defineProperty(Node.prototype, 'isConnected', { get() { return document.documentElement.contains(this); } });
}

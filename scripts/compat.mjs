import valueParser from 'postcss-value-parser';

export function standaloneText(text) {
  return text.replace(/ha-icon/g, '.aura-icon')
    .replace(/\.bib:has\(\.tvp\) \.sokfalt/g, '.bib.aura-tv .sokfalt');
}

// Rewrite modern CSS in template literals as well as static CSS. Unlike a
// runtime polyfill this also covers popups, inline styles and hidden views.
export function compatibleText(text) {
  text = standaloneText(text)
    .replace(/:where\(\.aura button\)/g, 'button')
    .replace(/:where\(\.aura h1, \.aura h2, \.aura h3, \.aura p\)/g, 'h1, h2, h3, p')
    .replace(/\bdvh\b/g, 'vh')
    .replace(/(\d)dvh/g, '$1vh')
    .replace(/env\(safe-area-inset-[a-z]+,\s*0px\)/g, '0px')
    .replace(/(^|[;{]\s*)inset\s*:\s*([^;}]+)([;}])/g, (whole, prefix, value, end) => {
      if (value.includes('$')) return whole;
      const parts = value.trim().split(/\s+/);
      const [top, right = top, bottom = top, left = right] = parts;
      return `${prefix}top:${top};right:${right};bottom:${bottom};left:${left}${end}`;
    })
    .replace(/(^|[;{]\s*)place-items\s*:\s*([^;}]+)([;}])/g, (_, prefix, value, end) => {
      const [align, justify = align] = value.trim().split(/\s+/);
      return `${prefix}align-items:${align};justify-items:${justify}${end}`;
    })
    .replace(/(^|[;{]\s*)gap\s*:\s*([^;}]+)([;}])/g, (_, prefix, value, end) => `${prefix}grid-gap:${value};gap:${value}${end}`)
    .replace(/\b(width|max-width|height|max-height)\s*:\s*min\((\d+(?:\.\d+)?px),\s*(\d+(?:\.\d+)?(?:vw|vh|%))\)/g,
      (_, property, fixed, fluid) => `${property}:${fixed};${property.startsWith('max-') ? property : 'max-' + property}:${fluid}`)
    .replace(/clamp\(\s*[^,()]+,\s*([^,()]+),\s*[^,()]+\)/g, '$1');

  // color-mix is decorative. Preserve contrast: a translucent background must
  // never become the same solid color as its foreground text.
  if (text.includes('color-mix(')) {
    const parsed = valueParser(text);
    parsed.walk(node => {
      if (node.type !== 'function' || node.value !== 'color-mix' || node.unclosed) return;
      const groups = [];
      let group = [];
      node.nodes.forEach(child => {
        if (child.type === 'div' && child.value === ',') { groups.push(group); group = []; }
        else group.push(child);
      });
      groups.push(group);
      if (groups.length < 3) return;
      const first = valueParser.stringify(groups[1]).trim();
      const second = valueParser.stringify(groups[2]).trim().replace(/\s+\d+(?:\.\d+)?%$/, '');
      const weight = Number(first.match(/\s+(\d+(?:\.\d+)?)%$/)?.[1] || 50);
      let color = first.replace(/\s+\d+(?:\.\d+)?%$/, '');
      if (second === 'transparent') {
        const hex = color.match(/^#([a-f\d]{6})$/i)?.[1];
        const rgb = hex ? [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16)).join(',') : '128,128,128';
        color = `rgba(${rgb},${weight / 100})`;
      } else if (weight < 50) color = second;
      node.type = 'word'; node.value = color; delete node.nodes;
    });
    text = parsed.toString();
  }
  return text;
}

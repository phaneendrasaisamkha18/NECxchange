import { describe, expect, it } from 'vitest';
import { NEC_COLOR_TOKENS } from '../../tailwind.config.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex) {
  const [red, green, blue] = hexToRgb(hex).map((channel) => {
    const scaled = channel / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

describe('NECxchange WCAG AA Colour Token Contrast', () => {
  const backgrounds = [
    ['vellum', NEC_COLOR_TOKENS.vellum],
    ['paper', NEC_COLOR_TOKENS.paper],
    ['white', NEC_COLOR_TOKENS.white],
  ];

  const textTokens = [
    ['ink', NEC_COLOR_TOKENS.ink],
    ['ink-2', NEC_COLOR_TOKENS['ink-2']],
    ['slate', NEC_COLOR_TOKENS.slate],
    ['slate-muted', NEC_COLOR_TOKENS['slate-muted']],
    ['navy', NEC_COLOR_TOKENS.navy.DEFAULT],
    ['navy-hover', NEC_COLOR_TOKENS.navy.hover],
    ['teal', NEC_COLOR_TOKENS.teal],
    ['brass', NEC_COLOR_TOKENS.brass],
    ['emerald', NEC_COLOR_TOKENS.emerald.DEFAULT],
    ['amber', NEC_COLOR_TOKENS.amber.DEFAULT],
    ['crimson', NEC_COLOR_TOKENS.crimson.DEFAULT],
  ];

  it('meets >= 4.5:1 WCAG AA normal-text contrast for all text tokens against vellum, paper, and white', () => {
    for (const [bgName, bgHex] of backgrounds) {
      for (const [fgName, fgHex] of textTokens) {
        const ratio = contrastRatio(fgHex, bgHex);
        expect(
          ratio,
          `Expected ${fgName} (${fgHex}) on ${bgName} (${bgHex}) >= 4.5, got ${ratio.toFixed(2)}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('meets >= 4.5:1 WCAG AA contrast for semantic pill and primary navy button text pairs', () => {
    const semanticPairs = [
      ['white on navy', NEC_COLOR_TOKENS.white, NEC_COLOR_TOKENS.navy.DEFAULT],
      ['white on navy-hover', NEC_COLOR_TOKENS.white, NEC_COLOR_TOKENS.navy.hover],
      ['emerald on emerald-tint', NEC_COLOR_TOKENS.emerald.DEFAULT, NEC_COLOR_TOKENS.emerald.tint],
      ['amber on amber-tint', NEC_COLOR_TOKENS.amber.DEFAULT, NEC_COLOR_TOKENS.amber.tint],
      ['crimson on crimson-tint', NEC_COLOR_TOKENS.crimson.DEFAULT, NEC_COLOR_TOKENS.crimson.tint],
      ['white on emerald', NEC_COLOR_TOKENS.white, NEC_COLOR_TOKENS.emerald.DEFAULT],
      ['white on amber', NEC_COLOR_TOKENS.white, NEC_COLOR_TOKENS.amber.DEFAULT],
      ['white on crimson', NEC_COLOR_TOKENS.white, NEC_COLOR_TOKENS.crimson.DEFAULT],
    ];

    for (const [label, fg, bg] of semanticPairs) {
      const ratio = contrastRatio(fg, bg);
      expect(ratio, `Expected ${label} >= 4.5, got ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it('meets >= 3.0:1 WCAG AA non-text contrast for interactive UI borders and teal focus ring against vellum, paper, and white', () => {
    const uiTokens = [
      ['focus ring teal', NEC_COLOR_TOKENS.teal],
      ['input border slate-muted', NEC_COLOR_TOKENS['slate-muted']],
      ['hover border navy', NEC_COLOR_TOKENS.navy.DEFAULT],
      ['hover border ink-2', NEC_COLOR_TOKENS['ink-2']],
      ['semantic border emerald', NEC_COLOR_TOKENS.emerald.DEFAULT],
      ['semantic border amber', NEC_COLOR_TOKENS.amber.DEFAULT],
      ['semantic border crimson', NEC_COLOR_TOKENS.crimson.DEFAULT],
    ];

    for (const [bgName, bgHex] of backgrounds) {
      for (const [uiName, uiHex] of uiTokens) {
        const ratio = contrastRatio(uiHex, bgHex);
        expect(
          ratio,
          `Expected ${uiName} (${uiHex}) on ${bgName} (${bgHex}) >= 3.0, got ${ratio.toFixed(2)}`
        ).toBeGreaterThanOrEqual(3.0);
      }
    }
  });
});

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
    ['canvas', NEC_COLOR_TOKENS.canvas],
    ['card', NEC_COLOR_TOKENS.card],
  ];

  const textTokens = [
    ['ink', NEC_COLOR_TOKENS.ink],
    ['ink-soft', NEC_COLOR_TOKENS['ink-soft']],
    ['muted', NEC_COLOR_TOKENS.muted],
    ['accent-text', NEC_COLOR_TOKENS['accent-text']],
    ['navy', NEC_COLOR_TOKENS.navy.DEFAULT],
    ['navy-hover', NEC_COLOR_TOKENS.navy.hover],
    ['emerald', NEC_COLOR_TOKENS.emerald.DEFAULT],
    ['amber', NEC_COLOR_TOKENS.amber.DEFAULT],
    ['crimson', NEC_COLOR_TOKENS.crimson.DEFAULT],
  ];

  it('meets >= 4.5:1 WCAG AA normal-text contrast for all text tokens against canvas and card', () => {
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

  it('meets >= 4.5:1 WCAG AA contrast for semantic pill and primary button text pairs', () => {
    const semanticPairs = [
      ['card on ink', NEC_COLOR_TOKENS.card, NEC_COLOR_TOKENS.ink],
      ['card on navy-hover', NEC_COLOR_TOKENS.card, NEC_COLOR_TOKENS.navy.hover],
      [
        'accent-text on emerald-tint',
        NEC_COLOR_TOKENS['accent-text'],
        NEC_COLOR_TOKENS.emerald.tint,
      ],
      ['amber on amber-tint', NEC_COLOR_TOKENS.amber.DEFAULT, NEC_COLOR_TOKENS.amber.tint],
      ['crimson on crimson-tint', NEC_COLOR_TOKENS.crimson.DEFAULT, NEC_COLOR_TOKENS.crimson.tint],
      ['card on emerald', NEC_COLOR_TOKENS.card, NEC_COLOR_TOKENS.emerald.DEFAULT],
      ['card on amber', NEC_COLOR_TOKENS.card, NEC_COLOR_TOKENS.amber.DEFAULT],
      ['card on crimson', NEC_COLOR_TOKENS.card, NEC_COLOR_TOKENS.crimson.DEFAULT],
    ];

    for (const [label, fg, bg] of semanticPairs) {
      const ratio = contrastRatio(fg, bg);
      expect(ratio, `Expected ${label} >= 4.5, got ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it('meets >= 3.0:1 WCAG AA non-text contrast for borders, focus rings, and large wordmark accent-fill without #10B981', () => {
    expect(JSON.stringify(NEC_COLOR_TOKENS).toUpperCase()).not.toContain('#10B981');
    const uiTokens = [
      ['accent-fill', NEC_COLOR_TOKENS['accent-fill']],
      ['accent-text focus ring', NEC_COLOR_TOKENS['accent-text']],
      ['input border muted', NEC_COLOR_TOKENS.muted],
      ['hover border ink', NEC_COLOR_TOKENS.ink],
      ['semantic border emerald', NEC_COLOR_TOKENS.emerald.DEFAULT],
      ['semantic border amber', NEC_COLOR_TOKENS.amber.DEFAULT],
      ['semantic border crimson', NEC_COLOR_TOKENS.crimson.DEFAULT],
    ];

    for (const [bgName, bgHex] of backgrounds) {
      for (const [uiName, uiHex] of uiTokens) {
        const ratio = contrastRatio(uiHex, bgHex);
        expect(
          ratio,
          `Expected UI token ${uiName} (${uiHex}) on ${bgName} (${bgHex}) >= 3.0, got ${ratio.toFixed(2)}`
        ).toBeGreaterThanOrEqual(3.0);
      }
    }
  });
});

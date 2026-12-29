import { expect, test } from 'vitest';
import { hexToOklab, hexToRgb, mixHex } from '../src/core/colour';

test('reads hex colours', () => {
  expect(hexToRgb('#0A3463')).toEqual([10, 52, 99]);
  expect(() => hexToRgb('red')).toThrow();
});

test('OKLab matches published reference values', () => {
  const near = (hex: string, expected: number[]) =>
    hexToOklab(hex).forEach((v, i) => expect(v).toBeCloseTo(expected[i], 3));
  near('#FFFFFF', [1, 0, 0]);
  near('#000000', [0, 0, 0]);
  near('#FF0000', [0.62796, 0.22486, 0.12585]);
  near('#0000FF', [0.45201, -0.03246, -0.31153]);
});

test('mixes colours in linear light', () => {
  expect(mixHex('#FFFFFF', '#000000', 0.5)).toBe('#bcbcbc');
  expect(mixHex('#0A3463', '#C91A09', 1)).toBe('#0a3463');
});

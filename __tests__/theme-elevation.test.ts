import { elevation, lightPalette, darkPalette, typography } from '@/constants/tokens';
import { getThemeColors } from '@/theme/colors';

describe('theme elevation and editorial tokens', () => {
  it('exposes soft elevation with opacity at or below 0.08 in light mode', () => {
    expect(elevation.soft.shadowOpacity).toBeLessThanOrEqual(0.08);
    expect(elevation.raised.shadowOpacity).toBeLessThanOrEqual(0.08);
  });

  it('uses warm peach-cream canvas in light mode and warm charcoal in dark mode', () => {
    expect(lightPalette.surface.canvas).toBe('#F6E9DE');
    expect(darkPalette.surface.canvas).not.toBe('#000000');
    expect(getThemeColors('light').canvas).toBe('#F6E9DE');
    expect(getThemeColors('dark').canvas).toBe('#1C1914');
  });

  it('uses Fraunces for display titles and Nunito for body UI text', () => {
    expect(typography.display.fontFamily).toContain('Fraunces');
    expect(typography.title1.fontFamily).toContain('Fraunces');
    expect(typography.body.fontFamily).toContain('Nunito');
    expect(typography.caption.fontFamily).toContain('Nunito');
  });

  it('includes elevated surface and hairline on theme colors', () => {
    const light = getThemeColors('light');
    const dark = getThemeColors('dark');
    expect(light.elevated).toBeTruthy();
    expect(dark.elevated).toBeTruthy();
    expect(light.elevation.soft.shadowRadius).toBeGreaterThan(0);
    expect(dark.elevation.soft.shadowOpacity).toBeGreaterThan(light.elevation.soft.shadowOpacity);
  });
});

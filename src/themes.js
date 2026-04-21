const hsl = (h, s = 100, l = 55) => `hsl(${((h % 360) + 360) % 360} ${s}% ${l}%)`;

export const THEMES = {
  cyberpunk: {
    primary:   (_, t) => `hsl(300 100% ${55 + Math.sin(t / 300) * 8}%)`,
    secondary: (_, t) => `hsl(180 100% ${55 + Math.cos(t / 300) * 8}%)`,
    accent:    () => '#ffffff',
  },
  rainbow: {
    primary:   (i, t) => hsl(t / 20 + i * 45),
    secondary: (i, t) => hsl(t / 20 + i * 45 + 180),
    accent:    (i, t) => hsl(t / 20 + i * 45 + 90),
  },
  lava: {
    primary:   (_, t) => `hsl(${15 + Math.sin(t / 400) * 10} 100% 55%)`,
    secondary: (_, t) => `hsl(${45 + Math.sin(t / 500) * 10} 100% 60%)`,
    accent:    () => '#fff2b3',
  },
  ocean: {
    primary:   (_, t) => `hsl(${195 + Math.sin(t / 600) * 12} 100% 55%)`,
    secondary: (_, t) => `hsl(${160 + Math.cos(t / 600) * 12} 100% 55%)`,
    accent:    () => '#c9fff0',
  },
  galaxy: {
    primary:   (_, t) => `hsl(${280 + Math.sin(t / 500) * 15} 90% 60%)`,
    secondary: (_, t) => `hsl(${320 + Math.cos(t / 500) * 15} 95% 65%)`,
    accent:    () => '#e0d4ff',
  },
};

export function getTheme(name) {
  return THEMES[name] || THEMES.cyberpunk;
}

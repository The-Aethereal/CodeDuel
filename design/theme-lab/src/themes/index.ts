export const THEMES = {
  apparatus: { icons: 'regular' },
  enamel: { icons: 'bold' },
  overprint: { icons: 'fill' },
  treatise: { icons: 'light' },
  grandstand: { icons: 'bold' },
  undertone: { icons: 'regular' },
} as const;
export type ThemeId = keyof typeof THEMES;

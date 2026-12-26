import { defineConfig } from '@twind/core';
import presetAutoprefix from '@twind/preset-autoprefix';
import presetTailwind from '@twind/preset-tailwind';
import * as colors from 'twind/colors';

export default defineConfig({
  hash: false,
  presets: [presetAutoprefix(), presetTailwind()],
  theme: {
    colors: {
      black: colors.black,
      blue: { ...colors.blue, 100: "var(--inga-accent-soft)", 400: "var(--inga-accent)", 500: "var(--inga-accent)", 600: "var(--inga-accent)" },
      red: colors.red,
      green: { DEFAULT: "var(--inga-impact)", 100: "var(--inga-impact-soft)", 500: "var(--inga-impact)", 600: "var(--inga-impact)" },
      gray: { ...colors.trueGray, 100: "var(--inga-hover)", 200: "var(--inga-divider)", 300: "var(--inga-border)", 400: "var(--inga-edge)", 500: "var(--inga-muted)", 700: "var(--inga-text)", 900: "var(--inga-text)" },
      white: "var(--inga-surface)",
    },
  },
});

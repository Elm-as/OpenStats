import type { Config } from 'tailwindcss';

/**
 * Palette héritée de l'application OpenStats.
 *
 * Le site et le logiciel doivent se ressembler : un visiteur qui télécharge
 * après avoir vu la vitrine ne doit pas avoir l'impression d'ouvrir un autre
 * produit. Les valeurs sont reprises telles quelles de `frontend/tailwind.config.js`.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#0c0f1a',
          50: '#f0f1f5',
          100: '#d8dbe6',
          200: '#b1b7cd',
          300: '#8a93b4',
          400: '#636f9b',
          500: '#3f4b7a',
          600: '#2a3260',
          700: '#1a2044',
          800: '#111630',
          900: '#0c0f1a',
          950: '#070912',
        },
        // Encre bleue du logo et de l'application (accent #8ea3ff en sombre, #2c49b8 en clair).
        accent: {
          50: '#eef1ff',
          100: '#dfe5ff',
          200: '#c4cfff',
          300: '#a9b9ff',
          400: '#8ea3ff',
          500: '#6f87f5',
          600: '#4d68dc',
          700: '#2c49b8',
          800: '#22398f',
          900: '#1a2b6b',
        },
        secondary: {
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;

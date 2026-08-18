import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{tsx,ts,jsx,js}'],
  theme: {
    extend: {
      colors: {
        primary: 'hsl(210, 100%, 55%)', // vibrant blue
        accent: 'hsl(170, 80%, 60%)', // teal accent
        glass: 'rgba(255,255,255,0.1)',
        background: '#0a0a0a',
        surface: '#141414',
      },
      backdropBlur: {
        xs: '2px',
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        neon: '0 0 10px var(--tw-color-primary), 0 0 20px var(--tw-color-primary)',
      },
    },
  },
  plugins: [],
};

export default config;

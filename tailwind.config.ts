import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0B0E17', 900: '#080A11', 800: '#0B0E17', 700: '#10141F' },
        card: { DEFAULT: '#141928', hi: '#1B2133', line: '#262D44' },
        gold: { DEFAULT: '#FBBF24', soft: '#FDE68A', deep: '#D97706' },
        nebula: { DEFAULT: '#818CF8', soft: '#C7D2FE', deep: '#4F46E5' },
        coral: { DEFAULT: '#FB7185', soft: '#FECDD3' },
        mint: { DEFAULT: '#34D399', soft: '#A7F3D0' },
        haze: '#94A3B8',
      },
      fontFamily: {
        brand: ['"Dancing Script Variable"', 'cursive'],
        display: ['"Fraunces Variable"', '"Iowan Old Style"', '"Palatino Linotype"', 'Palatino', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans Variable"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', '"SF Mono"', 'Menlo', 'Consolas', 'monospace'],
      },
      keyframes: {
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-8px)' },
          '40%': { transform: 'translateX(7px)' },
          '60%': { transform: 'translateX(-5px)' },
          '80%': { transform: 'translateX(3px)' },
        },
        shakeAlt: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-8px)' },
          '40%': { transform: 'translateX(7px)' },
          '60%': { transform: 'translateX(-5px)' },
          '80%': { transform: 'translateX(3px)' },
        },
        rise: {
          '0%': { transform: 'translateY(24px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        sheet: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        fade: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        pulseRing: {
          '0%': { transform: 'scale(0.9)', opacity: '0.8' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        flicker: {
          '0%,100%': { transform: 'scale(1) rotate(0deg)' },
          '50%': { transform: 'scale(1.08) rotate(-3deg)' },
        },
        pop: {
          '0%': { transform: 'scale(1)' },
          '40%': { transform: 'scale(1.25)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        shake: 'shake 0.45s ease-in-out',
        shakeAlt: 'shakeAlt 0.45s ease-in-out',
        rise: 'rise 0.5s cubic-bezier(0.2,0.8,0.2,1) both',
        sheet: 'sheet 0.38s cubic-bezier(0.2,0.9,0.25,1) both',
        fade: 'fade 0.3s ease-out both',
        pulseRing: 'pulseRing 1.8s ease-out infinite',
        flicker: 'flicker 1.6s ease-in-out infinite',
        pop: 'pop 0.4s ease-out',
      },
    },
  },
  plugins: [],
};
export default config;

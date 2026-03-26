/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bee: {
          green: {
            dark: '#2d6a4f',
            DEFAULT: '#40916c',
            light: '#52b788',
            lighter: '#74c69d',
            lightest: '#b7e4c7',
            pale: '#d8f3dc',
          },
          gold: {
            DEFAULT: '#ffd166',
            dark: '#e6b84d',
            light: '#ffe08a',
            pale: '#fff3cd',
          },
          bg: '#f8f9fa',
          card: '#ffffff',
          text: '#1a1a2e',
          muted: '#6b7280',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};

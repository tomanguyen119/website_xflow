/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cobalt: { DEFAULT: '#0B3D91', 50: '#EEF3FC', 100: '#D9E4F8', 200: '#B3C9F1', 300: '#7FA2E3', 400: '#4B7BD4', 500: '#1F56B8', 600: '#0B3D91', 700: '#0A3277', 800: '#08275C', 900: '#061C42' },
        cyan: { DEFAULT: '#00C2FF', 50: '#E6F9FF', 100: '#CCF3FF', 300: '#66DAFF', 400: '#33CEFF', 500: '#00C2FF', 600: '#00A3D9', 700: '#0083AF' },
        violet: { DEFAULT: '#8B5CF6', 50: '#F4F0FF', 100: '#E9E1FE', 300: '#BBA0FA', 400: '#A47EF8', 500: '#8B5CF6', 600: '#7342E8', 700: '#5B2FC7' },
        navy: { DEFAULT: '#07152F', 800: '#0B1D3F', 700: '#102850', 600: '#1A3561' },
        surface: '#F5F8FF',
        ink: { DEFAULT: '#07152F', soft: '#33415C', muted: '#5B6B8C', faint: '#8A97B1' },
        line: '#E3E9F7',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Montserrat Variable"', 'Montserrat', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(7,21,47,0.04), 0 8px 24px -12px rgba(11,61,145,0.18)',
        lift: '0 2px 4px rgba(7,21,47,0.04), 0 24px 48px -20px rgba(11,61,145,0.35)',
        glow: '0 0 0 1px rgba(0,194,255,0.25), 0 20px 60px -20px rgba(0,194,255,0.45)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(110deg, #0B3D91 0%, #00C2FF 55%, #8B5CF6 100%)',
        'brand-gradient-soft': 'linear-gradient(110deg, rgba(11,61,145,0.08), rgba(0,194,255,0.08) 55%, rgba(139,92,246,0.08))',
        'hero-dark': 'radial-gradient(1200px 600px at 80% -10%, rgba(139,92,246,0.35), transparent 60%), radial-gradient(900px 500px at 10% 110%, rgba(0,194,255,0.22), transparent 60%), linear-gradient(180deg, #07152F 0%, #0A1E45 100%)',
      },
      maxWidth: { site: '1240px' },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'none' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        dash: { to: { strokeDashoffset: '-40' } },
        pulse2: { '0%,100%': { opacity: '0.5' }, '50%': { opacity: '1' } },
      },
      animation: {
        'fade-up': 'fade-up .7s cubic-bezier(.2,.7,.2,1) both',
        float: 'float 6s ease-in-out infinite',
        dash: 'dash 1.6s linear infinite',
        pulse2: 'pulse2 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

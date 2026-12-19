/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand board: Navy #0B1F4B (primary) · Blue #2563EB (technology) · Cyan #06B6D4 (AI) · Violet #8B5CF6 (creative)
        // cobalt = primary navy (DEFAULT/600, darker 700–900) with blue tints for accents (50–500).
        cobalt: { DEFAULT: '#0B1F4B', 50: '#EEF3FE', 100: '#DCE6FD', 200: '#BBCEFA', 300: '#8FB0F6', 400: '#5B8AF0', 500: '#2563EB', 600: '#0B1F4B', 700: '#081738', 800: '#06122C', 900: '#040C1F' },
        cyan: { DEFAULT: '#06B6D4', 50: '#ECFEFF', 100: '#CFFAFE', 300: '#67E8F9', 400: '#22D3EE', 500: '#06B6D4', 600: '#0891B2', 700: '#0E7490' },
        violet: { DEFAULT: '#8B5CF6', 50: '#F4F0FF', 100: '#E9E1FE', 300: '#BBA0FA', 400: '#A47EF8', 500: '#8B5CF6', 600: '#7342E8', 700: '#5B2FC7' },
        navy: { DEFAULT: '#0B1F4B', 900: '#060F29', 800: '#081739', 700: '#0F2A5E', 600: '#163672' },
        surface: '#F4F7FD',
        ink: { DEFAULT: '#0B1F4B', soft: '#33415C', muted: '#5B6B8C', faint: '#66738F' },
        line: '#E3E9F7',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Montserrat Variable"', 'Montserrat', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(11,31,75,0.04), 0 8px 24px -12px rgba(11,31,75,0.20)',
        lift: '0 2px 4px rgba(11,31,75,0.05), 0 24px 48px -20px rgba(11,31,75,0.38)',
        glow: '0 0 0 1px rgba(6,182,212,0.25), 0 20px 60px -20px rgba(37,99,235,0.45)',
      },
      backgroundImage: {
        // Navy → blue: backgrounds that carry white text (buttons, cards). AI gradient (blue → cyan): logo "AI", accents.
        'brand-gradient': 'linear-gradient(110deg, #0B1F4B 0%, #163A8C 55%, #2563EB 100%)',
        'ai-gradient': 'linear-gradient(100deg, #2563EB 0%, #06B6D4 100%)',
        'brand-gradient-soft': 'linear-gradient(110deg, rgba(37,99,235,0.08), rgba(6,182,212,0.08))',
        'hero-dark': 'radial-gradient(1100px 560px at 85% -10%, rgba(37,99,235,0.38), transparent 60%), radial-gradient(800px 460px at 5% 110%, rgba(6,182,212,0.16), transparent 60%), linear-gradient(180deg, #0B1F4B 0%, #081739 100%)',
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

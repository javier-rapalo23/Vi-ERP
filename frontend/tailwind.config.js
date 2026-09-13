/** @type {import('tailwindcss').Config} */

// Los colores se resuelven desde CSS variables (definidas en src/app/index.css)
// para que el modo oscuro se resuelva en el token y no en cada clase `dark:`.
const v = (name) => `rgb(var(${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // --- Monocromo cálido: superficies ---
        canvas: v('--canvas'),
        surface: v('--surface'),
        'surface-2': v('--surface-2'),
        'surface-3': v('--surface-3'),

        // --- Líneas estructurales (regla: 1px solid) ---
        line: v('--line'),
        'line-strong': v('--line-strong'),

        // --- Texto ---
        ink: v('--ink'),
        'ink-2': v('--ink-2'),
        muted: v('--muted'),
        faint: v('--faint'),

        // --- Único acento cromático (verde Vixo desaturado) ---
        accent: {
          DEFAULT: v('--accent'),
          soft: v('--accent-soft'),
          line: v('--accent-line'),
        },

        /**
         * PUENTE DE COMPATIBILIDAD — en proceso de retiro.
         * Las 24 páginas aún no migradas (inventario, compras, ventas,
         * mantenimientos) siguen usando clases `vixo-*`. La escala se mantiene
         * para que no pierdan el color, pero retonalizada al verde salvia
         * desaturado del sistema editorial en lugar del #22C55E original.
         * Al migrar cada página a los tokens semánticos, eliminar este bloque.
         */
        vixo: {
          50: '#F5F8F4',
          100: '#E8F0E7',
          200: '#CFDFCD',
          300: '#AFC8AC',
          400: '#8AAC87',
          500: '#628F5F',
          600: '#4A7347',
          700: '#3A5B38',
          800: '#2F482D',
          900: '#273B26',
          950: '#131F13',
          DEFAULT: '#628F5F',
        },

        // --- Pastels semánticos: solo para tags, alertas y badges ---
        pale: {
          'red-bg': v('--pale-red-bg'),
          'red-fg': v('--pale-red-fg'),
          'blue-bg': v('--pale-blue-bg'),
          'blue-fg': v('--pale-blue-fg'),
          'green-bg': v('--pale-green-bg'),
          'green-fg': v('--pale-green-fg'),
          'yellow-bg': v('--pale-yellow-bg'),
          'yellow-fg': v('--pale-yellow-fg'),
        },
      },

      fontFamily: {
        sans: ['Geist', 'SF Pro Display', 'Helvetica Neue', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Lyon Text', 'Iowan Old Style', 'Georgia', 'serif'],
        mono: ['Geist Mono', 'SF Mono', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },

      fontSize: {
        // Display editorial: tracking negativo, line-height ajustado
        'display': ['2.75rem', { lineHeight: '1.08', letterSpacing: '-0.03em' }],
        'title': ['1.75rem', { lineHeight: '1.15', letterSpacing: '-0.022em' }],
        'heading': ['1.125rem', { lineHeight: '1.3', letterSpacing: '-0.012em' }],
        // Etiquetas en versalitas con tracking abierto
        'label': ['0.6875rem', { lineHeight: '1.1', letterSpacing: '0.06em' }],
      },

      borderRadius: {
        // Radios nítidos: nada de pill en contenedores o botones primarios
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '12px',
        '2xl': '12px',
        '3xl': '12px',
      },

      boxShadow: {
        // Ultra difusas, opacidad < 0.05. No existe `shadow-md/lg/xl` pesado.
        none: 'none',
        DEFAULT: '0 1px 2px rgba(17, 17, 17, 0.03)',
        sm: '0 1px 2px rgba(17, 17, 17, 0.03)',
        md: '0 2px 8px rgba(17, 17, 17, 0.04)',
        lift: '0 2px 8px rgba(17, 17, 17, 0.04)',
        lg: '0 4px 16px rgba(17, 17, 17, 0.05)',
        xl: '0 8px 32px rgba(17, 17, 17, 0.05)',
        '2xl': '0 8px 32px rgba(17, 17, 17, 0.05)',
        overlay: '0 12px 40px rgba(17, 17, 17, 0.05)',
      },

      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.98)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },

      animation: {
        // cubic-bezier(0.16, 1, 0.3, 1) — entrada suave, sin rebote
        'fade-up': 'fade-up 600ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fade-in 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'scale-in': 'scale-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        shimmer: 'shimmer 1.6s infinite',
      },

      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  corePlugins: {
    rtl: true, // Enable RTL support
  },
  theme: {
    extend: {
      colors: {
        brand: {
          gold:     "var(--amber)",
          dark:     "var(--text-primary)",
          light:    "var(--cream)",
          surface:  "#FFFFFF",
          gray:     "var(--text-secondary)",
          border:   "var(--border)",
        },
        status: {
          success: "var(--success)",
          warning: "var(--warning)",
          error:   "var(--danger)",
          info:    "var(--info)",
        },
      },
      fontFamily: {
        serif:  ["'Sora'", "sans-serif"],
        sans:   ["'Plus Jakarta Sans'", "sans-serif"],
        mono:   ["'JetBrains Mono'", "monospace"],
      },
      borderRadius: {
        lg: "18px",
      },
      boxShadow: {
        subtle: "0 4px 24px rgba(30,20,10,0.06)",
        md:     "0 8px 32px rgba(30,20,10,0.12)",
      },
    },
  },
  plugins: [],
};

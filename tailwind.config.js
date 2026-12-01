/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  darkMode: "class",
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "var(--color-background)",
        foreground: "var(--color-foreground)",
        card: "var(--color-card)",
        "card-strong": "var(--color-card-strong)",
        border: "var(--color-border)",
        primary: "var(--color-primary)",
        "primary-soft": "var(--color-primary-soft)",
        accent: "var(--color-accent)",
        destructive: "var(--color-destructive)",
        success: "var(--color-success)",
        muted: "var(--color-muted)",
        "muted-foreground": "var(--color-muted-foreground)",
        sand: "var(--color-sand)",
        terminal: "var(--color-terminal)",
      },
      fontFamily: {
        mono: ["SpaceMono"],
        display: ["SpaceMono"],
      },
    },
  },
  plugins: [],
};

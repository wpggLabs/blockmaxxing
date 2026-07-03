import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["build/**", "artifacts/**", "node_modules/**", "test-results/**", "docs/**"]
  },
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }]
    }
  },
  {
    // node:test's `test()` returns a promise by design; not a floating-promise bug.
    files: ["**/tests/**"],
    rules: { "@typescript-eslint/no-floating-promises": "off" }
  }
);

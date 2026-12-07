import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/**"] },
  js.configs.recommended,
  {
    files: ["*.js", "tests/*.cjs"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
  },
  {
    files: ["MMM-ArtReference.js", "public/*.js"],
    languageOptions: { sourceType: "script", globals: globals.browser },
  },
];

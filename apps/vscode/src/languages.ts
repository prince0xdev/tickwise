import { words } from '@tickwise/core';

const NAMES: Record<string, string> = words({
  typescript: 'TypeScript', typescriptreact: 'TypeScript', javascript: 'JavaScript', javascriptreact: 'JavaScript', php: 'PHP', python: 'Python', css: 'CSS', scss: 'SCSS',
  html: 'HTML', json: 'JSON', jsonc: 'JSON', yaml: 'YAML', markdown: 'Markdown', sql: 'SQL', csharp: 'C#', cpp: 'C++', go: 'Go', rust: 'Rust', shellscript: 'Shell', blade: 'Blade', vue: 'Vue', plaintext: 'Texte',
});
export const languageName = (id: string) => NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

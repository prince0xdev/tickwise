/** Une modification de document, sans dépendre de VS Code. */
export interface Change { text: string; removedLines: number; startLine: number }
export interface LineCount { human: number; unknown: number }

/**
 * Compte les lignes modifiées, par origine.
 * Une insertion trop grosse pour une frappe est « inconnue » : collage, complétion, agent ou mise en forme.
 * L'extension n'attribue jamais une ligne à l'IA. Le texte est lu ici puis oublié.
 */
export class LineCounter {
  #touched = new Map<string, Set<number>>();
  #unknown = new Map<string, number>();

  add(path: string, changes: readonly Change[], options: { external: boolean; undo: boolean }): void {
    if (!changes.length || options.undo) return;
    const sameEverywhere = changes.every((change) => change.text === changes[0]!.text);
    for (const change of changes) {
      const added = change.text.split('\n').length;
      if (options.external || !sameEverywhere || !looksTyped(change.text)) {
        this.#unknown.set(path, (this.#unknown.get(path) ?? 0) + Math.max(added, change.removedLines + 1));
      } else {
        const lines = this.#touched.get(path) ?? new Set();
        lines.add(change.startLine);
        if (added > 1) lines.add(change.startLine + added - 1);
        this.#touched.set(path, lines);
      }
    }
  }

  /** Rend le compte d'un fichier et repart de zéro. */
  take(path: string): LineCount {
    const count = { human: this.#touched.get(path)?.size ?? 0, unknown: this.#unknown.get(path) ?? 0 };
    this.#touched.delete(path);
    this.#unknown.delete(path);
    return count;
  }
}

/** Une frappe : quelques caractères, un mot complété, ou un retour à la ligne avec son retrait. */
export function looksTyped(text: string): boolean {
  const content = text.trim();
  if (text.includes('\n')) return content.length <= 2;
  return content.length < 12 || !/\s/.test(content) && content.length <= 40;
}

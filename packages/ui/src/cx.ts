/** Join class names, dropping falsy entries. Keeps conditional Tailwind
 *  strings readable without pulling in a dependency. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

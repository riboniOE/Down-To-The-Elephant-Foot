/** A short name for a text that does not change as long as the text does not (FNV-1a). */
export function fnv(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
/** The name under which the recording of a line is kept. */
export const voiceKey = (who: string, text: string): string => fnv(`${who}|${text}`);

/**
 * The board's rule: the building is "the Hall", short for the Montague Common Hall. Its rooms
 * ("the main hall", "dining hall") and "a historic hall" stay lowercase.
 */
export const capitalizeHall = (text: string): string =>
  text
    .replace(/\b([Tt]he |[Oo]ur (?:old )?)hall\b/g, '$1Hall')
    .replace(/\bhall calendar\b/g, 'Hall calendar')

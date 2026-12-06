/**
 * Uppercases only the first character of each word while leaving all other
 * characters untouched (preserving existing uppercase acronyms like HSR, BTM, JP, NRI).
 */
export function capitalizeEachWord(str: string): string {
    return str.replace(/(^|[\s(/,]+)([^\s(/,])/g, (_, prefix: string, firstChar: string) => {
        return `${prefix}${firstChar.toUpperCase()}`;
    });
}

/**
 * Trims surrounding whitespace, collapses repeated spaces, and capitalizes
 * the first character of each word without altering other characters.
 */
export function normalizeResidentialArea(str: string): string {
    if (!str.trim()) return '';
    return capitalizeEachWord(str.trim().replace(/\s+/g, ' '));
}

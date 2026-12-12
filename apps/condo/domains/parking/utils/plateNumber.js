/**
 * License plate helpers. Mongolian plates look like "1234 УБА" (4 digits + 3 Cyrillic letters),
 * but foreign and old plates exist too, so we only check the allowed alphabet and length.
 *
 * Cameras and people often type Cyrillic letters with Latin look-alikes (1234YBA instead of 1234УБА),
 * so look-alikes are converted to Cyrillic. Hutuch Parking normalizes plates the same way,
 * so both systems compare plates equally.
 */
const LATIN_TO_CYRILLIC = {
    A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', Y: 'У',
}
const PLATE_NUMBER_REGEXP = /^[0-9A-ZА-ЯЁӨҮ]{3,12}$/u

function normalizePlateNumber (value) {
    if (typeof value !== 'string') return value
    return value
        .toLocaleUpperCase('mn-MN')
        .normalize('NFC')
        .replace(/[\s\-_.·]/g, '')
        .replace(/[ABCEHKMOPTXY]/g, (letter) => LATIN_TO_CYRILLIC[letter])
}

function isValidPlateNumber (value) {
    return typeof value === 'string' && PLATE_NUMBER_REGEXP.test(value)
}

module.exports = {
    normalizePlateNumber,
    isValidPlateNumber,
}

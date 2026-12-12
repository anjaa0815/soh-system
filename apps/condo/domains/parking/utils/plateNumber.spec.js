const { normalizePlateNumber, isValidPlateNumber } = require('./plateNumber')

describe('plateNumber', () => {
    test.each([
        ['1234 уба', '1234УБА'],
        [' 1234-УБА ', '1234УБА'],
        ['12-34 өүа', '1234ӨҮА'],
        ['ab 123', 'АВ123'],
        ['1234 yba', '1234УВА'],
        ['GD 4567', 'GD4567'],
    ])('normalizes %p to %p', (input, expected) => {
        expect(normalizePlateNumber(input)).toEqual(expected)
        expect(isValidPlateNumber(normalizePlateNumber(input))).toBe(true)
    })

    test.each(['', '12', '1234УБА!', '1234567890123', null, undefined])('rejects %p', (input) => {
        expect(isValidPlateNumber(normalizePlateNumber(input))).toBe(false)
    })
})

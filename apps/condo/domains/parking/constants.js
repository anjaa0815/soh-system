// NOTE: this file is used on the client side too, so it must not require server modules
const BAD_USER_INPUT = 'BAD_USER_INPUT'

/**
 * How many active (not deleted) vehicles one unit (apartment) can have registered.
 * Residents park for free within this limit; the parking system (Hutuch) whitelists these plates.
 */
const MAX_VEHICLES_PER_UNIT = 2

/**
 * Value for WebhookSubscription.fields (model: "Vehicle"), which Hutuch Parking expects.
 * See domains/parking/README.md
 */
const HUTUCH_WEBHOOK_FIELDS = '{ id unitName unitType plateNumber brand validUntil deletedAt updatedAt property { id address } contact { name phone } }'

const ERRORS = {
    WRONG_PROPERTY_ORGANIZATION: {
        code: BAD_USER_INPUT,
        type: 'WRONG_PROPERTY_ORGANIZATION',
        message: 'Property organization must be same with vehicle organization',
        messageForUser: 'api.parking.vehicle.WRONG_PROPERTY_ORGANIZATION',
        variable: ['data', 'property'],
    },
    WRONG_CONTACT: {
        code: BAD_USER_INPUT,
        type: 'WRONG_CONTACT',
        message: 'Contact must belong to the same organization and property as the vehicle',
        messageForUser: 'api.parking.vehicle.WRONG_CONTACT',
        variable: ['data', 'contact'],
    },
    INVALID_PLATE_NUMBER: {
        code: BAD_USER_INPUT,
        type: 'INVALID_PLATE_NUMBER',
        message: 'Plate number should contain 3-12 letters or digits',
        messageForUser: 'api.parking.vehicle.INVALID_PLATE_NUMBER',
        variable: ['data', 'plateNumber'],
    },
    EMPTY_UNIT_NAME: {
        code: BAD_USER_INPUT,
        type: 'EMPTY_UNIT_NAME',
        message: 'Unit name should not be empty',
        messageForUser: 'api.parking.vehicle.EMPTY_UNIT_NAME',
        variable: ['data', 'unitName'],
    },
    TOO_MANY_VEHICLES_PER_UNIT: {
        code: BAD_USER_INPUT,
        type: 'TOO_MANY_VEHICLES_PER_UNIT',
        message: 'One unit can have at most {max} vehicles',
        messageForUser: 'api.parking.vehicle.TOO_MANY_VEHICLES_PER_UNIT',
        messageInterpolation: { max: MAX_VEHICLES_PER_UNIT },
    },
}

module.exports = {
    MAX_VEHICLES_PER_UNIT,
    HUTUCH_WEBHOOK_FIELDS,
    ERRORS,
}

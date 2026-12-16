/**
 * Connects this SÖKh (condo) server to Hutuch Parking in one go: residents' vehicles are sent
 * to the Hutuch Cloud webhook and become free passes at the parking gate.
 *
 * Creates (or reuses on re-run) the "Hutuch Parking" B2BApp, its access right set, a service user,
 * a B2BAppContext for every organization, the Webhook and the Vehicle WebhookSubscription.
 *
 * Usage (from apps/condo):
 *   node bin/setup-hutuch-webhook.js <webhook url from the Hutuch dashboard> [organizationId ...]
 * Without organization ids every organization is connected.
 * Running it again with a new url only updates the webhook url.
 */
const path = require('path')
const crypto = require('crypto')

const { prepareKeystoneExpressApp } = require('@open-condo/keystone/prepareKeystoneApp')
const { Webhook, WebhookSubscription } = require('@open-condo/webhooks/schema/utils/serverSchema')

const { B2BApp, B2BAppAccessRightSet, B2BAppAccessRight, B2BAppContext } = require('@condo/domains/miniapp/utils/serverSchema')
const { Organization } = require('@condo/domains/organization/utils/serverSchema')
const { HUTUCH_WEBHOOK_FIELDS } = require('@condo/domains/parking/constants')
const { User } = require('@condo/domains/user/utils/serverSchema')

const APP_NAME = 'Hutuch Parking'
const SERVICE_EMAIL = 'hutuch-parking@service.local'
const RIGHTS = { canReadVehicles: true, canReadProperties: true, canReadContacts: true, canReadOrganizations: true }
const DV_SENDER = { dv: 1, sender: { dv: 1, fingerprint: 'setup-hutuch-webhook' } }

async function main ([url, ...orgIds]) {
    if (!url || !/^https?:\/\/.+\/api\/integrations\/soh\/v1\/vehicles\/.+/.test(url)) {
        throw new Error('use: setup-hutuch-webhook <https://<name>.<domain>/api/integrations/soh/v1/vehicles/<token>> [organizationId ...]')
    }
    const { keystone: context } = await prepareKeystoneExpressApp(path.resolve('./index.js'), { excludeApps: ['NextApp', 'AdminUIApp'] })

    let app = await B2BApp.getOne(context, { name: APP_NAME, deletedAt: null })
    if (!app) {
        app = await B2BApp.create(context, { ...DV_SENDER, name: APP_NAME, developer: 'Hutuch', isHidden: true })
        console.log(`B2BApp created: ${app.id}`)
    } else console.log(`B2BApp exists: ${app.id}`)

    let rightSet = await B2BAppAccessRightSet.getOne(context, { app: { id: app.id }, type: 'GLOBAL', deletedAt: null })
    if (!rightSet) {
        rightSet = await B2BAppAccessRightSet.create(context, {
            ...DV_SENDER, app: { connect: { id: app.id } }, type: 'GLOBAL', name: 'Hutuch Parking: vehicles', ...RIGHTS,
        })
        console.log(`Access right set created: ${rightSet.id}`)
    } else {
        await B2BAppAccessRightSet.update(context, rightSet.id, { ...DV_SENDER, ...RIGHTS })
        console.log(`Access right set exists: ${rightSet.id}`)
    }

    let user = await User.getOne(context, { email: SERVICE_EMAIL, type: 'service', deletedAt: null })
    if (!user) {
        user = await User.create(context, {
            ...DV_SENDER, name: APP_NAME, email: SERVICE_EMAIL, type: 'service',
            password: crypto.randomBytes(24).toString('base64url'),
        })
        console.log(`Service user created: ${user.id}`)
    } else console.log(`Service user exists: ${user.id}`)

    const right = await B2BAppAccessRight.getOne(context, { user: { id: user.id }, app: { id: app.id }, deletedAt: null }, 'id accessRightSet { id }')
    if (!right) {
        await B2BAppAccessRight.create(context, {
            ...DV_SENDER, user: { connect: { id: user.id } }, app: { connect: { id: app.id } },
            accessRightSet: { connect: { id: rightSet.id } },
        })
        console.log('Service user linked to the app')
    } else if (!right.accessRightSet || right.accessRightSet.id !== rightSet.id) {
        await B2BAppAccessRight.update(context, right.id, { ...DV_SENDER, accessRightSet: { connect: { id: rightSet.id } } })
    }

    const orgs = orgIds.length
        ? await Organization.getAll(context, { id_in: orgIds, deletedAt: null }, 'id name')
        : await Organization.getAll(context, { deletedAt: null }, 'id name')
    if (!orgs.length) console.log('!!! No organization found: create the SÖKh organization first, then run this again')
    for (const org of orgs) {
        const ctx = await B2BAppContext.getOne(context, { app: { id: app.id }, organization: { id: org.id }, deletedAt: null }, 'id status')
        if (!ctx) {
            await B2BAppContext.create(context, {
                ...DV_SENDER, app: { connect: { id: app.id } }, organization: { connect: { id: org.id } }, status: 'Finished',
            })
        } else if (ctx.status !== 'Finished') {
            await B2BAppContext.update(context, ctx.id, { ...DV_SENDER, status: 'Finished' })
        }
        console.log(`Organization connected: ${org.name} (${org.id})`)
    }

    let webhook = await Webhook.getOne(context, { user: { id: user.id }, deletedAt: null }, 'id url')
    if (!webhook) {
        webhook = await Webhook.create(context, { ...DV_SENDER, name: APP_NAME, url, user: { connect: { id: user.id } } })
        console.log(`Webhook created: ${webhook.id}`)
    } else if (webhook.url !== url) {
        await Webhook.update(context, webhook.id, { ...DV_SENDER, url })
        console.log(`Webhook url updated: ${webhook.id}`)
    } else console.log(`Webhook exists: ${webhook.id}`)

    const sub = await WebhookSubscription.getOne(context, { webhook: { id: webhook.id }, model: 'Vehicle', deletedAt: null })
    if (!sub) {
        // syncedAt in the past: every existing vehicle is sent on the first run
        await WebhookSubscription.create(context, {
            ...DV_SENDER, webhook: { connect: { id: webhook.id } }, model: 'Vehicle', fields: HUTUCH_WEBHOOK_FIELDS,
            filters: {}, syncedAt: '2020-01-01T00:00:00.000Z', syncedAmount: 0,
        })
        console.log('Vehicle subscription created: all vehicles will be sent')
    } else {
        await WebhookSubscription.update(context, sub.id, { ...DV_SENDER, fields: HUTUCH_WEBHOOK_FIELDS, syncedAt: '2020-01-01T00:00:00.000Z' })
        console.log('Vehicle subscription exists: all vehicles will be sent again')
    }

    console.log('Done. Vehicles are sent on the next vehicle change; to send now, edit any vehicle on the /parking page.')
}

main(process.argv.slice(2)).then(
    () => process.exit(),
    (error) => {
        console.error(error)
        process.exit(1)
    },
)

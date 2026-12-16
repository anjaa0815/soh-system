import { Vehicle as VehicleType } from '@app/condo/schema'
import { Col, Form, Row } from 'antd'
import dayjs, { Dayjs } from 'dayjs'
import React, { useCallback, useEffect, useMemo, useState } from 'react'

import { useIntl } from '@open-condo/next/intl'
import { useOrganization } from '@open-condo/next/organization'
import { Button, Modal, Select, Space } from '@open-condo/ui'

import Input from '@condo/domains/common/components/antd/Input'
import DatePicker from '@condo/domains/common/components/Pickers/DatePicker'
import { useMutationErrorHandler } from '@condo/domains/common/hooks/useMutationErrorHandler'
import { Contact } from '@condo/domains/contact/utils/clientSchema'
import { MAX_VEHICLES_PER_UNIT } from '@condo/domains/parking/constants'
import { Vehicle } from '@condo/domains/parking/utils/clientSchema'
import { Property } from '@condo/domains/property/utils/clientSchema'


type VehicleFormValues = {
    property: string
    unitName: string
    plateNumber: string
    brand?: string
    contact?: string
    validUntil?: Dayjs
    note?: string
}

type VehicleModalProps = {
    // null — creating a new vehicle
    vehicle: VehicleType | null
    open: boolean
    onClose: () => void
    onSaved: () => Promise<unknown>
}

const FULL_WIDTH = { width: '100%' }

// Server errors are shown under the related form field
const ERROR_TO_FIELD = {
    INVALID_PLATE_NUMBER: 'plateNumber',
    TOO_MANY_VEHICLES_PER_UNIT: 'unitName',
    EMPTY_UNIT_NAME: 'unitName',
    WRONG_PROPERTY_ORGANIZATION: 'property',
    WRONG_CONTACT: 'contact',
    vehicle_unique_organization_and_plate_number: 'plateNumber',
}

export const VehicleModal: React.FC<VehicleModalProps> = ({ vehicle, open, onClose, onSaved }) => {
    const intl = useIntl()
    const CreateTitle = intl.formatMessage({ id: 'pages.condo.parking.vehicle.create' })
    const UpdateTitle = intl.formatMessage({ id: 'pages.condo.parking.vehicle.update' })
    const PropertyLabel = intl.formatMessage({ id: 'pages.condo.parking.field.property' })
    const UnitLabel = intl.formatMessage({ id: 'pages.condo.parking.field.unitName' })
    const PlateLabel = intl.formatMessage({ id: 'pages.condo.parking.field.plateNumber' })
    const BrandLabel = intl.formatMessage({ id: 'pages.condo.parking.field.brand' })
    const ContactLabel = intl.formatMessage({ id: 'pages.condo.parking.field.contact' })
    const ValidUntilLabel = intl.formatMessage({ id: 'pages.condo.parking.field.validUntil' })
    const NoteLabel = intl.formatMessage({ id: 'pages.condo.parking.field.note' })
    const RequiredMessage = intl.formatMessage({ id: 'FieldIsRequired' })
    const UnitHint = intl.formatMessage({ id: 'pages.condo.parking.field.unitName.hint' }, { max: MAX_VEHICLES_PER_UNIT })
    const PlateHint = intl.formatMessage({ id: 'pages.condo.parking.field.plateNumber.hint' })
    const ValidUntilHint = intl.formatMessage({ id: 'pages.condo.parking.field.validUntil.hint' })
    const SaveMessage = intl.formatMessage({ id: 'Save' })
    const CancelMessage = intl.formatMessage({ id: 'Cancel' })
    const DuplicatePlateMessage = intl.formatMessage({ id: 'pages.condo.parking.error.duplicatePlate' })

    const { organization } = useOrganization()
    const [form] = Form.useForm<VehicleFormValues>()
    const [saving, setSaving] = useState(false)

    const createAction = Vehicle.useCreate({ organization: { connect: { id: organization?.id } } })
    const updateAction = Vehicle.useUpdate({})
    const handleError = useMutationErrorHandler<VehicleFormValues>({
        form,
        typeToFieldMapping: ERROR_TO_FIELD,
        constraintToMessageMapping: { vehicle_unique_organization_and_plate_number: DuplicatePlateMessage },
    })

    const { objs: properties, loading: propertiesLoading } = Property.useAllObjects({
        where: { organization: { id: organization?.id } },
    }, { skip: !open || !organization?.id })
    const propertyOptions = useMemo(() => properties.map(property => ({
        label: property.address || property.name,
        value: property.id,
    })), [properties])

    const selectedProperty = Form.useWatch('property', form)
    const selectedUnit = Form.useWatch('unitName', form)
    const { objs: contacts } = Contact.useObjects({
        where: { organization: { id: organization?.id }, property: { id: selectedProperty } },
        first: 300,
    }, { skip: !open || !selectedProperty })
    const contactOptions = useMemo(() => {
        const unit = (selectedUnit || '').trim()
        // Residents of the selected unit go first
        const sorted = [...contacts].sort((a, b) => Number(b.unitName === unit) - Number(a.unitName === unit))
        return sorted.map(contact => ({
            label: [contact.name, contact.unitName && `${contact.unitName}`, contact.phone].filter(Boolean).join(' · '),
            value: contact.id,
        }))
    }, [contacts, selectedUnit])

    const singlePropertyId = properties.length === 1 ? properties[0].id : null

    useEffect(() => {
        if (!open) return
        form.resetFields()
        if (vehicle) {
            form.setFieldsValue({
                property: vehicle.property?.id,
                unitName: vehicle.unitName,
                plateNumber: vehicle.plateNumber,
                brand: vehicle.brand || undefined,
                contact: vehicle.contact?.id,
                validUntil: vehicle.validUntil ? dayjs(vehicle.validUntil) : undefined,
                note: vehicle.note || undefined,
            })
        } else if (singlePropertyId) {
            form.setFieldsValue({ property: singlePropertyId })
        }
    }, [open, vehicle, singlePropertyId, form])

    // Another property has other residents, so the chosen owner is reset
    const handleValuesChange = useCallback((changed: Partial<VehicleFormValues>) => {
        if ('property' in changed) form.setFieldsValue({ contact: undefined })
    }, [form])

    const handleFinish = useCallback(async (values: VehicleFormValues) => {
        const data = {
            unitName: values.unitName,
            plateNumber: values.plateNumber,
            brand: values.brand || null,
            note: values.note || null,
            validUntil: values.validUntil ? values.validUntil.endOf('day').toISOString() : null,
            property: { connect: { id: values.property } },
            contact: values.contact
                ? { connect: { id: values.contact } }
                : (vehicle?.contact ? { disconnectAll: true } : undefined),
        }
        setSaving(true)
        try {
            if (vehicle) {
                await updateAction(data, vehicle)
            } else {
                await createAction(data)
            }
            await onSaved()
            onClose()
        } catch (error) {
            handleError(error)
        } finally {
            setSaving(false)
        }
    }, [vehicle, updateAction, createAction, onSaved, onClose, handleError])

    return (
        <Modal
            open={open}
            onCancel={onClose}
            title={vehicle ? UpdateTitle : CreateTitle}
            footer={(
                <Space size={16} direction='horizontal'>
                    <Button type='secondary' onClick={onClose}>{CancelMessage}</Button>
                    <Button type='primary' loading={saving} onClick={() => form.submit()} id='vehicle-save'>{SaveMessage}</Button>
                </Space>
            )}
        >
            <Form form={form} layout='vertical' onFinish={handleFinish} onValuesChange={handleValuesChange} requiredMark={false}>
                <Row gutter={[16, 0]}>
                    <Col span={24}>
                        <Form.Item name='property' label={PropertyLabel} rules={[{ required: true, message: RequiredMessage }]}>
                            <Select
                                options={propertyOptions}
                                loading={propertiesLoading}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name='unitName' label={UnitLabel} extra={UnitHint} rules={[{ required: true, whitespace: true, message: RequiredMessage }]}>
                            <Input />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name='plateNumber' label={PlateLabel} extra={PlateHint} rules={[{ required: true, whitespace: true, message: RequiredMessage }]}>
                            <Input placeholder='1234 УБА' />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name='brand' label={BrandLabel}>
                            <Input placeholder='Toyota Prius' />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name='validUntil' label={ValidUntilLabel} extra={ValidUntilHint}>
                            <DatePicker style={FULL_WIDTH} format='YYYY-MM-DD' />
                        </Form.Item>
                    </Col>
                    <Col span={24}>
                        <Form.Item name='contact' label={ContactLabel}>
                            <Select
                                options={contactOptions}
                                disabled={!selectedProperty}
                                allowClear
                            />
                        </Form.Item>
                    </Col>
                    <Col span={24}>
                        <Form.Item name='note' label={NoteLabel}>
                            <Input />
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
        </Modal>
    )
}

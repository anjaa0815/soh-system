import { SortVehiclesBy, Vehicle as VehicleType } from '@app/condo/schema'
import { Col, notification, Row, Table } from 'antd'
import dayjs from 'dayjs'
import Head from 'next/head'
import React, { useCallback, useMemo, useState } from 'react'

import { Search } from '@open-condo/icons'
import { useIntl } from '@open-condo/next/intl'
import { useOrganization } from '@open-condo/next/organization'
import { Button, Modal, Space, Tag, Typography } from '@open-condo/ui'
import { colors } from '@open-condo/ui/colors'

import Input from '@condo/domains/common/components/antd/Input'
import { PageHeader, PageWrapper } from '@condo/domains/common/components/containers/BaseLayout'
import { TablePageContent } from '@condo/domains/common/components/containers/BaseLayout/BaseLayout'
import { PageComponentType } from '@condo/domains/common/types'
import { VehiclesReadPermissionRequired } from '@condo/domains/parking/components/PageAccess'
import { VehicleModal } from '@condo/domains/parking/components/VehicleModal'
import { MAX_VEHICLES_PER_UNIT } from '@condo/domains/parking/constants'
import { Vehicle } from '@condo/domains/parking/utils/clientSchema'
import { normalizePlateNumber } from '@condo/domains/parking/utils/plateNumber'


const PAGE_SIZE = 30
const SEARCH_STYLE = { maxWidth: 400 }

function matches (vehicle: VehicleType, query: string): boolean {
    if (!query) return true
    const lower = query.toLowerCase()
    const plate = normalizePlateNumber(query)
    return (plate && vehicle.plateNumber?.includes(plate))
        || [vehicle.unitName, vehicle.brand, vehicle.contact?.name, vehicle.contact?.phone, vehicle.property?.address]
            .some(value => value && value.toLowerCase().includes(lower))
}

const ParkingPage: PageComponentType = () => {
    const intl = useIntl()
    const PageTitle = intl.formatMessage({ id: 'pages.condo.parking.title' })
    const PageDescription = intl.formatMessage({ id: 'pages.condo.parking.description' }, { max: MAX_VEHICLES_PER_UNIT })
    const AddLabel = intl.formatMessage({ id: 'pages.condo.parking.vehicle.create' })
    const SearchPlaceholder = intl.formatMessage({ id: 'pages.condo.parking.search' })
    const EmptyMessage = intl.formatMessage({ id: 'pages.condo.parking.empty' })
    const PlateLabel = intl.formatMessage({ id: 'pages.condo.parking.field.plateNumber' })
    const PropertyLabel = intl.formatMessage({ id: 'pages.condo.parking.field.property' })
    const UnitLabel = intl.formatMessage({ id: 'pages.condo.parking.field.unitName' })
    const ContactLabel = intl.formatMessage({ id: 'pages.condo.parking.field.contact' })
    const BrandLabel = intl.formatMessage({ id: 'pages.condo.parking.field.brand' })
    const ValidUntilLabel = intl.formatMessage({ id: 'pages.condo.parking.field.validUntil' })
    const NoLimitLabel = intl.formatMessage({ id: 'pages.condo.parking.noLimit' })
    const ExpiredLabel = intl.formatMessage({ id: 'pages.condo.parking.expired' })
    const EditLabel = intl.formatMessage({ id: 'Edit' })
    const DeleteLabel = intl.formatMessage({ id: 'Delete' })
    const CancelLabel = intl.formatMessage({ id: 'Cancel' })
    const DeleteTitle = intl.formatMessage({ id: 'pages.condo.parking.delete.title' })
    const DeleteMessage = intl.formatMessage({ id: 'pages.condo.parking.delete.message' })
    const DeletedMessage = intl.formatMessage({ id: 'pages.condo.parking.delete.done' })

    const { organization, role } = useOrganization()
    const canManage = Boolean(role?.canManageContacts)

    const { objs: vehicles, loading, refetch } = Vehicle.useAllObjects({
        where: { organization: { id: organization?.id } },
        sortBy: [SortVehiclesBy.CreatedAtDesc],
    }, { skip: !organization?.id })
    const softDeleteAction = Vehicle.useSoftDelete()

    const [search, setSearch] = useState('')
    const [modalOpen, setModalOpen] = useState(false)
    const [editing, setEditing] = useState<VehicleType | null>(null)
    const [deleting, setDeleting] = useState<VehicleType | null>(null)

    const filtered = useMemo(() => vehicles.filter(vehicle => matches(vehicle, search.trim())), [vehicles, search])

    const openCreate = useCallback(() => { setEditing(null); setModalOpen(true) }, [])
    const openEdit = useCallback((vehicle: VehicleType) => { setEditing(vehicle); setModalOpen(true) }, [])
    const closeModal = useCallback(() => setModalOpen(false), [])

    const confirmDelete = useCallback(async () => {
        if (!deleting) return
        await softDeleteAction(deleting)
        setDeleting(null)
        await refetch()
        notification.success({ message: DeletedMessage })
    }, [deleting, softDeleteAction, refetch, DeletedMessage])

    const columns = useMemo(() => [
        {
            title: PlateLabel, dataIndex: 'plateNumber', key: 'plateNumber',
            render: (plate: string) => <Typography.Text strong>{plate}</Typography.Text>,
        },
        {
            title: PropertyLabel, key: 'property',
            render: (_, vehicle: VehicleType) => vehicle.property?.address,
        },
        { title: UnitLabel, dataIndex: 'unitName', key: 'unitName' },
        {
            title: ContactLabel, key: 'contact',
            render: (_, vehicle: VehicleType) => vehicle.contact ? (
                <Space size={0} direction='vertical'>
                    <Typography.Text>{vehicle.contact.name}</Typography.Text>
                    <Typography.Text type='secondary' size='small'>{vehicle.contact.phone}</Typography.Text>
                </Space>
            ) : '—',
        },
        { title: BrandLabel, dataIndex: 'brand', key: 'brand', render: (brand: string) => brand || '—' },
        {
            title: ValidUntilLabel, dataIndex: 'validUntil', key: 'validUntil',
            render: (validUntil: string) => {
                if (!validUntil) return <Typography.Text type='secondary'>{NoLimitLabel}</Typography.Text>
                const date = dayjs(validUntil)
                return date.isBefore(dayjs())
                    ? <Tag textColor={colors.red[5]} bgColor={colors.red[1]}>{`${ExpiredLabel} ${date.format('YYYY-MM-DD')}`}</Tag>
                    : date.format('YYYY-MM-DD')
            },
        },
        ...(canManage ? [{
            key: 'actions', width: 220,
            render: (_, vehicle: VehicleType) => (
                <Space size={8} direction='horizontal'>
                    <Button type='secondary' size='medium' onClick={() => openEdit(vehicle)}>{EditLabel}</Button>
                    <Button type='secondary' size='medium' danger onClick={() => setDeleting(vehicle)}>{DeleteLabel}</Button>
                </Space>
            ),
        }] : []),
    ], [PlateLabel, PropertyLabel, UnitLabel, ContactLabel, BrandLabel, ValidUntilLabel, NoLimitLabel, ExpiredLabel, canManage, EditLabel, DeleteLabel, openEdit])

    return (
        <>
            <Head>
                <title>{PageTitle}</title>
            </Head>
            <PageWrapper>
                <PageHeader title={<Typography.Title>{PageTitle}</Typography.Title>} />
                <TablePageContent>
                    <Row gutter={[0, 24]}>
                        <Col span={24}>
                            <Typography.Paragraph type='secondary'>{PageDescription}</Typography.Paragraph>
                        </Col>
                        <Col span={24}>
                            <Row justify='space-between' gutter={[16, 16]}>
                                <Col xs={24} md={12}>
                                    <Input
                                        id='vehicle-search'
                                        style={SEARCH_STYLE}
                                        placeholder={SearchPlaceholder}
                                        value={search}
                                        onChange={(event) => setSearch(event.target.value)}
                                        allowClear
                                        suffix={<Search size='medium' color={colors.gray[7]} />}
                                    />
                                </Col>
                                {canManage && (
                                    <Col>
                                        <Button type='primary' onClick={openCreate} id='vehicle-add'>{AddLabel}</Button>
                                    </Col>
                                )}
                            </Row>
                        </Col>
                        <Col span={24}>
                            <Table
                                rowKey='id'
                                loading={loading}
                                dataSource={filtered}
                                columns={columns}
                                pagination={{ pageSize: PAGE_SIZE, hideOnSinglePage: true, showSizeChanger: false }}
                                locale={{ emptyText: EmptyMessage }}
                                scroll={{ x: true }}
                            />
                        </Col>
                    </Row>
                </TablePageContent>
            </PageWrapper>
            {canManage && (
                <VehicleModal
                    open={modalOpen}
                    vehicle={editing}
                    onClose={closeModal}
                    onSaved={refetch}
                />
            )}
            <Modal
                open={Boolean(deleting)}
                onCancel={() => setDeleting(null)}
                title={DeleteTitle}
                footer={(
                    <Space size={16} direction='horizontal'>
                        <Button type='secondary' onClick={() => setDeleting(null)}>{CancelLabel}</Button>
                        <Button type='primary' danger onClick={confirmDelete} id='vehicle-delete-confirm'>{DeleteLabel}</Button>
                    </Space>
                )}
            >
                <Typography.Text>{DeleteMessage} {deleting?.plateNumber}</Typography.Text>
            </Modal>
        </>
    )
}

ParkingPage.requiredAccess = VehiclesReadPermissionRequired

export default ParkingPage

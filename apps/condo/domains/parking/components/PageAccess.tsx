import { PermissionsRequired } from '@condo/domains/organization/components/OrganizationRequired'

// Vehicles are a part of resident contact data, so the same permissions are used
export const VehiclesReadPermissionRequired = ({ children }) => <PermissionsRequired permissionKeys={['canReadContacts']} children={children} />

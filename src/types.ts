export type GroupKind = 'Microsoft 365' | 'Security'

export type ResourceKind = 'Team' | 'SharePoint site' | 'Administrative unit'

export interface GeneratorConfig {
  themeId: 'star-wars'
  domain: string
  seed: string
  userCount: number
  groupCount: number
  m365Percentage: number
  teamCount: number
  adminUnitCount: number
  includeSites: boolean
}

export interface TenantUser {
  localId: string
  displayName: string
  givenName: string
  surname: string
  userPrincipalName: string
  mailNickname: string
  password: string
  accountEnabled: boolean
  jobTitle: string
  department: string
  companyName: string
  officeLocation: string
  city: string
  state: string
  country: string
  usageLocation: string
  postalCode: string
  streetAddress: string
  preferredLanguage: string
  employeeId: string
  employeeType: string
  businessPhones: string[]
  mobilePhone: string
  managerLocalId?: string
}

export interface TenantGroup {
  localId: string
  displayName: string
  description: string
  mailNickname: string
  kind: GroupKind
  visibility?: 'Private' | 'Public'
  mailEnabled: boolean
  securityEnabled: boolean
  groupTypes: string[]
  ownerLocalId: string
  memberLocalIds: string[]
}

export interface TenantResource {
  localId: string
  kind: ResourceKind
  displayName: string
  description: string
  linkedGroupLocalId?: string
  memberLocalIds: string[]
}

export interface TenantPlan {
  id: string
  generatedAt: string
  themeName: string
  config: GeneratorConfig
  users: TenantUser[]
  groups: TenantGroup[]
  resources: TenantResource[]
  summary: {
    users: number
    groups: number
    m365Groups: number
    securityGroups: number
    teams: number
    sites: number
    administrativeUnits: number
  }
}

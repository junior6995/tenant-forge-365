export type GroupKind = 'Microsoft 365' | 'Security'

export type ResourceKind = 'Team' | 'SharePoint site' | 'Administrative unit'

export interface GeneratorConfig {
  themeId: 'star-wars'
  domain: string
  seed: string
  userCount: number
  groupCount: number
  m365Percentage: number
  spanOfControl: number
  teamCount: number
  adminUnitCount: number
  includeSites: boolean
}

export interface TenantUser {
  localId: string
  displayName: string
  /** Null for mononymous characters such as Yoda, and for trooper designations. */
  givenName: string | null
  surname: string | null
  userPrincipalName: string
  mailNickname: string
  password: string
  accountEnabled: boolean
  jobTitle: string
  department: string
  division: string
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
  managementLevel: number
  managerLocalId?: string
  /** True when the identity is a generated trooper designation rather than a named character. */
  isTrooperDesignation: boolean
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

export interface HierarchyTier {
  level: number
  title: string
  count: number
}

export interface TenantHierarchy {
  rootLocalId: string
  depth: number
  spanOfControl: number
  managerCount: number
  tiers: HierarchyTier[]
}

export interface TenantPlan {
  id: string
  generatedAt: string
  themeName: string
  config: GeneratorConfig
  users: TenantUser[]
  groups: TenantGroup[]
  resources: TenantResource[]
  hierarchy: TenantHierarchy
  summary: {
    users: number
    groups: number
    m365Groups: number
    securityGroups: number
    teams: number
    sites: number
    administrativeUnits: number
    commandTiers: number
    namedCharacters: number
    trooperDesignations: number
  }
}

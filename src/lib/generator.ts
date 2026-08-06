import { starWarsTheme } from '../data/starWarsTheme'
import type { GeneratorConfig, TenantGroup, TenantPlan, TenantResource, TenantUser } from '../types'

const DEFAULT_DOMAIN = 'galactic-lab.onmicrosoft.com'

function hashSeed(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function createRandom(seed: string) {
  let state = hashSeed(seed)
  return () => {
    state += 0x6d2b79f5
    let result = state
    result = Math.imul(result ^ (result >>> 15), result | 1)
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61)
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(values: readonly T[], random: () => number) {
  return values[Math.floor(random() * values.length)]
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(Math.round(value), minimum), maximum)
}

export function normalizeDomain(value: string) {
  const domain = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')

  return domain || DEFAULT_DOMAIN
}

export function isValidTenantDomain(value: string) {
  const domain = normalizeDomain(value)
  return /^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain)
}

function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
}

function uniqueMailNickname(base: string, index: number) {
  const suffix = index < 10 ? `0${index}` : `${index}`
  return `${base}.${suffix}`.slice(0, 64)
}

function createPassword() {
  const bytes = new Uint32Array(4)
  crypto.getRandomValues(bytes)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const randomPart = Array.from(bytes)
    .map((value) => alphabet[value % alphabet.length])
    .join('')
  return `Tf!${randomPart}${bytes[0].toString(36).slice(0, 5)}#9`
}

function phoneNumber(index: number, variant: number) {
  const prefix = 200 + ((index * 17 + variant * 29) % 700)
  const line = 1000 + ((index * 97 + variant * 53) % 8999)
  return `+1 555 ${prefix} ${line}`
}

function createUsers(config: GeneratorConfig, random: () => number) {
  const users: TenantUser[] = []
  const usedNames = new Set<string>()

  for (let index = 0; index < config.userCount; index += 1) {
    let givenName = pick(starWarsTheme.givenNames, random)
    let surname = pick(starWarsTheme.surnames, random)
    let nameKey = `${givenName}-${surname}`.toLowerCase()
    let attempts = 0

    while (usedNames.has(nameKey) && attempts < 50) {
      givenName = pick(starWarsTheme.givenNames, random)
      surname = pick(starWarsTheme.surnames, random)
      nameKey = `${givenName}-${surname}`.toLowerCase()
      attempts += 1
    }

    usedNames.add(nameKey)
    const planet = pick(starWarsTheme.planets, random)
    const displayName = `${givenName} ${surname}`
    const sequence = index + 1
    const mailNickname = uniqueMailNickname(slugify(`${givenName}.${surname}`), sequence)

    users.push({
      localId: `usr-${String(sequence).padStart(4, '0')}`,
      displayName,
      givenName,
      surname,
      userPrincipalName: `${mailNickname}@${normalizeDomain(config.domain)}`,
      mailNickname,
      password: createPassword(),
      accountEnabled: true,
      jobTitle: pick(starWarsTheme.jobTitles, random),
      department: pick(starWarsTheme.departments, random),
      companyName: pick(starWarsTheme.companies, random),
      officeLocation: `${planet.name} Operations Center`,
      city: planet.city,
      state: planet.state,
      country: 'Galactic Territories',
      usageLocation: 'US',
      postalCode: planet.postal,
      streetAddress: `${10 + ((index * 13) % 900)} ${planet.street}`,
      preferredLanguage: 'en-US',
      employeeId: `SW-${String(sequence).padStart(5, '0')}`,
      employeeType: index % 9 === 0 ? 'Contractor' : index % 5 === 0 ? 'Droid Specialist' : 'Crew',
      businessPhones: [phoneNumber(index, 1)],
      mobilePhone: phoneNumber(index, 2),
      managerLocalId: index > 7 ? `usr-${String((index % 8) + 1).padStart(4, '0')}` : undefined,
    })
  }

  return users
}

function sampleMemberIds(users: TenantUser[], count: number, random: () => number) {
  const selected = new Set<string>()
  const target = Math.min(count, users.length)

  while (selected.size < target) {
    selected.add(pick(users, random).localId)
  }

  return Array.from(selected)
}

function createGroups(config: GeneratorConfig, users: TenantUser[], random: () => number) {
  const groups: TenantGroup[] = []
  const m365Count = Math.min(config.groupCount, Math.round((config.groupCount * config.m365Percentage) / 100))
  const usedDisplayNames = new Set<string>()

  for (let index = 0; index < config.groupCount; index += 1) {
    const isM365 = index < m365Count
    let displayName = `${pick(starWarsTheme.factions, random)} ${pick(starWarsTheme.disciplines, random)}`
    let attempts = 0

    while (usedDisplayNames.has(displayName) && attempts < 30) {
      displayName = `${pick(starWarsTheme.factions, random)} ${pick(starWarsTheme.disciplines, random)}`
      attempts += 1
    }

    if (usedDisplayNames.has(displayName)) {
      displayName = `${displayName} ${String(index + 1).padStart(2, '0')}`
    }
    usedDisplayNames.add(displayName)

    const sequence = index + 1
    const localId = `grp-${String(sequence).padStart(4, '0')}`
    const owner = users[index % users.length]
    const memberCount = Math.min(users.length, 6 + Math.floor(random() * 7))

    groups.push({
      localId,
      displayName,
      description: isM365
        ? `${displayName} collaboration hub for themed tenant validation, files, conversations, and team workflows.`
        : `${displayName} access boundary for role-based test scenarios and administrative policy validation.`,
      mailNickname: uniqueMailNickname(slugify(displayName), sequence),
      kind: isM365 ? 'Microsoft 365' : 'Security',
      visibility: isM365 ? (index % 4 === 0 ? 'Public' : 'Private') : undefined,
      mailEnabled: isM365,
      securityEnabled: !isM365,
      groupTypes: isM365 ? ['Unified'] : [],
      ownerLocalId: owner.localId,
      memberLocalIds: sampleMemberIds(users, memberCount, random),
    })
  }

  return groups
}

function createResources(
  config: GeneratorConfig,
  users: TenantUser[],
  groups: TenantGroup[],
  random: () => number,
) {
  const resources: TenantResource[] = []
  const m365Groups = groups.filter((group) => group.kind === 'Microsoft 365')
  const teamCount = Math.min(config.teamCount, m365Groups.length)

  for (let index = 0; index < teamCount; index += 1) {
    const group = m365Groups[index]
    resources.push({
      localId: `team-${String(index + 1).padStart(3, '0')}`,
      kind: 'Team',
      displayName: group.displayName,
      description: `${group.displayName} command channel with standard team settings and member roster.`,
      linkedGroupLocalId: group.localId,
      memberLocalIds: group.memberLocalIds,
    })
  }

  if (config.includeSites) {
    m365Groups.forEach((group, index) => {
      resources.push({
        localId: `site-${String(index + 1).padStart(3, '0')}`,
        kind: 'SharePoint site',
        displayName: `${group.displayName} Archives`,
        description: `Group-connected document site automatically provisioned with ${group.displayName}.`,
        linkedGroupLocalId: group.localId,
        memberLocalIds: group.memberLocalIds,
      })
    })
  }

  for (let index = 0; index < config.adminUnitCount; index += 1) {
    const sector = starWarsTheme.sectors[index % starWarsTheme.sectors.length]
    resources.push({
      localId: `au-${String(index + 1).padStart(3, '0')}`,
      kind: 'Administrative unit',
      displayName: `${sector} Administration`,
      description: `Delegated administration boundary for ${sector} test identities and policies.`,
      memberLocalIds: sampleMemberIds(users, Math.min(12, users.length), random),
    })
  }

  return resources
}

export function normalizeConfig(config: GeneratorConfig): GeneratorConfig {
  const groupCount = clamp(config.groupCount, 1, 500)
  const m365Percentage = clamp(config.m365Percentage, 0, 100)
  const m365Count = Math.round((groupCount * m365Percentage) / 100)

  return {
    ...config,
    domain: normalizeDomain(config.domain),
    seed: config.seed.trim() || 'binary-sunset',
    userCount: clamp(config.userCount, 1, 500),
    groupCount,
    m365Percentage,
    teamCount: clamp(config.teamCount, 0, m365Count),
    adminUnitCount: clamp(config.adminUnitCount, 0, 50),
  }
}

export function generateTenantPlan(input: GeneratorConfig): TenantPlan {
  const config = normalizeConfig(input)
  const random = createRandom(`${config.seed}:${config.domain}:${config.userCount}:${config.groupCount}`)
  const users = createUsers(config, random)
  const groups = createGroups(config, users, random)
  const resources = createResources(config, users, groups, random)
  const m365Groups = groups.filter((group) => group.kind === 'Microsoft 365')
  const securityGroups = groups.filter((group) => group.kind === 'Security')
  const teams = resources.filter((resource) => resource.kind === 'Team')
  const sites = resources.filter((resource) => resource.kind === 'SharePoint site')
  const administrativeUnits = resources.filter((resource) => resource.kind === 'Administrative unit')

  return {
    id: `plan-${hashSeed(`${config.seed}:${Date.now()}`).toString(16)}`,
    generatedAt: new Date().toISOString(),
    themeName: starWarsTheme.name,
    config,
    users,
    groups,
    resources,
    summary: {
      users: users.length,
      groups: groups.length,
      m365Groups: m365Groups.length,
      securityGroups: securityGroups.length,
      teams: teams.length,
      sites: sites.length,
      administrativeUnits: administrativeUnits.length,
    },
  }
}

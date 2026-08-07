import { starWarsTheme, type StarWarsPlanet } from '../data/starWarsTheme'
import type {
  GeneratorConfig,
  HierarchyTier,
  TenantGroup,
  TenantPlan,
  TenantResource,
  TenantUser,
} from '../types'

const DEFAULT_DOMAIN = 'galactic-lab.onmicrosoft.com'

/** Canonical trooper designation prefixes used once the named roster is exhausted. */
const TROOPER_PREFIXES = ['CT', 'CC', 'TK', 'FN', 'TZ', 'JB']

export const NAMED_CHARACTER_COUNT = starWarsTheme.characters.length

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

/** Produces a readable, themed seed such as "hoth-rogue-42". */
export function createRandomSeed() {
  const planet = pick(starWarsTheme.planets, Math.random).name.toLowerCase().replace(/\s+/g, '-')
  const squadron = pick(starWarsTheme.squadrons, Math.random).toLowerCase()
  return `${planet}-${squadron}-${10 + Math.floor(Math.random() * 90)}`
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
  const stem = base || 'identity'
  const suffix = index < 10 ? `0${index}` : `${index}`
  return `${stem}.${suffix}`.slice(0, 64)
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

function rankTitle(level: number) {
  const ranks = starWarsTheme.commandRanks
  return ranks[Math.min(level, ranks.length - 1)]
}

/**
 * Splits a canonical character name into Entra given/surname fields. Mononymous
 * characters such as Yoda or Grogu keep a display name only.
 */
function splitName(displayName: string) {
  const parts = displayName.trim().split(/\s+/)
  if (parts.length < 2) return { givenName: null, surname: null }
  return { givenName: parts[0], surname: parts.slice(1).join(' ') }
}

function planetByName(name: string | undefined) {
  if (!name) return undefined
  return starWarsTheme.planets.find((planet) => planet.name === name)
}

function applyLocation(user: TenantUser, planet: StarWarsPlanet, isLeader: boolean, index: number) {
  user.officeLocation = isLeader ? `${planet.city} Command Center` : `${planet.city} Operations`
  user.city = planet.city
  user.state = planet.sector
  user.postalCode = planet.postal
  user.streetAddress = `${10 + ((index * 37) % 900)} ${planet.street}`
}

/**
 * Builds the identity roster. Real characters are used first, in a seed-shuffled order,
 * then canonical trooper designations (CT-1234, TK-8102) cover any remaining headcount.
 */
function createUsers(config: GeneratorConfig, random: () => number) {
  const roster = [...starWarsTheme.characters]
  for (let index = roster.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[roster[index], roster[swap]] = [roster[swap], roster[index]]
  }

  const users: TenantUser[] = []
  const companyName = pick(starWarsTheme.organizations, random)
  const usedDesignations = new Set<string>()
  const domain = normalizeDomain(config.domain)

  for (let index = 0; index < config.userCount; index += 1) {
    const sequence = index + 1
    const character = roster[index]
    let displayName: string
    let homeworld: string | undefined
    let isTrooperDesignation = false

    if (character) {
      displayName = character.name
      homeworld = character.homeworld
    } else {
      let designation = ''
      do {
        const prefix = pick(TROOPER_PREFIXES, random)
        designation = `${prefix}-${1000 + Math.floor(random() * 9000)}`
      } while (usedDesignations.has(designation))
      usedDesignations.add(designation)
      displayName = designation
      isTrooperDesignation = true
    }

    const { givenName, surname } = isTrooperDesignation
      ? { givenName: null, surname: null }
      : splitName(displayName)
    const mailNickname = uniqueMailNickname(slugify(displayName), sequence)

    users.push({
      localId: `usr-${String(sequence).padStart(4, '0')}`,
      displayName,
      givenName,
      surname,
      userPrincipalName: `${mailNickname}@${domain}`,
      mailNickname,
      password: createPassword(),
      accountEnabled: true,
      jobTitle: pick(starWarsTheme.jobTitles, random),
      department: '',
      division: '',
      companyName,
      officeLocation: '',
      city: '',
      state: '',
      country: 'Galactic Territories',
      usageLocation: 'US',
      postalCode: '',
      streetAddress: '',
      preferredLanguage: 'en-US',
      employeeId: `SW-${String(sequence).padStart(5, '0')}`,
      employeeType: isTrooperDesignation ? 'Trooper' : 'Crew',
      businessPhones: [phoneNumber(index, 1)],
      mobilePhone: phoneNumber(index, 2),
      managementLevel: 0,
      isTrooperDesignation,
      // Homeworld is resolved into an address once divisions are assigned.
      ...(homeworld ? { homeworld } : {}),
    } as TenantUser & { homeworld?: string })
  }

  return users
}

/**
 * Builds a breadth-first command tree so every user except the root reports to
 * exactly one manager, and no reporting cycle can be produced.
 */
function assignCommandStructure(users: TenantUser[], spanOfControl: number) {
  const directReports = new Map<string, string[]>()
  users.forEach((user) => directReports.set(user.localId, []))

  users[0].managementLevel = 0
  users[0].managerLocalId = undefined

  const queue: number[] = [0]
  let next = 1

  while (next < users.length && queue.length > 0) {
    const parentIndex = queue.shift() as number
    const parent = users[parentIndex]

    for (let slot = 0; slot < spanOfControl && next < users.length; slot += 1) {
      const child = users[next]
      child.managerLocalId = parent.localId
      child.managementLevel = parent.managementLevel + 1
      directReports.get(parent.localId)?.push(child.localId)
      queue.push(next)
      next += 1
    }
  }

  return directReports
}

function applyOrganizationProfile(users: TenantUser[], directReports: Map<string, string[]>) {
  const byId = new Map(users.map((user) => [user.localId, user]))
  const withHomeworld = users as (TenantUser & { homeworld?: string })[]
  const coruscant = planetByName('Coruscant') ?? starWarsTheme.planets[0]

  const root = users[0]
  root.division = 'High Command'
  root.department = 'High Command'
  root.jobTitle = rankTitle(0)
  root.employeeType = 'Command'
  applyLocation(root, planetByName(withHomeworld[0].homeworld) ?? coruscant, true, 0)

  const divisionPlanets = new Map<string, StarWarsPlanet>()
  divisionPlanets.set('High Command', coruscant)

  const topLeaders = directReports.get(root.localId) ?? []
  topLeaders.forEach((leaderId, leaderIndex) => {
    const leader = byId.get(leaderId)
    if (!leader) return
    const division = starWarsTheme.organizations[leaderIndex % starWarsTheme.organizations.length]
    leader.division = division
    const leaderHomeworld = planetByName((leader as TenantUser & { homeworld?: string }).homeworld)
    divisionPlanets.set(
      division,
      leaderHomeworld ?? starWarsTheme.planets[leaderIndex % starWarsTheme.planets.length],
    )
  })

  users.forEach((user, index) => {
    if (index === 0) return

    const manager = user.managerLocalId ? byId.get(user.managerLocalId) : undefined
    if (!user.division) {
      user.division =
        manager?.division ?? starWarsTheme.organizations[index % starWarsTheme.organizations.length]
    }

    const reports = directReports.get(user.localId) ?? []
    const leadsPeople = reports.length > 0
    // Prefer the character's canonical homeworld, then the division's home planet.
    const planet =
      planetByName(withHomeworld[index].homeworld) ??
      divisionPlanets.get(user.division) ??
      starWarsTheme.planets[index % starWarsTheme.planets.length]

    user.department = user.division
    user.jobTitle = leadsPeople ? rankTitle(user.managementLevel) : user.jobTitle
    user.employeeType = leadsPeople
      ? 'Command'
      : user.isTrooperDesignation
        ? 'Trooper'
        : index % 11 === 0
          ? 'Contractor'
          : 'Crew'
    applyLocation(user, planet, leadsPeople, index)
  })

  // The transient homeworld hint is not part of the exported plan schema.
  withHomeworld.forEach((user) => {
    delete user.homeworld
  })
}

function summarizeHierarchy(
  users: TenantUser[],
  directReports: Map<string, string[]>,
  spanOfControl: number,
) {
  const countsByLevel = new Map<number, number>()
  users.forEach((user) => {
    countsByLevel.set(user.managementLevel, (countsByLevel.get(user.managementLevel) ?? 0) + 1)
  })

  const tiers: HierarchyTier[] = Array.from(countsByLevel.entries())
    .sort(([a], [b]) => a - b)
    .map(([level, count]) => ({ level, title: rankTitle(level), count }))

  const managerCount = users.filter((user) => (directReports.get(user.localId) ?? []).length > 0).length

  return { rootLocalId: users[0].localId, depth: tiers.length, spanOfControl, managerCount, tiers }
}

function sampleMemberIds(users: TenantUser[], count: number, random: () => number) {
  const selected = new Set<string>()
  const target = Math.min(count, users.length)

  while (selected.size < target) {
    selected.add(pick(users, random).localId)
  }

  return Array.from(selected)
}

function createGroups(
  config: GeneratorConfig,
  users: TenantUser[],
  directReports: Map<string, string[]>,
  random: () => number,
) {
  const groups: TenantGroup[] = []
  const m365Count = Math.min(config.groupCount, Math.round((config.groupCount * config.m365Percentage) / 100))
  const usedDisplayNames = new Set<string>()
  const leaders = users.filter((user) => (directReports.get(user.localId) ?? []).length > 0)
  const owners = leaders.length > 0 ? leaders : users

  const nextName = (index: number) => {
    // Alternate between organisation units and squadron callsigns, both canonical.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidate =
        (index + attempt) % 3 === 0
          ? `${pick(starWarsTheme.squadrons, random)} Squadron ${pick(starWarsTheme.disciplines, random)}`
          : `${pick(starWarsTheme.organizations, random)} ${pick(starWarsTheme.disciplines, random)}`
      if (!usedDisplayNames.has(candidate)) return candidate
    }
    return `${pick(starWarsTheme.organizations, random)} Detachment ${String(index + 1).padStart(3, '0')}`
  }

  for (let index = 0; index < config.groupCount; index += 1) {
    const isM365 = index < m365Count
    const displayName = nextName(index)
    usedDisplayNames.add(displayName)

    const sequence = index + 1
    const owner = owners[index % owners.length]
    const memberCount = Math.min(users.length, 6 + Math.floor(random() * 7))

    groups.push({
      localId: `grp-${String(sequence).padStart(4, '0')}`,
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
    spanOfControl: clamp(config.spanOfControl, 2, 12),
    teamCount: clamp(config.teamCount, 0, m365Count),
    adminUnitCount: clamp(config.adminUnitCount, 0, 50),
  }
}

export function generateTenantPlan(input: GeneratorConfig): TenantPlan {
  const config = normalizeConfig(input)
  const random = createRandom(`${config.seed}:${config.domain}:${config.userCount}:${config.groupCount}`)
  const users = createUsers(config, random)
  const directReports = assignCommandStructure(users, config.spanOfControl)
  applyOrganizationProfile(users, directReports)
  const hierarchy = summarizeHierarchy(users, directReports, config.spanOfControl)
  const groups = createGroups(config, users, directReports, random)
  const resources = createResources(config, users, groups, random)
  const trooperDesignations = users.filter((user) => user.isTrooperDesignation).length

  return {
    id: `plan-${hashSeed(`${config.seed}:${Date.now()}`).toString(16)}`,
    generatedAt: new Date().toISOString(),
    themeName: starWarsTheme.name,
    config,
    users,
    groups,
    resources,
    hierarchy,
    summary: {
      users: users.length,
      groups: groups.length,
      m365Groups: groups.filter((group) => group.kind === 'Microsoft 365').length,
      securityGroups: groups.filter((group) => group.kind === 'Security').length,
      teams: resources.filter((resource) => resource.kind === 'Team').length,
      sites: resources.filter((resource) => resource.kind === 'SharePoint site').length,
      administrativeUnits: resources.filter((resource) => resource.kind === 'Administrative unit').length,
      commandTiers: hierarchy.depth,
      namedCharacters: users.length - trooperDesignations,
      trooperDesignations,
    },
  }
}

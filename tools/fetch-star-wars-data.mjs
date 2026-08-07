/**
 * Rebuilds src/data/starWarsTheme.ts from public Star Wars data sources.
 *
 *   node tools/fetch-star-wars-data.mjs
 *
 * Sources
 *   - SWAPI (swapi.info): canonical film characters and planets, including homeworld links.
 *   - Wikipedia: curated character lists for the films and live-action/animated series.
 *
 * Only short factual identifiers (character names, planet names) are extracted. No article
 * prose is copied. The generated file is committed so the site itself stays fully offline.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUTPUT = resolve(HERE, '../src/data/starWarsTheme.ts')
const USER_AGENT = 'TenantForge365/1.0 (test-data generator; https://github.com/junior6995/tenant-forge-365)'

const WIKIPEDIA_PAGES = [
  'List of Star Wars original trilogy characters',
  'List of Star Wars prequel trilogy characters',
  'List of Star Wars sequel trilogy characters',
  'List of Star Wars Rebels characters',
  'List of The Mandalorian characters',
  'List of The Book of Boba Fett characters',
]

/** Spelling and casing fixes for names that arrive malformed from the sources. */
const CORRECTIONS = {
  'Ayla Secura': 'Aayla Secura',
  'Beru Whitesun lars': 'Beru Whitesun Lars',
  'Jabba Desilijic Tiure': 'Jabba the Hutt',
  'Ackbar': 'Admiral Ackbar',
}

/** Alternate names for a character already present under a better-known name. */
const ALIAS_DROPS = new Set([
  'bail prestor organa', 'princess leia organa', 'grand moff tarkin', 'the emperor',
  'emperor palpatine', 'din grogu', 'the mandalorian', 'grievous', 'dooku', 'maul',
  'anakin skywalker / darth vader', 'ben solo', 'inquisitors', 'gonk droid',
])

/** Headings on the Wikipedia lists that are places, factions or article furniture. */
const NON_PERSON_TERMS = new Set([
  'background', 'main cast', 'main characters', 'other notable characters', 'other characters',
  'see also', 'notes', 'references', 'external links', 'cast', 'casting', 'recurring characters',
  'guest characters', 'overview', 'introduced in season 1', 'introduced in season 2',
  'introduced in season 3', 'introduced in season 4', 'characters', 'creatures', 'droids',
  'rebel alliance', 'galactic empire', 'imperial officers', 'criminal underworld', 'bounty hunters',
  'jedi', 'sith', 'jedi order', 'jedi council', 'galactic republic', 'separatists', 'first order',
  'resistance', 'the resistance', 'new republic', 'mandalorians', 'clone troopers', 'stormtroopers',
  'rebels', 'imperials', 'nightsisters', 'legends', 'reception', 'development', 'plot', 'synopsis',
  'main', 'supporting', 'antagonists', 'protagonists', 'minor characters', 'others', 'crew',
  'mos eisley', 'battle of yavin', 'battle of hoth', 'battle of endor', 'tatooine', 'alderaan',
  'bespin', 'naboo', 'coruscant', 'hoth', 'endor', 'jakku', 'lothal', 'mandalore', 'kamino',
  'geonosis', 'kashyyyk', 'jedha', 'scarif', 'corellia', 'ryloth', 'nevarro', 'sorgan',
])

const NON_PERSON_PATTERNS = [
  /^battle of /i, /^list of /i, /^the .* (order|alliance|empire|republic|federation)$/i,
  /season \d/i, /^introduced/i, /^episode/i, /\bcharacters\b/i, /\bcast\b/i, /^other\b/i,
  /^unidentified/i, /\bspecies\b/i, /\bplanets?\b/i, /\bstarships?\b/i, /\bvehicles?\b/i,
  // Credit blocks and cast groupings rather than individuals.
  /^(starring|featured|recurring|minor|main|guest|additional|supporting)\b/i,
  /\b(co-?stars?|guest stars?|leadership|council|family|clan|guards?|droids|twins|protectors|crew|members)\b/i,
  // Species or faction plus a generic role, e.g. "Tusken Warrior", "Pyke Boss".
  /^(tusken|rodian|klatooinian|pyke|gamorrean|mon calamari|twi'?lek|nevarro|imperial|republic|separatist|rebel|jawa|ewok|wookiee|hutt|weequay|aqualish|quarren)\b/i,
  /\b(boss|chieftain|kid|warrior|prisoner|trainer|majordomo|nobleman|assassin|traveler|traveller|artist|coxswain|lady|guard|pilot|officer|soldier|worker|patron|bartender|merchant)$/i,
]

/** Titles that can prefix a name; used to detect "Emperor Palpatine" vs "Palpatine". */
const NAME_TITLES = [
  'admiral', 'agent', 'captain', 'colonel', 'commander', 'count', 'deputy', 'duchess', 'general',
  'governor', 'grand admiral', 'grand moff', 'emperor', 'lieutenant', 'mayor', 'minister', 'moff',
  'princess', 'sergeant', 'supreme leader', 'vice-admiral', 'the',
]

function stripTitle(name) {
  const lower = name.toLowerCase()
  for (const title of NAME_TITLES) {
    if (lower.startsWith(`${title} `)) return name.slice(title.length + 1).trim()
  }
  return name
}

async function getJson(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`)
  return response.json()
}

function titleCaseWord(value) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** Normalises "beru whitesun lars" style casing coming from the sources. */
function titleCaseName(value) {
  return value
    .split(' ')
    .map((word) => (word.length > 2 && word === word.toLowerCase() ? titleCaseWord(word) : word))
    .join(' ')
}

/** Keeps entries that look like a person rather than a place, faction or section heading. */
function looksLikePerson(rawName, planetNames) {
  const name = rawName.trim()
  if (!name || name.length < 3 || name.length > 42) return false
  if (NON_PERSON_TERMS.has(name.toLowerCase())) return false
  if (NON_PERSON_PATTERNS.some((pattern) => pattern.test(name))) return false
  if (planetNames.has(name.toLowerCase())) return false
  if (/[<>[\]{}|=#*]/.test(name)) return false
  if (/\band\b/i.test(name)) return false
  if (/^(a|an|the) /i.test(name) && !/^the (emperor|mandalorian|armorer|client|child)$/i.test(name)) return false
  // Require letters, allow hyphen, apostrophe, period, space and digits (IG-11, C-3PO, CT-7567)
  return /^[A-Za-z0-9][A-Za-z0-9 '\-.]*$/.test(name)
}

/** "Anakin Skywalker / Darth Vader" -> ["Anakin Skywalker", "Darth Vader"] */
function splitAliases(name) {
  return name
    .split(/\s*\/\s*/)
    .map((part) => part.replace(/\s*\(.*?\)\s*/g, '').trim())
    .filter(Boolean)
}

async function fetchSwapi() {
  const [people, planets] = await Promise.all([
    getJson('https://swapi.info/api/people'),
    getJson('https://swapi.info/api/planets'),
  ])

  const planetByUrl = new Map(planets.map((planet) => [planet.url, planet.name]))
  const characters = people
    .filter((person) => person.name && person.name !== 'unknown')
    .map((person) => ({
      name: person.name.trim(),
      homeworld: planetByUrl.get(person.homeworld) ?? undefined,
    }))
    .filter((person) => !person.homeworld || person.homeworld !== 'unknown')

  const planetNames = planets
    .map((planet) => planet.name)
    .filter((name) => name && name !== 'unknown')

  return { characters, planetNames }
}

async function fetchWikipediaNames(planetNames) {
  const names = new Set()

  for (const page of WIKIPEDIA_PAGES) {
    const url =
      'https://en.wikipedia.org/w/api.php?action=parse&prop=sections&format=json&formatversion=2&page=' +
      encodeURIComponent(page)
    let payload
    try {
      payload = await getJson(url)
    } catch (error) {
      console.warn(`  ! skipped "${page}": ${error.message}`)
      continue
    }
    if (!payload.parse?.sections) {
      console.warn(`  ! no sections for "${page}"`)
      continue
    }

    let kept = 0
    for (const section of payload.parse.sections) {
      if (Number(section.level) < 3) continue
      for (const candidate of splitAliases(section.line)) {
        if (!looksLikePerson(candidate, planetNames)) continue
        names.add(candidate)
        kept += 1
      }
    }
    console.log(`  + ${page}: ${kept} names`)
  }

  return [...names]
}

function serialize(value, indent) {
  return JSON.stringify(value, null, 2)
    .split('\n')
    .map((line, index) => (index === 0 ? line : indent + line))
    .join('\n')
}

const CITIES = {
  Alderaan: { city: 'Aldera', sector: 'Core Worlds', postal: 'ALD-100', street: 'Royal Palace Way' },
  Bespin: { city: 'Cloud City', sector: 'Anoat Sector', postal: 'BSP-500', street: 'Tibanna Promenade' },
  Corellia: { city: 'Coronet City', sector: 'Corellian Sector', postal: 'COR-770', street: 'Shipwright Row' },
  Coruscant: { city: 'Galactic City', sector: 'Core Worlds', postal: 'CRS-001', street: 'Senate Plaza' },
  Dagobah: { city: 'Dagobah Outpost', sector: 'Sluis Sector', postal: 'DAG-006', street: 'Bogwalk Trail' },
  Endor: { city: 'Bright Tree Village', sector: 'Moddell Sector', postal: 'END-604', street: 'Forest Platform' },
  Geonosis: { city: 'Stalgasin Hive', sector: 'Arkanis Sector', postal: 'GEO-220', street: 'Foundry Ring' },
  Hoth: { city: 'Echo Base', sector: 'Anoat Sector', postal: 'HTH-005', street: 'Glacier Passage' },
  Jakku: { city: 'Niima Outpost', sector: 'Western Reaches', postal: 'JAK-404', street: 'Salvage Row' },
  Jedha: { city: 'Jedha City', sector: 'Mid Rim', postal: 'JDH-311', street: 'Temple Approach' },
  Kamino: { city: 'Tipoca City', sector: 'Wild Space', postal: 'KAM-140', street: 'Cloning Terrace' },
  Kashyyyk: { city: 'Kachirho', sector: 'Mytaranor Sector', postal: 'KAS-880', street: 'Wroshyr Canopy' },
  Lothal: { city: 'Capital City', sector: 'Lothal Sector', postal: 'LTH-712', street: 'Transport Way' },
  Mandalore: { city: 'Sundari', sector: 'Mandalore Sector', postal: 'MND-200', street: 'Kalevala Way' },
  Mustafar: { city: 'Fralideja', sector: 'Atravis Sector', postal: 'MUS-919', street: 'Lava Flow Road' },
  Naboo: { city: 'Theed', sector: 'Chommell Sector', postal: 'NAB-300', street: 'Palace Plaza' },
  Nevarro: { city: 'Nevarro City', sector: 'Outer Rim', postal: 'NEV-455', street: 'Cantina Lane' },
  Ryloth: { city: 'Lessu', sector: 'Gaulus Sector', postal: 'RYL-620', street: 'Plateau Bridge' },
  Scarif: { city: 'Citadel Tower', sector: 'Abrion Sector', postal: 'SCA-808', street: 'Shield Gate Road' },
  Sullust: { city: 'Pinyumb', sector: 'Sullust Sector', postal: 'SUL-330', street: 'Magma Works' },
  Tatooine: { city: 'Mos Eisley', sector: 'Arkanis Sector', postal: 'TAT-113', street: 'Docking Bay Road' },
  'Yavin 4': { city: 'Great Temple', sector: 'Gordian Reach', postal: 'YAV-004', street: 'Massassi Path' },
}

/** Real Star Wars organisations, used as tenant divisions. */
const ORGANIZATIONS = [
  'Alliance High Command', 'Bounty Hunters Guild', 'Confederacy of Independent Systems',
  'Crimson Dawn', 'Death Watch', 'Galactic Republic', 'Galactic Senate', 'Imperial Navy',
  'Imperial Security Bureau', 'Inquisitorius', 'Jedi Order', 'Mandalorian Protectors',
  'New Republic Defense Force', 'Phoenix Squadron', 'Rebel Alliance', 'Rogue Squadron',
  'Techno Union', 'Trade Federation',
]

/** Canonical rank ladder used for the management hierarchy. */
const COMMAND_RANKS = [
  'Supreme Commander', 'Grand Admiral', 'Admiral', 'General', 'Commander', 'Captain', 'Lieutenant',
]

/** Roles for identities that have no direct reports. */
const JOB_TITLES = [
  'Astromech Technician', 'Bounty Hunter', 'Comms Officer', 'Deck Officer', 'Droid Engineer',
  'Flight Instructor', 'Gunner', 'Hyperdrive Engineer', 'Intelligence Analyst', 'Jedi Knight',
  'Jedi Master', 'Medical Officer', 'Navigator', 'Padawan', 'Quartermaster', 'Reactor Technician',
  'Sensor Technician', 'Shield Operator', 'Slicer', 'Smuggler', 'Starfighter Pilot', 'Senator',
  'Supply Coordinator', 'Weapons Specialist',
]

/** Team and group naming components. */
const SQUADRONS = [
  'Rogue', 'Gold', 'Red', 'Blue', 'Green', 'Gray', 'Phoenix', 'Bravo', 'Shadow', 'Corona',
  'Danger', 'Saber', 'Torrent', 'Wraith',
]

const DISCIPLINES = [
  'Command', 'Communications', 'Engineering', 'Flight Operations', 'Intelligence', 'Logistics',
  'Medical Corps', 'Navigation', 'Reconnaissance', 'Security', 'Starfighter Corps', 'Supply',
]

const SECTORS = [
  'Abrion Sector', 'Anoat Sector', 'Arkanis Sector', 'Chommell Sector', 'Core Worlds',
  'Corellian Sector', 'Gaulus Sector', 'Gordian Reach', 'Lothal Sector', 'Mandalore Sector',
  'Mid Rim', 'Moddell Sector', 'Mytaranor Sector', 'Outer Rim', 'Sluis Sector', 'Unknown Regions',
  'Western Reaches', 'Wild Space',
]

async function main() {
  console.log('Fetching SWAPI people and planets...')
  const swapi = await fetchSwapi()
  const planetNameSet = new Set(swapi.planetNames.map((name) => name.toLowerCase()))
  console.log(`  + ${swapi.characters.length} film characters, ${swapi.planetNames.length} planets`)

  console.log('Fetching Wikipedia character lists...')
  const wikipediaNames = await fetchWikipediaNames(planetNameSet)

  const byName = new Map()
  for (const character of swapi.characters) {
    const name = CORRECTIONS[character.name] ?? titleCaseName(character.name)
    byName.set(name.toLowerCase(), { name, homeworld: character.homeworld })
  }
  for (const rawName of wikipediaNames) {
    const name = CORRECTIONS[rawName] ?? titleCaseName(rawName)
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), { name })
  }

  // Drop known aliases and any "Title Name" entry whose bare name is already present.
  for (const key of [...byName.keys()]) {
    const entry = byName.get(key)
    const bare = stripTitle(entry.name).toLowerCase()
    if (ALIAS_DROPS.has(key) || (bare !== key && byName.has(bare))) byName.delete(key)
  }

  const characters = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  console.log(`Total unique characters: ${characters.length}`)

  const planets = swapi.planetNames
    .filter((name) => CITIES[name])
    .map((name) => ({ name, ...CITIES[name] }))
  for (const name of Object.keys(CITIES)) {
    if (!planets.some((planet) => planet.name === name)) planets.push({ name, ...CITIES[name] })
  }
  planets.sort((a, b) => a.name.localeCompare(b.name))
  console.log(`Planets with canonical settlements: ${planets.length}`)

  const file = `// AUTO-GENERATED by tools/fetch-star-wars-data.mjs -- do not edit by hand.
// Sources: SWAPI (swapi.info) and Wikipedia character lists.
// Only short factual identifiers (character and planet names) are stored here.
// Generated ${new Date().toISOString().slice(0, 10)}.

export interface StarWarsCharacter {
  name: string
  homeworld?: string
}

export interface StarWarsPlanet {
  name: string
  city: string
  sector: string
  postal: string
  street: string
}

export const starWarsTheme = {
  id: 'star-wars',
  name: 'Star Wars',
  characters: ${serialize(characters, '  ')} as StarWarsCharacter[],
  planets: ${serialize(planets, '  ')} as StarWarsPlanet[],
  organizations: ${serialize(ORGANIZATIONS, '  ')},
  commandRanks: ${serialize(COMMAND_RANKS, '  ')},
  jobTitles: ${serialize(JOB_TITLES, '  ')},
  squadrons: ${serialize(SQUADRONS, '  ')},
  disciplines: ${serialize(DISCIPLINES, '  ')},
  sectors: ${serialize(SECTORS, '  ')},
} as const
`

  writeFileSync(OUTPUT, file, 'utf8')
  console.log(`Wrote ${OUTPUT}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

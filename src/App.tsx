import { useMemo, useState } from 'react'
import {
  Ban,
  Boxes,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  FileJson,
  FileKey2,
  Layers,
  Minus,
  Network,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { downloadCredentialsCsv, downloadPlanJson, downloadPowerShellScript } from './lib/exports'
import { generateTenantPlan, isValidTenantDomain, NAMED_CHARACTER_COUNT } from './lib/generator'
import type { GeneratorConfig, TenantGroup, TenantPlan, TenantResource, TenantUser } from './types'

type OutputTab = 'roster' | 'groups' | 'resources' | 'command'

type DetailSelection =
  | { type: 'Identity'; data: TenantUser }
  | { type: 'Group'; data: TenantGroup }
  | { type: 'Resource'; data: TenantResource }

const defaultConfig: GeneratorConfig = {
  themeId: 'star-wars',
  domain: 'galactic-lab.onmicrosoft.com',
  seed: 'binary-sunset',
  userCount: 100,
  groupCount: 100,
  m365Percentage: 60,
  spanOfControl: 5,
  teamCount: 12,
  adminUnitCount: 8,
  includeSites: true,
}

const fieldLabels: Record<string, string> = {
  localId: 'Plan ID',
  displayName: 'Display name',
  givenName: 'Given name',
  surname: 'Surname',
  userPrincipalName: 'User principal name',
  mailNickname: 'Mail nickname',
  accountEnabled: 'Account enabled',
  jobTitle: 'Job title',
  department: 'Department',
  division: 'Division',
  companyName: 'Company',
  officeLocation: 'Office location',
  city: 'City',
  state: 'Sector',
  country: 'Country',
  usageLocation: 'Usage location',
  postalCode: 'Postal code',
  streetAddress: 'Street address',
  preferredLanguage: 'Preferred language',
  employeeId: 'Employee ID',
  employeeType: 'Employee type',
  businessPhones: 'Business phone',
  mobilePhone: 'Mobile phone',
  managementLevel: 'Command level',
  managerLocalId: 'Reports to',
  description: 'Description',
  kind: 'Object type',
  visibility: 'Visibility',
  mailEnabled: 'Mail enabled',
  securityEnabled: 'Security enabled',
  groupTypes: 'Group types',
  ownerLocalId: 'Owner',
  memberLocalIds: 'Members',
  linkedGroupLocalId: 'Linked group',
}

const PAGE_SIZE = 12

function initials(value: string) {
  return value
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function App() {
  const [config, setConfig] = useState<GeneratorConfig>(defaultConfig)
  const [plan, setPlan] = useState<TenantPlan>(() => generateTenantPlan(defaultConfig))
  const [domainError, setDomainError] = useState('')
  const [tab, setTab] = useState<OutputTab>('roster')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState<DetailSelection>()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const userById = useMemo(() => new Map(plan.users.map((user) => [user.localId, user])), [plan])
  const groupById = useMemo(() => new Map(plan.groups.map((group) => [group.localId, group])), [plan])

  const reportsByManager = useMemo(() => {
    const map = new Map<string, TenantUser[]>()
    plan.users.forEach((user) => {
      if (!user.managerLocalId) return
      const list = map.get(user.managerLocalId) ?? []
      list.push(user)
      map.set(user.managerLocalId, list)
    })
    return map
  }, [plan])

  const subtreeSize = useMemo(() => {
    const sizes = new Map<string, number>()
    const deepestFirst = [...plan.users].sort((a, b) => b.managementLevel - a.managementLevel)
    deepestFirst.forEach((user) => {
      const reports = reportsByManager.get(user.localId) ?? []
      sizes.set(
        user.localId,
        reports.reduce((total, report) => total + 1 + (sizes.get(report.localId) ?? 0), 0),
      )
    })
    return sizes
  }, [plan, reportsByManager])

  const commandRows = useMemo(() => {
    const rows: { user: TenantUser; depth: number; hasReports: boolean }[] = []
    const walk = (user: TenantUser, depth: number) => {
      const reports = reportsByManager.get(user.localId) ?? []
      rows.push({ user, depth, hasReports: reports.length > 0 })
      if (expanded.has(user.localId)) reports.forEach((report) => walk(report, depth + 1))
    }
    plan.users.filter((user) => !user.managerLocalId).forEach((root) => walk(root, 0))
    return rows
  }, [plan, reportsByManager, expanded])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matches = (values: (string | undefined)[]) =>
      !query || values.some((value) => value?.toLowerCase().includes(query))

    if (tab === 'roster') {
      return plan.users.filter((user) =>
        matches([user.displayName, user.userPrincipalName, user.department, user.jobTitle]),
      )
    }
    if (tab === 'groups') {
      return plan.groups.filter((group) => matches([group.displayName, group.description, group.kind]))
    }
    if (tab === 'resources') {
      return plan.resources.filter((resource) =>
        matches([resource.displayName, resource.description, resource.kind]),
      )
    }
    return []
  }, [plan, tab, search])

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const estimatedM365 = Math.round((config.groupCount * config.m365Percentage) / 100)

  function updateConfig<K extends keyof GeneratorConfig>(key: K, value: GeneratorConfig[K]) {
    setConfig((current) => ({ ...current, [key]: value }))
  }

  function defaultExpansion(nextPlan: TenantPlan) {
    return new Set(nextPlan.users.filter((user) => user.managementLevel < 1).map((user) => user.localId))
  }

  function handleGenerate() {
    if (!isValidTenantDomain(config.domain)) {
      setDomainError('Enter a valid verified domain, for example contoso.onmicrosoft.com')
      return
    }
    setDomainError('')
    const nextPlan = generateTenantPlan(config)
    setPlan(nextPlan)
    setConfig(nextPlan.config)
    setSearch('')
    setPage(1)
    setExpanded(defaultExpansion(nextPlan))
  }

  function switchTab(next: OutputTab) {
    setTab(next)
    setSearch('')
    setPage(1)
    if (next === 'command' && expanded.size === 0) setExpanded(defaultExpansion(plan))
  }

  function toggleNode(localId: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(localId)) next.delete(localId)
      else next.add(localId)
      return next
    })
  }

  function expandAll() {
    setExpanded(new Set(plan.users.map((user) => user.localId)))
  }

  function collapseAll() {
    setExpanded(defaultExpansion(plan))
  }

  function detailValue(key: string, value: unknown) {
    if (key === 'managerLocalId' || key === 'ownerLocalId') {
      const person = typeof value === 'string' ? userById.get(value) : undefined
      return person ? `${person.displayName} (${person.jobTitle})` : 'None'
    }
    if (key === 'linkedGroupLocalId') {
      const group = typeof value === 'string' ? groupById.get(value) : undefined
      return group ? `${group.displayName} (${group.kind})` : 'Direct assignment'
    }
    if (key === 'memberLocalIds' && Array.isArray(value)) return `${value.length} assigned`
    if (Array.isArray(value)) return value.join(', ') || 'None'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    return String(value ?? 'Not set')
  }

  return (
    <div className="console-shell">
      <header className="masthead">
        <div className="brand">
          <span className="brand-sigil" aria-hidden="true" />
          <span className="brand-text">
            <strong>Tenant Forge</strong>
            <small>Entra ID population script generator</small>
          </span>
        </div>

        <div className="masthead-readout">
          <div className="readout">
            <span>Target</span>
            <strong>{plan.config.domain}</strong>
          </div>
          <div className="readout">
            <span>Seed</span>
            <strong>{plan.config.seed}</strong>
          </div>
          <div className="readout">
            <span>Objects</span>
            <strong>{plan.summary.users + plan.summary.groups + plan.resources.length}</strong>
          </div>
        </div>
      </header>

      <div className="console-grid">
        <aside className="control-column">
          <section className="panel control-panel">
            <div className="panel-head">
              <h2>Generation parameters</h2>
              <span className="panel-tag">Star Wars</span>
            </div>

            <label className="field">
              <span className="field-label">Verified domain</span>
              <input
                className={domainError ? 'invalid' : ''}
                value={config.domain}
                onChange={(event) => updateConfig('domain', event.target.value)}
                placeholder="contoso.onmicrosoft.com"
                spellCheck={false}
              />
              {domainError && <small className="field-error">{domainError}</small>}
            </label>

            <label className="field">
              <span className="field-label">Seed</span>
              <input
                value={config.seed}
                onChange={(event) => updateConfig('seed', event.target.value)}
                placeholder="binary-sunset"
                spellCheck={false}
              />
            </label>

            <div className="field-pair">
              <label className="field">
                <span className="field-label">Users</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={config.userCount}
                  onChange={(event) => updateConfig('userCount', Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span className="field-label">Groups</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={config.groupCount}
                  onChange={(event) => updateConfig('groupCount', Number(event.target.value))}
                />
              </label>
            </div>

            <p className="roster-hint">
              {config.userCount > NAMED_CHARACTER_COUNT ? (
                <>
                  {NAMED_CHARACTER_COUNT} named characters, then{' '}
                  {config.userCount - NAMED_CHARACTER_COUNT} trooper designations (CT-1234).
                </>
              ) : (
                <>Roster holds {NAMED_CHARACTER_COUNT} named characters from the films and series.</>
              )}
            </p>

            <label className="field">
              <span className="field-label">
                Microsoft 365 share
                <em>
                  {estimatedM365} unified / {config.groupCount - estimatedM365} security
                </em>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={config.m365Percentage}
                onChange={(event) => updateConfig('m365Percentage', Number(event.target.value))}
              />
            </label>

            <label className="field">
              <span className="field-label">
                Span of control
                <em>{config.spanOfControl} reports per manager</em>
              </span>
              <input
                type="range"
                min={2}
                max={12}
                value={config.spanOfControl}
                onChange={(event) => updateConfig('spanOfControl', Number(event.target.value))}
              />
            </label>

            <div className="field-pair">
              <label className="field">
                <span className="field-label">Teams</span>
                <input
                  type="number"
                  min={0}
                  max={estimatedM365}
                  value={config.teamCount}
                  onChange={(event) => updateConfig('teamCount', Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span className="field-label">Admin units</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={config.adminUnitCount}
                  onChange={(event) => updateConfig('adminUnitCount', Number(event.target.value))}
                />
              </label>
            </div>

            <label className="switch-row">
              <input
                type="checkbox"
                checked={config.includeSites}
                onChange={(event) => updateConfig('includeSites', event.target.checked)}
              />
              <span>Group-connected SharePoint sites</span>
            </label>

            <button className="button primary" type="button" onClick={handleGenerate}>
              <RefreshCw size={15} aria-hidden="true" />
              Generate plan
            </button>
          </section>

          <section className="panel export-panel">
            <div className="panel-head">
              <h2>Population script</h2>
            </div>
            <p className="panel-note">
              This site builds a Microsoft Graph PowerShell script that populates an existing Entra ID
              tenant. It never creates a tenant and never contacts one. Run the script yourself with{' '}
              <code>-WhatIf</code> first.
            </p>
            <button className="button ghost" type="button" onClick={() => downloadPowerShellScript(plan)}>
              <FileCode2 size={15} aria-hidden="true" />
              Population script (.ps1)
            </button>
            <button className="button ghost" type="button" onClick={() => downloadPlanJson(plan)}>
              <FileJson size={15} aria-hidden="true" />
              Plan JSON (redacted)
            </button>
            <button className="button ghost warn" type="button" onClick={() => downloadCredentialsCsv(plan)}>
              <FileKey2 size={15} aria-hidden="true" />
              Credentials CSV
            </button>
          </section>

          <section className="panel export-panel">
            <div className="panel-head">
              <h2>Script requirements</h2>
              <span className="panel-tag">Graph only</span>
            </div>
            <ul className="requirement-list">
              <li className="ok">
                <Check size={13} aria-hidden="true" />
                <span>
                  <strong>Microsoft Graph PowerShell SDK v2+</strong>
                  <code>Install-Module Microsoft.Graph.Authentication</code>
                </span>
              </li>
              <li className="ok">
                <Check size={13} aria-hidden="true" />
                <span>
                  <strong>PowerShell 5.1 or later</strong>
                  <small>PowerShell 7 recommended</small>
                </span>
              </li>
              <li className="ok">
                <Check size={13} aria-hidden="true" />
                <span>
                  <strong>Graph v1.0 REST endpoints</strong>
                  <small>Called through Invoke-MgGraphRequest</small>
                </span>
              </li>
              <li className="no">
                <Ban size={13} aria-hidden="true" />
                <span>
                  <strong>No legacy modules</strong>
                  <small>AzureAD, AzureADPreview, MSOnline and AzureRM are never used, and the script
                  refuses to run if they are loaded</small>
                </span>
              </li>
            </ul>
          </section>
        </aside>

        <main className="output-column">
          <section className="metric-strip">
            <article className="metric">
              <Users size={16} aria-hidden="true" />
              <span>Identities</span>
              <strong>{plan.summary.users}</strong>
            </article>
            <article className="metric">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Unified groups</span>
              <strong>{plan.summary.m365Groups}</strong>
            </article>
            <article className="metric">
              <Shield size={16} aria-hidden="true" />
              <span>Security groups</span>
              <strong>{plan.summary.securityGroups}</strong>
            </article>
            <article className="metric">
              <Boxes size={16} aria-hidden="true" />
              <span>Resources</span>
              <strong>{plan.resources.length}</strong>
            </article>
            <article className="metric">
              <Layers size={16} aria-hidden="true" />
              <span>Command tiers</span>
              <strong>{plan.hierarchy.depth}</strong>
            </article>
            <article className="metric">
              <Network size={16} aria-hidden="true" />
              <span>Managers</span>
              <strong>{plan.hierarchy.managerCount}</strong>
            </article>          </section>

          <section className="panel output-panel">
            <div className="output-toolbar">
              <div className="tabs" role="tablist" aria-label="Generated objects">
                {(
                  [
                    ['roster', 'Roster', plan.users.length],
                    ['groups', 'Groups', plan.groups.length],
                    ['resources', 'Resources', plan.resources.length],
                    ['command', 'Command chain', plan.hierarchy.depth],
                  ] as const
                ).map(([id, label, count]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={tab === id ? 'active' : ''}
                    onClick={() => switchTab(id)}
                  >
                    {label}
                    <em>{count}</em>
                  </button>
                ))}
              </div>

              {tab === 'command' ? (
                <div className="tree-controls">
                  <button type="button" onClick={expandAll}>
                    <Plus size={13} aria-hidden="true" />
                    Expand
                  </button>
                  <button type="button" onClick={collapseAll}>
                    <Minus size={13} aria-hidden="true" />
                    Collapse
                  </button>
                </div>
              ) : (
                <label className="search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    placeholder={`Filter ${tab}`}
                    aria-label={`Filter ${tab}`}
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setPage(1)
                    }}
                  />
                </label>
              )}
            </div>

            <div className="output-body">
              {tab === 'roster' && (
                <table>
                  <thead>
                    <tr>
                      <th>Identity</th>
                      <th>Rank</th>
                      <th>Division</th>
                      <th>Reports to</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {(pageRows as TenantUser[]).map((user) => (
                      <tr key={user.localId}>
                        <td>
                          <div className="identity">
                            <span className="sigil">{initials(user.displayName)}</span>
                            <span>
                              <strong>{user.displayName}</strong>
                              <small>{user.userPrincipalName}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="level-chip">L{user.managementLevel}</span>
                          {user.jobTitle}
                        </td>
                        <td>{user.department}</td>
                        <td>
                          {user.managerLocalId
                            ? userById.get(user.managerLocalId)?.displayName ?? '—'
                            : 'Top of chain'}
                        </td>
                        <td>
                          <button
                            className="inspect"
                            type="button"
                            onClick={() => setSelection({ type: 'Identity', data: user })}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'groups' && (
                <table>
                  <thead>
                    <tr>
                      <th>Group</th>
                      <th>Type</th>
                      <th>Visibility</th>
                      <th>Members</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {(pageRows as TenantGroup[]).map((group) => (
                      <tr key={group.localId}>
                        <td>
                          <strong>{group.displayName}</strong>
                          <small className="cell-sub">{group.mailNickname}</small>
                        </td>
                        <td>
                          <span className={`badge ${group.kind === 'Security' ? 'amber' : ''}`}>{group.kind}</span>
                        </td>
                        <td>{group.visibility ?? 'Assigned'}</td>
                        <td>{group.memberLocalIds.length}</td>
                        <td>
                          <button
                            className="inspect"
                            type="button"
                            onClick={() => setSelection({ type: 'Group', data: group })}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'resources' && (
                <table>
                  <thead>
                    <tr>
                      <th>Resource</th>
                      <th>Type</th>
                      <th>Linked group</th>
                      <th>Members</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {(pageRows as TenantResource[]).map((resource) => (
                      <tr key={resource.localId}>
                        <td>
                          <strong>{resource.displayName}</strong>
                          <small className="cell-sub">{resource.description}</small>
                        </td>
                        <td>
                          <span className="badge">{resource.kind}</span>
                        </td>
                        <td>
                          {resource.linkedGroupLocalId
                            ? groupById.get(resource.linkedGroupLocalId)?.displayName ?? resource.linkedGroupLocalId
                            : 'Direct'}
                        </td>
                        <td>{resource.memberLocalIds.length}</td>
                        <td>
                          <button
                            className="inspect"
                            type="button"
                            onClick={() => setSelection({ type: 'Resource', data: resource })}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'command' && (
                <div className="command-tree">
                  {commandRows.map(({ user, depth, hasReports }) => (
                    <div
                      className="tree-row"
                      key={user.localId}
                      style={{ paddingLeft: `${12 + depth * 22}px` }}
                    >
                      {hasReports ? (
                        <button
                          className="tree-toggle"
                          type="button"
                          onClick={() => toggleNode(user.localId)}
                          aria-expanded={expanded.has(user.localId)}
                          aria-label={`${expanded.has(user.localId) ? 'Collapse' : 'Expand'} ${user.displayName}`}
                        >
                          {expanded.has(user.localId) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                      ) : (
                        <span className="tree-leaf" aria-hidden="true" />
                      )}
                      <span className="level-chip">L{user.managementLevel}</span>
                      <button
                        className="tree-name"
                        type="button"
                        onClick={() => setSelection({ type: 'Identity', data: user })}
                      >
                        {user.displayName}
                      </button>
                      <span className="tree-title">{user.jobTitle}</span>
                      <span className="tree-division">{user.department}</span>
                      {hasReports && (
                        <span className="tree-count">
                          {(reportsByManager.get(user.localId) ?? []).length} direct ·{' '}
                          {subtreeSize.get(user.localId) ?? 0} total
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {tab !== 'command' && pageRows.length === 0 && (
                <div className="empty">
                  <Search size={22} aria-hidden="true" />
                  <p>No objects match that filter.</p>
                </div>
              )}
            </div>

            {tab !== 'command' && (
              <div className="output-footer">
                <span>
                  {filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredRows.length)} of {filteredRows.length}
                </span>
                <div className="pager">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={currentPage === 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <span>
                    {currentPage} / {pageCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={currentPage === pageCount}
                    onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </main>
      </div>

      {selection && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setSelection(undefined)}>
          <section
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="drawer-head">
              <div>
                <span className="panel-tag">{selection.type}</span>
                <h2 id="drawer-title">{selection.data.displayName}</h2>
              </div>
              <button type="button" onClick={() => setSelection(undefined)} aria-label="Close details">
                <X size={18} />
              </button>
            </div>
            <dl className="drawer-list">
              {Object.entries(selection.data)
                .filter(([key]) => key !== 'password')
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{fieldLabels[key] ?? key}</dt>
                    <dd>{detailValue(key, value)}</dd>
                  </div>
                ))}
            </dl>
            {'userPrincipalName' in selection.data && (
              <p className="drawer-note">
                Temporary password is hidden here. Use the credentials CSV export for secure handoff.
              </p>
            )}
          </section>
        </div>
      )}

      <footer className="console-footer">
        <span>
          <Download size={13} aria-hidden="true" />
          Built locally in your browser · no tenant connection · populates an existing test tenant
        </span>
        <span>Star Wars naming is a fan-made test-data theme, not affiliated with Lucasfilm or Disney.</span>
      </footer>
    </div>
  )
}

export default App

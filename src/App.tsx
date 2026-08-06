import { useMemo, useState } from 'react'
import {
  Boxes,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Database,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FileKey2,
  Globe2,
  KeyRound,
  Moon,
  Radio,
  Rocket,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TriangleAlert,
  UserRound,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import { downloadCredentialsCsv, downloadPlanJson, downloadPowerShellScript } from './lib/exports'
import { generateTenantPlan, isValidTenantDomain } from './lib/generator'
import type {
  GeneratorConfig,
  TenantGroup,
  TenantPlan,
  TenantResource,
  TenantUser,
} from './types'

type AppView = 'blueprint' | 'preview' | 'deploy'
type PreviewTab = 'users' | 'groups' | 'resources'
type DetailSelection =
  | { type: 'User'; data: TenantUser }
  | { type: 'Group'; data: TenantGroup }
  | { type: 'Resource'; data: TenantResource }

const defaultConfig: GeneratorConfig = {
  themeId: 'star-wars',
  domain: 'galactic-lab.onmicrosoft.com',
  seed: 'binary-sunset',
  userCount: 100,
  groupCount: 100,
  m365Percentage: 60,
  teamCount: 12,
  adminUnitCount: 8,
  includeSites: true,
}

const navigation = [
  { id: 'blueprint' as const, label: 'Blueprint', icon: SlidersHorizontal, description: 'Shape the tenant' },
  { id: 'preview' as const, label: 'Manifest', icon: Eye, description: 'Inspect every object' },
  { id: 'deploy' as const, label: 'Launch bay', icon: Rocket, description: 'Export admin files' },
]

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
  managerLocalId: 'Manager plan ID',
  description: 'Description',
  kind: 'Object type',
  visibility: 'Visibility',
  mailEnabled: 'Mail enabled',
  securityEnabled: 'Security enabled',
  groupTypes: 'Group types',
  ownerLocalId: 'Owner plan ID',
  memberLocalIds: 'Member plan IDs',
  linkedGroupLocalId: 'Linked group plan ID',
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value)
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function App() {
  const [view, setView] = useState<AppView>('blueprint')
  const [config, setConfig] = useState<GeneratorConfig>(defaultConfig)
  const [plan, setPlan] = useState<TenantPlan>(() => generateTenantPlan(defaultConfig))
  const [domainError, setDomainError] = useState('')
  const [previewTab, setPreviewTab] = useState<PreviewTab>('users')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState<DetailSelection>()
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  const estimatedM365Groups = Math.round((config.groupCount * config.m365Percentage) / 100)
  const pageSize = 10

  const filteredPreview = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (previewTab === 'users') {
      return plan.users.filter(
        (user) =>
          !query ||
          [user.displayName, user.userPrincipalName, user.department, user.jobTitle].some((value) =>
            value.toLowerCase().includes(query),
          ),
      )
    }
    if (previewTab === 'groups') {
      return plan.groups.filter(
        (group) =>
          !query ||
          [group.displayName, group.description, group.kind].some((value) =>
            value.toLowerCase().includes(query),
          ),
      )
    }
    return plan.resources.filter(
      (resource) =>
        !query ||
        [resource.displayName, resource.description, resource.kind].some((value) =>
          value.toLowerCase().includes(query),
        ),
    )
  }, [plan, previewTab, search])

  const pageCount = Math.max(1, Math.ceil(filteredPreview.length / pageSize))
  const pageRows = filteredPreview.slice((page - 1) * pageSize, page * pageSize)

  function updateConfig<K extends keyof GeneratorConfig>(key: K, value: GeneratorConfig[K]) {
    setConfig((current) => ({ ...current, [key]: value }))
  }

  function handleGenerate() {
    if (!isValidTenantDomain(config.domain)) {
      setDomainError('Enter a valid verified tenant domain, such as contoso.onmicrosoft.com.')
      return
    }
    setDomainError('')
    const nextPlan = generateTenantPlan(config)
    setPlan(nextPlan)
    setConfig(nextPlan.config)
    setSearch('')
    setPage(1)
    setPreviewTab('users')
    setView('preview')
  }

  function switchPreviewTab(tab: PreviewTab) {
    setPreviewTab(tab)
    setSearch('')
    setPage(1)
  }

  function toggleTheme() {
    const nextTheme = isDark ? 'light' : 'dark'
    document.documentElement.dataset.theme = nextTheme
    setIsDark(!isDark)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <Sparkles size={21} />
          </div>
          <div>
            <strong>Tenant Forge</strong>
            <span>Microsoft 365 lab foundry</span>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary">
          <span className="nav-label">Mission control</span>
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button
                className={`nav-item ${view === item.id ? 'active' : ''}`}
                key={item.id}
                onClick={() => setView(item.id)}
                type="button"
              >
                <Icon size={19} aria-hidden="true" />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>
                {view === item.id && <ChevronRight size={16} aria-hidden="true" />}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-signal">
          <div className="signal-line">
            <Radio size={15} aria-hidden="true" />
            <span>Static-host ready</span>
          </div>
          <strong>Secrets stay out of orbit.</strong>
          <p>This site never connects to Microsoft Entra ID. It only generates files for an administrator.</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Tenant Forge 365</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{navigation.find((item) => item.id === view)?.label}</strong>
          </div>
          <div className="topbar-actions">
            <span className="plan-chip">
              <span className="status-dot" />
              {plan.summary.users + plan.summary.groups} directory objects staged
            </span>
            <button className="icon-button" type="button" onClick={toggleTheme} aria-label="Toggle color theme">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <div className="content-wrap">
          {view === 'blueprint' && (
            <>
              <section className="hero-panel">
                <div className="hero-copy">
                  <span className="eyebrow">
                    <Sparkles size={15} aria-hidden="true" />
                    Star Wars saga preset
                  </span>
                  <h1>Build a galaxy-sized test tenant in minutes.</h1>
                  <p>
                    Generate profile-rich users, mixed groups, Teams, sites, and administrative units with one
                    deterministic theme blueprint.
                  </p>
                  <div className="hero-actions">
                    <button className="primary-button" type="button" onClick={handleGenerate}>
                      <WandSparkles size={18} aria-hidden="true" />
                      Generate tenant manifest
                    </button>
                    <button className="secondary-button" type="button" onClick={() => setView('preview')}>
                      <Eye size={18} aria-hidden="true" />
                      Review current manifest
                    </button>
                  </div>
                </div>
                <div className="orbit-visual" aria-hidden="true">
                  <div className="orbit-ring orbit-one" />
                  <div className="orbit-ring orbit-two" />
                  <div className="orbit-core">
                    <strong>{formatNumber(config.userCount + config.groupCount)}</strong>
                    <span>objects</span>
                  </div>
                  <span className="orbit-node node-one"><UserRound size={15} /></span>
                  <span className="orbit-node node-two"><Shield size={15} /></span>
                  <span className="orbit-node node-three"><Boxes size={15} /></span>
                </div>
              </section>

              <section className="stat-grid" aria-label="Blueprint summary">
                <article className="stat-card">
                  <div className="stat-icon"><Users size={19} /></div>
                  <div><span>Users</span><strong>{formatNumber(config.userCount)}</strong></div>
                  <small>Profile-rich identities</small>
                </article>
                <article className="stat-card">
                  <div className="stat-icon"><ShieldCheck size={19} /></div>
                  <div><span>Groups</span><strong>{formatNumber(config.groupCount)}</strong></div>
                  <small>{estimatedM365Groups} M365 / {config.groupCount - estimatedM365Groups} security</small>
                </article>
                <article className="stat-card">
                  <div className="stat-icon"><Boxes size={19} /></div>
                  <div><span>Resources</span><strong>{formatNumber(config.teamCount + config.adminUnitCount + (config.includeSites ? estimatedM365Groups : 0))}</strong></div>
                  <small>Teams, sites, admin units</small>
                </article>
                <article className="stat-card">
                  <div className="stat-icon"><KeyRound size={19} /></div>
                  <div><span>Auth model</span><strong>Delegated</strong></div>
                  <small>Admin consent required</small>
                </article>
              </section>

              <section className="workspace-grid">
                <article className="panel blueprint-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="section-kicker">Blueprint settings</span>
                      <h2>Shape your galactic directory</h2>
                      <p>Every generation is repeatable from the same seed; passwords remain unique.</p>
                    </div>
                    <Settings2 size={22} aria-hidden="true" />
                  </div>

                  <div className="form-grid">
                    <label className="field full-field">
                      <span>Verified tenant domain</span>
                      <div className={`input-shell ${domainError ? 'invalid' : ''}`}>
                        <Globe2 size={17} aria-hidden="true" />
                        <input
                          value={config.domain}
                          onChange={(event) => updateConfig('domain', event.target.value)}
                          onBlur={() =>
                            setDomainError(
                              isValidTenantDomain(config.domain)
                                ? ''
                                : 'Enter a valid verified tenant domain, such as contoso.onmicrosoft.com.',
                            )
                          }
                          placeholder="contoso.onmicrosoft.com"
                          aria-describedby={domainError ? 'domain-error' : 'domain-help'}
                        />
                      </div>
                      <small id={domainError ? 'domain-error' : 'domain-help'} className={domainError ? 'field-error' : ''}>
                        {domainError || 'User principal names are generated against this domain.'}
                      </small>
                    </label>

                    <label className="field">
                      <span>Generation seed</span>
                      <input
                        value={config.seed}
                        onChange={(event) => updateConfig('seed', event.target.value)}
                        placeholder="binary-sunset"
                      />
                      <small>Repeat the same names and group mix.</small>
                    </label>

                    <label className="field">
                      <span>Theme preset</span>
                      <div className="select-shell">
                        <select value={config.themeId} disabled aria-label="Theme preset">
                          <option value="star-wars">Star Wars Saga</option>
                        </select>
                        <span>Active</span>
                      </div>
                      <small>Original lab copy with saga-inspired data.</small>
                    </label>

                    <label className="field range-field">
                      <span><span>Users</span><strong>{config.userCount}</strong></span>
                      <input
                        type="range"
                        min="1"
                        max="500"
                        value={config.userCount}
                        onChange={(event) => updateConfig('userCount', Number(event.target.value))}
                      />
                      <small>1 to 500 test identities.</small>
                    </label>

                    <label className="field range-field">
                      <span><span>Groups</span><strong>{config.groupCount}</strong></span>
                      <input
                        type="range"
                        min="1"
                        max="500"
                        value={config.groupCount}
                        onChange={(event) => updateConfig('groupCount', Number(event.target.value))}
                      />
                      <small>Microsoft 365 and security groups.</small>
                    </label>

                    <label className="field range-field full-field">
                      <span>
                        <span>Microsoft 365 group share</span>
                        <strong>{config.m365Percentage}%</strong>
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={config.m365Percentage}
                        onChange={(event) => updateConfig('m365Percentage', Number(event.target.value))}
                      />
                      <div className="range-legend">
                        <span>{estimatedM365Groups} Microsoft 365</span>
                        <span>{config.groupCount - estimatedM365Groups} security</span>
                      </div>
                    </label>

                    <label className="field">
                      <span>Teams to provision</span>
                      <input
                        type="number"
                        min="0"
                        max={estimatedM365Groups}
                        value={config.teamCount}
                        onChange={(event) => updateConfig('teamCount', Number(event.target.value))}
                      />
                      <small>Backed by generated Microsoft 365 groups.</small>
                    </label>

                    <label className="field">
                      <span>Administrative units</span>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={config.adminUnitCount}
                        onChange={(event) => updateConfig('adminUnitCount', Number(event.target.value))}
                      />
                      <small>Delegated administration boundaries.</small>
                    </label>
                  </div>

                  <label className="toggle-row">
                    <span className="toggle-copy">
                      <span className="toggle-icon"><Building2 size={18} /></span>
                      <span>
                        <strong>Include group-connected SharePoint sites</strong>
                        <small>Sites are automatically provisioned with Microsoft 365 groups.</small>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={config.includeSites}
                      onChange={(event) => updateConfig('includeSites', event.target.checked)}
                    />
                  </label>

                  <div className="panel-footer">
                    <div className="readiness">
                      <CircleCheck size={17} aria-hidden="true" />
                      <span>Blueprint ready for a test tenant</span>
                    </div>
                    <button className="primary-button" type="button" onClick={handleGenerate}>
                      Generate {formatNumber(config.userCount + config.groupCount)} objects
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </div>
                </article>

                <aside className="panel theme-dossier">
                  <div className="dossier-header">
                    <span className="section-kicker">Theme dossier</span>
                    <span className="theme-badge">Active preset</span>
                  </div>
                  <div className="theme-emblem" aria-hidden="true">
                    <Sparkles size={32} />
                  </div>
                  <h2>Star Wars Saga</h2>
                  <p>Identity and collaboration data spanning factions, planets, fleets, archives, and operations.</p>

                  <div className="coverage-list">
                    {[
                      ['Identity profiles', '20+ populated attributes'],
                      ['Group topology', 'Owners and member rosters'],
                      ['Collaboration', 'Teams and connected sites'],
                      ['Administration', 'Sector-based admin units'],
                    ].map(([label, value]) => (
                      <div className="coverage-item" key={label}>
                        <span><Check size={15} />{label}</span>
                        <small>{value}</small>
                      </div>
                    ))}
                  </div>

                  <div className="dossier-note">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <p><strong>Test tenant only.</strong> Generated names and credentials are fictional lab data. Review before deployment.</p>
                  </div>
                </aside>
              </section>
            </>
          )}

          {view === 'preview' && (
            <section className="manifest-view">
              <div className="page-heading">
                <div>
                  <span className="eyebrow"><Database size={15} />Generated manifest</span>
                  <h1>Review every object before launch.</h1>
                  <p>Generated {new Date(plan.generatedAt).toLocaleString()} from seed <code>{plan.config.seed}</code>.</p>
                </div>
                <button className="primary-button" type="button" onClick={() => setView('deploy')}>
                  Open launch bay
                  <Rocket size={18} />
                </button>
              </div>

              <div className="manifest-summary">
                <div><Users size={18} /><span>Users</span><strong>{plan.summary.users}</strong></div>
                <div><ShieldCheck size={18} /><span>M365 groups</span><strong>{plan.summary.m365Groups}</strong></div>
                <div><Shield size={18} /><span>Security</span><strong>{plan.summary.securityGroups}</strong></div>
                <div><Boxes size={18} /><span>Resources</span><strong>{plan.resources.length}</strong></div>
              </div>

              <article className="panel manifest-panel">
                <div className="manifest-toolbar">
                  <div className="tabs" role="tablist" aria-label="Manifest object type">
                    {([
                      ['users', 'Users', plan.users.length],
                      ['groups', 'Groups', plan.groups.length],
                      ['resources', 'Resources', plan.resources.length],
                    ] as const).map(([id, label, count]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={previewTab === id}
                        className={previewTab === id ? 'active' : ''}
                        onClick={() => switchPreviewTab(id)}
                      >
                        {label}<span>{count}</span>
                      </button>
                    ))}
                  </div>
                  <label className="search-box">
                    <Search size={17} aria-hidden="true" />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value)
                        setPage(1)
                      }}
                      placeholder={`Search ${previewTab}`}
                      aria-label={`Search ${previewTab}`}
                    />
                  </label>
                </div>

                <div className="table-wrap">
                  {previewTab === 'users' && (
                    <table>
                      <thead><tr><th>Identity</th><th>Role</th><th>Department</th><th>Location</th><th /></tr></thead>
                      <tbody>
                        {(pageRows as TenantUser[]).map((user) => (
                          <tr key={user.localId}>
                            <td>
                              <div className="identity-cell">
                                <span className="avatar">{initials(user.displayName)}</span>
                                <span><strong>{user.displayName}</strong><small>{user.userPrincipalName}</small></span>
                              </div>
                            </td>
                            <td>{user.jobTitle}</td>
                            <td>{user.department}</td>
                            <td>{user.city}</td>
                            <td><button className="row-action" type="button" onClick={() => setSelection({ type: 'User', data: user })}>Inspect</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {previewTab === 'groups' && (
                    <table>
                      <thead><tr><th>Group</th><th>Type</th><th>Visibility</th><th>Members</th><th /></tr></thead>
                      <tbody>
                        {(pageRows as TenantGroup[]).map((group) => (
                          <tr key={group.localId}>
                            <td><strong>{group.displayName}</strong><small className="table-subtext">{group.mailNickname}</small></td>
                            <td><span className={`object-badge ${group.kind === 'Security' ? 'security' : ''}`}>{group.kind}</span></td>
                            <td>{group.visibility ?? 'Assigned'}</td>
                            <td>{group.memberLocalIds.length}</td>
                            <td><button className="row-action" type="button" onClick={() => setSelection({ type: 'Group', data: group })}>Inspect</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {previewTab === 'resources' && (
                    <table>
                      <thead><tr><th>Resource</th><th>Type</th><th>Linked group</th><th>Members</th><th /></tr></thead>
                      <tbody>
                        {(pageRows as TenantResource[]).map((resource) => (
                          <tr key={resource.localId}>
                            <td><strong>{resource.displayName}</strong><small className="table-subtext">{resource.description}</small></td>
                            <td><span className="object-badge">{resource.kind}</span></td>
                            <td>{resource.linkedGroupLocalId ?? 'Direct'}</td>
                            <td>{resource.memberLocalIds.length}</td>
                            <td><button className="row-action" type="button" onClick={() => setSelection({ type: 'Resource', data: resource })}>Inspect</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {pageRows.length === 0 && (
                    <div className="empty-state">
                      <Search size={28} />
                      <strong>No matching objects</strong>
                      <span>Try a different search term.</span>
                    </div>
                  )}
                </div>

                <div className="pagination">
                  <span>Showing {filteredPreview.length === 0 ? 0 : (page - 1) * pageSize + 1}-{Math.min(page * pageSize, filteredPreview.length)} of {filteredPreview.length}</span>
                  <div>
                    <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={17} /></button>
                    <span>Page {page} of {pageCount}</span>
                    <button type="button" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={page === pageCount} aria-label="Next page"><ChevronRight size={17} /></button>
                  </div>
                </div>
              </article>
            </section>
          )}

          {view === 'deploy' && (
            <section className="deploy-view">
              <div className="page-heading">
                <div>
                  <span className="eyebrow"><Rocket size={15} />Launch bay</span>
                  <h1>Hand the controls to your administrator.</h1>
                  <p>Tenant Forge only generates files. It never signs in to, reads from, or writes to Microsoft Entra ID.</p>
                </div>
                <span className="safety-pill"><ShieldCheck size={17} />Offline from your tenant</span>
              </div>

              <div className="deploy-grid">
                <article className="panel export-panel">
                  <div className="panel-heading compact">
                    <div>
                      <span className="section-kicker">Portable package</span>
                      <h2>Export and run on your terms</h2>
                    </div>
                    <Download size={22} />
                  </div>

                  <div className="export-list">
                    <button type="button" onClick={() => downloadPlanJson(plan)}>
                      <span className="export-icon"><FileJson size={21} /></span>
                      <span><strong>Redacted plan JSON</strong><small>Full topology without temporary passwords.</small></span>
                      <Download size={17} />
                    </button>
                    <button type="button" onClick={() => downloadPowerShellScript(plan)}>
                      <span className="export-icon"><FileCode2 size={21} /></span>
                      <span><strong>Admin deployment script</strong><small>Reviewable Microsoft Graph PowerShell with WhatIf support.</small></span>
                      <Download size={17} />
                    </button>
                    <button type="button" className="sensitive-export" onClick={() => downloadCredentialsCsv(plan)}>
                      <span className="export-icon"><FileKey2 size={21} /></span>
                      <span><strong>Credential CSV</strong><small>Sensitive: contains one-time test passwords.</small></span>
                      <Download size={17} />
                    </button>
                  </div>

                  <div className="code-hint">
                    <code>.\tenant-forge-*-deploy.ps1 -WhatIf</code>
                    <span>Start with a dry run before removing <strong>-WhatIf</strong>.</span>
                  </div>
                </article>

                <article className="panel runbook-panel">
                  <div className="panel-heading compact">
                    <div>
                      <span className="section-kicker">Administrator runbook</span>
                      <h2>Review, dry-run, then execute</h2>
                    </div>
                    <ShieldCheck size={22} />
                  </div>

                  <div className="offline-assurance">
                    <span className="offline-icon"><ShieldCheck size={21} /></span>
                    <div>
                      <strong>No tenant connection</strong>
                      <p>The generated script is the only component that calls Microsoft Graph, and only after an administrator runs it locally.</p>
                    </div>
                  </div>

                  <ol className="runbook-steps">
                    <li><span>1</span><div><strong>Download the script</strong><small>Save the PowerShell file in a secure admin location.</small></div></li>
                    <li><span>2</span><div><strong>Inspect the contents</strong><small>Review the embedded plan, permissions, and create operations.</small></div></li>
                    <li><span>3</span><div><strong>Run the dry-run</strong><small><code>.\tenant-forge-*-deploy.ps1 -WhatIf</code></small></div></li>
                    <li><span>4</span><div><strong>Execute as an administrator</strong><small>Remove <code>-WhatIf</code> only after the output is approved.</small></div></li>
                  </ol>

                  <button className="primary-button full-button" type="button" onClick={() => downloadPowerShellScript(plan)}>
                    <FileCode2 size={18} />
                    Download admin script
                  </button>
                </article>
              </div>

              <div className="deployment-notice">
                <TriangleAlert size={19} />
                <p><strong>Use a disposable test tenant.</strong> The downloaded script creates directory objects when an administrator runs it and does not provide automatic rollback.</p>
              </div>
            </section>
          )}
        </div>
      </main>

      {selection && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelection(undefined)}>
          <section
            className="detail-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <div>
                <span className="section-kicker">{selection.type} detail</span>
                <h2 id="detail-title">{selection.data.displayName}</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setSelection(undefined)} aria-label="Close details"><X size={19} /></button>
            </div>
            <div className="detail-list">
              {Object.entries(selection.data)
                .filter(([key]) => key !== 'password')
                .map(([key, value]) => (
                  <div key={key}>
                    <span>{fieldLabels[key] ?? key}</span>
                    <strong>
                      {Array.isArray(value)
                        ? value.join(', ') || 'None'
                        : typeof value === 'boolean'
                          ? value ? 'Yes' : 'No'
                          : String(value ?? 'Not set')}
                    </strong>
                  </div>
                ))}
            </div>
            {'userPrincipalName' in selection.data && (
              <div className="drawer-note"><KeyRound size={17} /><span>Temporary password is intentionally hidden. Use the credential export for secure handoff.</span></div>
            )}
          </section>
        </div>
      )}

    </div>
  )
}

export default App

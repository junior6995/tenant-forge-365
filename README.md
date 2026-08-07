# Tenant Forge 365

Tenant Forge 365 is a static, GitHub Pages-hosted generator that builds a **Microsoft Graph PowerShell script for populating an existing Microsoft Entra ID tenant**. It does not create tenants and never connects to one. Its Star Wars preset produces profile-rich users, a real management hierarchy, mixed Microsoft 365 and security groups, Teams, group-connected SharePoint sites, and administrative units.

**Live site:** https://junior6995.github.io/tenant-forge-365/

## Features

- Single-screen technical console — set parameters, generate, export
- Deterministic generation from a seed for 1–500 users and 1–500 groups
- Real management chain built from a configurable span of control, with rank titles, divisions, and `manager` references
- Rich user profiles: rank, division, office, locale, contact details, and employee metadata
- Configurable Microsoft 365 / security group mix with leaders as owners
- Team, SharePoint site, and administrative-unit definitions
- Exports: Entra ID population script (`.ps1`), redacted plan JSON, credentials CSV
- Dark-only interface with no external requests and no tenant connection

## Script requirements

The generated script targets **modern tooling only**:

| Requirement | Detail |
| --- | --- |
| Microsoft Graph PowerShell SDK | v2.0.0 or later (`Microsoft.Graph.Authentication`), enforced by `#Requires` and a runtime version check |
| PowerShell | 5.1 or later; PowerShell 7 recommended |
| API surface | Microsoft Graph `v1.0` REST endpoints via `Invoke-MgGraphRequest` |
| Legacy modules | **Not used.** `AzureAD`, `AzureADPreview`, `MSOnline` (MSOL), `MSOnlineExt`, and `AzureRM` are deprecated; the script aborts if any of them are loaded in the session |

Install or update the SDK with:

```powershell
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser
Update-Module Microsoft.Graph.Authentication
```

## Management hierarchy

Users are arranged into a breadth-first command tree, so every identity except the root reports to exactly one manager and cycles are impossible.

| Level | Rank |
| --- | --- |
| 0 | Supreme Commander |
| 1 | Grand Admiral |
| 2 | Fleet Commander |
| 3 | Squadron Leader |
| 4 | Section Chief |
| 5+ | Watch Officer |

Level‑1 leaders each own a division; everyone in their subtree inherits that division and its home planet. Identities without direct reports keep a specialist job title. The **Command chain** tab renders the resulting tree with direct and total report counts.

## Run locally

```powershell
npm install
npm run dev
```

Use `npm run lint` and `npm run build` before publishing.

## Deploy to GitHub Pages

1. Push to the `main` branch of a public repository.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The **Deploy GitHub Pages** workflow builds and publishes `dist`.

The Vite build uses relative asset paths, so project sites and custom domains both work.

## Populating a tenant

The site only generates files. Population is performed by an administrator from a local PowerShell session against a tenant that already exists:

1. Generate and review the plan in the site.
2. Download the **Population script (.ps1)**.
3. Inspect the file, then run `.\tenant-forge-*-deploy.ps1 -WhatIf`.
4. Remove `-WhatIf` once the dry-run output is approved.
5. Complete the interactive Microsoft Graph sign-in in your own PowerShell session.

The script requests these delegated scopes at run time: `User.ReadWrite.All`, `Group.ReadWrite.All`, `Directory.ReadWrite.All`, `AdministrativeUnit.ReadWrite.All`, and `Team.Create`.

## Safety

- Use a disposable test tenant only.
- Review the generated plan and script before running anything.
- Start with the `-WhatIf` switch.
- The credentials CSV and the generated script contain temporary passwords; store them securely and delete them after use.
- The script only creates objects. It never deletes or modifies existing directory objects and has no automatic rollback.

Star Wars names and terms are used as a fan-made test-data theme. This project is not affiliated with or endorsed by Lucasfilm, Disney, or Microsoft.

## License

[MIT](LICENSE)

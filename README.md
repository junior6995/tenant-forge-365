# Tenant Forge 365

Tenant Forge 365 is a static, GitHub Pages-ready Microsoft 365 test-tenant generator. Its default Star Wars Saga preset creates profile-rich users, mixed Microsoft 365 and security groups, Teams, group-connected SharePoint sites, and administrative units.

## Features

- Deterministic themed generation for 1-500 users and 1-500 groups
- Rich user profiles with roles, departments, locations, contact details, employee metadata, and manager links
- Configurable Microsoft 365/security group mix with owners and member rosters
- Team, SharePoint site, and administrative-unit plans
- Redacted JSON, credential CSV, and Microsoft Graph PowerShell exports
- No browser connection to Microsoft Entra ID or Microsoft Graph
- Responsive light/dark interface with no external images or runtime content dependencies

## Run locally

```powershell
npm install
npm run dev
```

Use `npm run lint` and `npm run build` before publishing.

## Deploy to GitHub Pages

1. Create a public GitHub repository and push this project to its `main` branch.
2. In the repository, open **Settings > Pages**.
3. Set **Source** to **GitHub Actions**.
4. Run the **Deploy GitHub Pages** workflow, or push another change to `main`.

The Vite build uses relative asset paths, so both project sites and custom domains are supported.

## Administrator deployment

The site only generates files. It never signs in to Microsoft Entra ID and never sends tenant data over the network. Deployment is performed by an administrator from a local PowerShell session:

1. Generate and review the manifest in the site.
2. Download the **Admin deployment script**.
3. Inspect the PowerShell file and run `.\tenant-forge-*-deploy.ps1 -WhatIf`.
4. Remove `-WhatIf` only after the dry-run output is approved.
5. Complete the interactive Microsoft Graph sign-in from the administrator's PowerShell session.

## Safety

- Use a disposable test tenant only.
- Review the generated manifest and script before running anything.
- Start PowerShell exports with the `-WhatIf` switch.
- Credential exports and generated PowerShell files contain temporary passwords; store them securely and delete them after use.
- The generated script only creates objects. It does not delete or modify existing directory objects and cannot provide automatic rollback.

Star Wars names and terms are used as a fan-made test-data theme. This project is not affiliated with or endorsed by Lucasfilm, Disney, or Microsoft.

## License

[MIT](LICENSE)

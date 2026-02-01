# Linear Skill for OpenClaw/Clawd

[![SecureSkills Verified](https://img.shields.io/badge/SecureSkills-Verified-6366f1)](https://secureskills.io/skills/linear)
[![Trust Score](https://img.shields.io/badge/Trust%20Score-8.5%2F10-22c55e)](https://secureskills.io/audits/linear.html)

Manage Linear issues, projects, and teams from the command line. Perfect for agents and automation workflows.

## Features

- 🔐 Secure API token storage
- 📋 List and manage issues
- 👥 Team and project management
- 🔄 Cycle/sprint tracking
- 📊 JSON output for programmatic use
- 🎨 Colorized, human-readable output

## Installation

```bash
git clone https://github.com/sincere-arjun/linear-skill.git
cd linear-skill
npm link
```

## Authentication

Get your API token from [Linear Settings → API](https://linear.app/settings/api):

```bash
linear auth --token <your-api-token>
```

Credentials are stored securely at `~/.config/linear/credentials.json` with 600 permissions.

## Usage

### User Info
```bash
linear me                    # Show current user
```

### Teams
```bash
linear teams                 # List teams
```

### Issues
```bash
linear issues                              # List recent issues
linear issues --team ENG                   # Filter by team
linear issues --state "In Progress"        # Filter by state
linear issues --assignee me                # Show my issues
linear issues --limit 50                   # Limit results
linear issues --json                       # JSON output

linear issue TEAM-123                      # Show issue details
linear issue TEAM-123 --json               # JSON output

linear issue:create --title "Bug fix" --team ENG
linear issue:create --title "Feature" --team ENG --desc "Details here" --priority 2

linear issue:update TEAM-123 --state "Done"
linear issue:update TEAM-123 --title "New title" --priority 1
```

### Projects
```bash
linear projects              # List projects
linear projects --json       # JSON output
```

### Cycles
```bash
linear cycles                # List cycles
linear cycles --team ENG     # Filter by team
```

## Security

This skill has been audited by SecureSkills:
- **Trust Score:** 8.5/10
- **Risk Level:** Medium
- **Permissions:** Network, Filesystem

See the full [audit report](AUDIT_REPORT.md) for details.

## Requirements

- Node.js 18+
- Linear API token

## License

MIT

## Support

- Issues: [GitHub Issues](https://github.com/sincere-arjun/linear-skill/issues)
- SecureSkills: [secureskills.io/skills/linear](https://secureskills.io/skills/linear)

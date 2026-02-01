# Linear Skill for OpenClaw/Clawd

Manage Linear issues, projects, and teams via CLI. Zero dependencies, secure credential storage, JSON output support.

## Installation

```bash
# From this directory
npm link

# Or use directly
node /root/clawd/linear-skill/linear.js <command>
```

## Setup

1. Get your API token: https://linear.app/settings/api
2. Authenticate:

```bash
linear auth --token <your-token>
```

Credentials are stored in `~/.config/linear/credentials.json` with 600 permissions (user-only access).

## Commands

### Authentication & User
```bash
linear auth --token <token>    # Save credentials
linear me                      # Show current user and teams
```

### Teams
```bash
linear teams                   # List all teams
```

### Issues
```bash
# List issues
linear issues                  # All issues
linear issues --team <id>      # Filter by team
linear issues --state "In Progress"  # Filter by state
linear issues --assignee me    # My issues
linear issues --limit 10       # Limit results

# Get issue details
linear issue TEAM-123          # Show issue details

# Create issue
linear issue:create --title "Fix bug" --team <id>
linear issue:create --title "New feature" --team <id> --priority 4 --assignee me

# Update issue
linear issue:update TEAM-123 --state "In Progress"
linear issue:update TEAM-123 --priority 3 --assignee <user-id>
```

### Projects
```bash
linear projects                # List all projects
```

### Cycles
```bash
linear cycles                  # List all cycles
linear cycles --team <id>      # Filter by team
```

### JSON Output
All commands support JSON output with `--json` or `-j`:

```bash
linear me --json
linear issues --json --limit 5
linear issue TEAM-123 --json
```

## Security

- **Zero dependencies** — Uses only Node.js built-in modules
- **Secure credential storage** — 600 permissions on credentials file
- **No credential logging** — Token never displayed after entry
- **Scoped API access** — Only accesses your Linear data
- **HTTPS only** — All API calls use TLS encryption

## Examples

### Quick workflow
```bash
# 1. List your teams
$ linear teams
  Engineering (ENG)
     ID: a1b2c3d4...

# 2. Create an issue
$ linear issue:create --title "Fix login bug" --team a1b2c3d4 --priority 3
✓ Created issue: ENG-42

# 3. View the issue
$ linear issue ENG-42

# 4. Update status when done
$ linear issue:update ENG-42 --state "Done"
```

### JSON automation
```bash
# Get all issues and process with jq
linear issues --json | jq '.[].identifier'

# Create issue and extract the ID
linear issue:create --title "API docs" --team <id> --json | jq -r '.identifier'
```

## API Reference

This skill uses the Linear GraphQL API:
https://developers.linear.app/docs/graphql/working-with-the-graphql-api

## Troubleshooting

**"Authentication required" error**
- Run `linear auth` with a valid token
- Check your token at https://linear.app/settings/api

**"Issue not found" error**
- Use the full identifier (e.g., `TEAM-123`)
- Check that you have access to the issue

**Rate limiting**
- Linear API has rate limits based on your plan
- The skill will show an error if you hit limits

## License

MIT

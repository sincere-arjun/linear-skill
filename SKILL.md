# linear 📊

Manage Linear issues, projects, and cycles from OpenClaw/Clawd.

## Install

```bash
# From this directory
npm link

# Or use directly
node /root/clawd/skills/linear/linear.js <command>
```

## Setup

1. Get your API token: https://linear.app/settings/api
2. Authenticate:

```bash
linear auth --token <your-token>
```

Credentials are stored in `~/.config/linear/credentials.json`.

## Commands

### Authentication
```bash
linear auth --token <token>    # Save credentials
linear me                      # Show current user
```

### Teams
```bash
linear teams                   # List all teams
```

### Issues
```bash
# List issues
linear issues
linear issues --team <id>
linear issues --state "In Progress"
linear issues --assignee me
linear issues --limit 10

# Get issue details
linear issue <identifier>      # e.g., ENG-123

# Create issue
linear issue:create --title "Task name" --team <id>
linear issue:create --title "Urgent bug" --team <id> --priority 4 --description "Details..."

# Update issue
linear issue:update <id> --state "Done"
linear issue:update <id> --priority 3 --assignee <user-id>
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
```bash
linear issues --json
linear issue ENG-123 --json
linear me --json
```

## Security

- Credentials stored with 600 permissions (user-only)
- API token grants access to your Linear workspace
- Keep your token private — it grants full workspace access

## Examples

### Daily standup prep
```bash
# Get my in-progress issues
$ linear issues --assignee me --state "In Progress"

Engineering (2 issues):
  ENG-42 Fix login redirect
     🔵 Medium | @me
  ENG-43 Update API docs
     🟡 Low | @me
```

### Sprint planning
```bash
# List backlog issues for a team
$ linear issues --team <eng-team-id> --state Backlog

# Create new sprint tasks
$ linear issue:create --title "Implement OAuth" --team <id> --priority 3
$ linear issue:create --title "Add tests" --team <id> --priority 2
```

## API Reference

Linear GraphQL API:
https://developers.linear.app/docs/graphql/working-with-the-graphql-api

## Troubleshooting

**"Authentication required" error**
- Run `linear auth` with valid credentials
- Check your token at https://linear.app/settings/api

**"Invalid token" error**
- Verify your token is correct
- Generate a new token if needed

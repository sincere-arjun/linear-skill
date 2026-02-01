#!/usr/bin/env node
/**
 * Linear Skill for OpenClaw/Clawd
 * Manage Linear issues, projects, and teams via CLI
 * 
 * Usage: linear <command> [args]
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const CONFIG_DIR = path.join(process.env.HOME || '/root', '.config', 'linear');
const CONFIG_FILE = path.join(CONFIG_DIR, 'credentials.json');

// ANSI colors
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

// Load credentials
function loadCredentials() {
  if (!fs.existsSync(CONFIG_FILE)) {
    console.error(`${C.red}Error: Linear credentials not found.${C.reset}`);
    console.error(`Run: linear auth --token <token>`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
}

// Save credentials
function saveCredentials(token) {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ token }, null, 2));
  fs.chmodSync(CONFIG_FILE, 0o600);
  console.log(`${C.green}✓ Credentials saved securely${C.reset}`);
}

// GraphQL query helper
function graphqlQuery(query, variables = {}) {
  return new Promise((resolve, reject) => {
    const creds = loadCredentials();
    const data = JSON.stringify({ query, variables });
    
    const options = {
      hostname: 'api.linear.app',
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': creds.token,
        'Content-Length': data.length
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.errors) {
            reject(new Error(json.errors[0].message));
          } else {
            resolve(json.data);
          }
        } catch (e) {
          reject(new Error(`Invalid JSON response: ${body}`));
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// Format issue state with color
function formatState(state) {
  const colors = {
    'triage': C.yellow,
    'backlog': C.dim,
    'unstarted': C.blue,
    'started': C.cyan,
    'completed': C.green,
    'canceled': C.red
  };
  const color = colors[state.type?.toLowerCase()] || C.reset;
  return `${color}${state.name}${C.reset}`;
}

// Format priority
function formatPriority(priority) {
  const labels = { 0: 'None', 1: 'Urgent', 2: 'High', 3: 'Normal', 4: 'Low' };
  const colors = { 0: C.dim, 1: C.red, 2: C.yellow, 3: C.reset, 4: C.dim };
  return `${colors[priority] || C.reset}${labels[priority] || 'Unknown'}${C.reset}`;
}

// Commands
const commands = {
  // Authentication
  auth: async (args) => {
    const token = args['--token'] || args['-t'] || args[0];
    
    if (!token) {
      console.error(`${C.red}Error: --token required${C.reset}`);
      console.error(`Get your API token at: https://linear.app/settings/api`);
      process.exit(1);
    }
    
    // Test credentials
    try {
      const data = await graphqlQuery('{ viewer { id name } }');
      saveCredentials(token);
      console.log(`${C.green}✓ Authenticated as ${data.viewer.name}${C.reset}`);
    } catch (e) {
      console.error(`${C.red}Authentication failed: ${e.message}${C.reset}`);
      process.exit(1);
    }
  },

  // Show current user
  me: async (args) => {
    const query = `
      query {
        viewer {
          id
          name
          email
          admin
          teams {
            nodes {
              id
              name
              key
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    const user = data.viewer;
    
    console.log(`\n${C.bold}${C.cyan}${user.name}${C.reset}`);
    console.log(`Email: ${user.email}`);
    console.log(`Admin: ${user.admin ? 'Yes' : 'No'}`);
    console.log(`\n${C.bold}Teams:${C.reset}`);
    user.teams.nodes.forEach(team => {
      console.log(`  • ${team.name} (${team.key})`);
    });
  },

  // List teams
  teams: async () => {
    const query = `
      query {
        teams {
          nodes {
            id
            name
            key
            description
            members {
              nodes {
                id
              }
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    
    console.log(`\n${C.bold}${C.cyan}Your Teams:${C.reset}\n`);
    data.teams.nodes.forEach(team => {
      console.log(`  ${C.bold}${team.name}${C.reset} (${team.key})`);
      console.log(`     ID: ${C.dim}${team.id}${C.reset}`);
      if (team.description) {
        console.log(`     ${C.dim}${team.description}${C.reset}`);
      }
      console.log(`     Members: ${team.members.nodes.length}`);
      console.log();
    });
  },

  // List issues with filters
  issues: async (args) => {
    const teamKey = args['--team'] || args['-t'];
    const state = args['--state'] || args['-s'];
    const assignee = args['--assignee'] || args['-a'];
    const limit = parseInt(args['--limit'] || args['-n']) || 20;
    const json = args['--json'] || args['-j'];
    
    let filter = '';
    const filters = [];
    
    if (teamKey) filters.push(`team: { key: { eq: "${teamKey}" } }`);
    if (state) filters.push(`state: { name: { eq: "${state}" } }`);
    if (assignee === 'me') filters.push(`assignee: { isMe: { eq: true } }`);
    else if (assignee) filters.push(`assignee: { email: { eq: "${assignee}" } }`);
    
    if (filters.length > 0) {
      filter = `filter: { ${filters.join(', ')} }`;
    }
    
    const query = `
      query {
        issues(
          ${filter}
          first: ${limit}
          orderBy: updatedAt
        ) {
          nodes {
            id
            identifier
            title
            description
            priority
            url
            updatedAt
            state {
              name
              type
            }
            assignee {
              name
              email
            }
            team {
              key
              name
            }
            project {
              name
            }
            labels {
              nodes {
                name
                color
              }
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    
    if (json) {
      console.log(JSON.stringify(data.issues.nodes, null, 2));
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Issues:${C.reset}\n`);
    data.issues.nodes.forEach(issue => {
      const labels = issue.labels.nodes.map(l => `[${l.name}]`).join(' ');
      const assignee = issue.assignee ? `@${issue.assignee.name.split(' ')[0]}` : 'Unassigned';
      
      console.log(`  ${C.bold}${issue.identifier}${C.reset}: ${issue.title}`);
      console.log(`     State: ${formatState(issue.state)} | Priority: ${formatPriority(issue.priority)}`);
      console.log(`     Team: ${issue.team?.key || 'N/A'} | Assignee: ${assignee}`);
      if (issue.project) console.log(`     Project: ${issue.project.name}`);
      if (labels) console.log(`     ${C.dim}${labels}${C.reset}`);
      console.log(`     ${C.dim}${issue.url}${C.reset}`);
      console.log();
    });
  },

  // Get single issue details
  issue: async (args) => {
    const issueId = args[0] || args['--id'];
    const json = args['--json'] || args['-j'];
    
    if (!issueId) {
      console.error(`${C.red}Error: Issue ID required${C.reset}`);
      console.error(`Usage: linear issue <identifier> (e.g., TEAM-123)`);
      process.exit(1);
    }
    
    const query = `
      query {
        issues(filter: { identifier: { eq: "${issueId}" } }) {
          nodes {
            id
            identifier
            title
            description
            priority
            url
            createdAt
            updatedAt
            startedAt
            completedAt
            estimate
            state {
              name
              type
            }
            assignee {
              name
              email
            }
            creator {
              name
            }
            team {
              key
              name
            }
            project {
              name
            }
            labels {
              nodes {
                name
                color
              }
            }
            comments {
              nodes {
                body
                user {
                  name
                }
                createdAt
              }
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    
    if (!data.issues.nodes.length) {
      console.error(`${C.red}Issue not found: ${issueId}${C.reset}`);
      process.exit(1);
    }
    
    const issue = data.issues.nodes[0];
    
    if (json) {
      console.log(JSON.stringify(issue, null, 2));
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}${issue.identifier}: ${issue.title}${C.reset}`);
    console.log(`${C.dim}${'='.repeat(60)}${C.reset}`);
    console.log(`State: ${formatState(issue.state)}`);
    console.log(`Priority: ${formatPriority(issue.priority)}`);
    console.log(`Estimate: ${issue.estimate || 'None'}`);
    console.log(`Team: ${issue.team?.name || 'N/A'}`);
    console.log(`Project: ${issue.project?.name || 'None'}`);
    console.log(`Assignee: ${issue.assignee?.name || 'Unassigned'}`);
    console.log(`Creator: ${issue.creator?.name || 'Unknown'}`);
    console.log(`Created: ${new Date(issue.createdAt).toLocaleString()}`);
    console.log(`Updated: ${new Date(issue.updatedAt).toLocaleString()}`);
    
    if (issue.labels.nodes.length) {
      const labels = issue.labels.nodes.map(l => `[${l.name}]`).join(' ');
      console.log(`Labels: ${labels}`);
    }
    
    console.log(`\n${C.bold}Description:${C.reset}`);
    console.log(issue.description || `${C.dim}(No description)${C.reset}`);
    
    if (issue.comments.nodes.length) {
      console.log(`\n${C.bold}Comments:${C.reset}`);
      issue.comments.nodes.forEach(comment => {
        console.log(`\n  ${C.bold}${comment.user.name}${C.reset} ${C.dim}(${new Date(comment.createdAt).toLocaleString()})${C.reset}`);
        console.log(`  ${comment.body}`);
      });
    }
    
    console.log(`\n${C.dim}${issue.url}${C.reset}`);
  },

  // Create issue
  'issue:create': async (args) => {
    const title = args['--title'] || args['-t'] || args[0];
    const teamKey = args['--team'] || args['-T'];
    const description = args['--desc'] || args['-d'] || '';
    const priority = args['--priority'] || args['-p'];
    
    if (!title) {
      console.error(`${C.red}Error: --title required${C.reset}`);
      process.exit(1);
    }
    
    // Get team ID from key if provided
    let teamId = null;
    if (teamKey) {
      const teamsQuery = `
        query {
          teams(filter: { key: { eq: "${teamKey}" } }) {
            nodes {
              id
            }
          }
        }
      `;
      const teamsData = await graphqlQuery(teamsQuery);
      if (!teamsData.teams.nodes.length) {
        console.error(`${C.red}Team not found: ${teamKey}${C.reset}`);
        process.exit(1);
      }
      teamId = teamsData.teams.nodes[0].id;
    }
    
    const mutation = `
      mutation {
        issueCreate(
          input: {
            title: "${title.replace(/"/g, '\\"')}"
            ${description ? `description: "${description.replace(/"/g, '\\"')}"` : ''}
            ${teamId ? `teamId: "${teamId}"` : ''}
            ${priority ? `priority: ${priority}` : ''}
          }
        ) {
          success
          issue {
            id
            identifier
            title
            url
          }
        }
      }
    `;
    
    const data = await graphqlQuery(mutation);
    
    if (data.issueCreate.success) {
      const issue = data.issueCreate.issue;
      console.log(`${C.green}✓ Created issue:${C.reset} ${issue.identifier}`);
      console.log(`  Title: ${issue.title}`);
      console.log(`  URL: ${issue.url}`);
    } else {
      console.error(`${C.red}Failed to create issue${C.reset}`);
      process.exit(1);
    }
  },

  // Update issue
  'issue:update': async (args) => {
    const issueId = args[0] || args['--id'];
    
    if (!issueId) {
      console.error(`${C.red}Error: Issue ID required${C.reset}`);
      process.exit(1);
    }
    
    // First get the internal ID from identifier
    const lookupQuery = `
      query {
        issues(filter: { identifier: { eq: "${issueId}" } }) {
          nodes {
            id
          }
        }
      }
    `;
    const lookupData = await graphqlQuery(lookupQuery);
    if (!lookupData.issues.nodes.length) {
      console.error(`${C.red}Issue not found: ${issueId}${C.reset}`);
      process.exit(1);
    }
    const internalId = lookupData.issues.nodes[0].id;
    
    // Build update input
    const updates = [];
    if (args['--title'] || args['-t']) {
      updates.push(`title: "${(args['--title'] || args['-t']).replace(/"/g, '\\"')}"`);
    }
    if (args['--desc'] || args['-d']) {
      updates.push(`description: "${(args['--desc'] || args['-d']).replace(/"/g, '\\"')}"`);
    }
    if (args['--state']) {
      // Get state ID from name
      const stateQuery = `
        query {
          workflowStates(filter: { name: { eq: "${args['--state']}" } }) {
            nodes {
              id
            }
          }
        }
      `;
      const stateData = await graphqlQuery(stateQuery);
      if (stateData.workflowStates.nodes.length) {
        updates.push(`stateId: "${stateData.workflowStates.nodes[0].id}"`);
      }
    }
    if (args['--priority'] || args['-p']) {
      updates.push(`priority: ${args['--priority'] || args['-p']}`);
    }
    
    if (updates.length === 0) {
      console.error(`${C.red}Error: Nothing to update. Use --title, --desc, --state, or --priority${C.reset}`);
      process.exit(1);
    }
    
    const mutation = `
      mutation {
        issueUpdate(
          id: "${internalId}"
          input: {
            ${updates.join('\n            ')}
          }
        ) {
          success
          issue {
            identifier
            title
            state {
              name
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(mutation);
    
    if (data.issueUpdate.success) {
      console.log(`${C.green}✓ Updated issue:${C.reset} ${data.issueUpdate.issue.identifier}`);
      console.log(`  Title: ${data.issueUpdate.issue.title}`);
      console.log(`  State: ${data.issueUpdate.issue.state.name}`);
    } else {
      console.error(`${C.red}Failed to update issue${C.reset}`);
      process.exit(1);
    }
  },

  // List projects
  projects: async (args) => {
    const json = args['--json'] || args['-j'];
    
    const query = `
      query {
        projects {
          nodes {
            id
            name
            description
            state
            url
            startDate
            targetDate
            teams {
              nodes {
                key
                name
              }
            }
            lead {
              name
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    
    if (json) {
      console.log(JSON.stringify(data.projects.nodes, null, 2));
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Projects:${C.reset}\n`);
    data.projects.nodes.forEach(project => {
      const stateColors = {
        'planned': C.yellow,
        'started': C.cyan,
        'paused': C.red,
        'completed': C.green,
        'canceled': C.dim
      };
      const stateColor = stateColors[project.state] || C.reset;
      
      console.log(`  ${C.bold}${project.name}${C.reset}`);
      console.log(`     State: ${stateColor}${project.state}${C.reset}`);
      if (project.description) {
        console.log(`     ${C.dim}${project.description.substring(0, 100)}${project.description.length > 100 ? '...' : ''}${C.reset}`);
      }
      if (project.lead) {
        console.log(`     Lead: ${project.lead.name}`);
      }
      if (project.startDate && project.targetDate) {
        console.log(`     Timeline: ${new Date(project.startDate).toLocaleDateString()} → ${new Date(project.targetDate).toLocaleDateString()}`);
      }
      console.log(`     ${C.dim}${project.url}${C.reset}`);
      console.log();
    });
  },

  // List cycles
  cycles: async (args) => {
    const teamKey = args['--team'] || args['-t'];
    const json = args['--json'] || args['-j'];
    
    let filter = '';
    if (teamKey) {
      filter = `filter: { team: { key: { eq: "${teamKey}" } } }`;
    }
    
    const query = `
      query {
        cycles(
          ${filter}
          first: 10
        ) {
          nodes {
            id
            number
            name
            description
            state
            startsAt
            endsAt
            team {
              key
              name
            }
            issues {
              nodes {
                id
              }
            }
          }
        }
      }
    `;
    
    const data = await graphqlQuery(query);
    
    if (json) {
      console.log(JSON.stringify(data.cycles.nodes, null, 2));
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Cycles:${C.reset}\n`);
    data.cycles.nodes.forEach(cycle => {
      const stateColors = {
        'upcoming': C.yellow,
        'started': C.cyan,
        'completed': C.green
      };
      const stateColor = stateColors[cycle.state] || C.reset;
      
      console.log(`  ${C.bold}Cycle ${cycle.number}${cycle.name ? `: ${cycle.name}` : ''}${C.reset}`);
      console.log(`     Team: ${cycle.team.key}`);
      console.log(`     State: ${stateColor}${cycle.state}${C.reset}`);
      console.log(`     Period: ${new Date(cycle.startsAt).toLocaleDateString()} → ${new Date(cycle.endsAt).toLocaleDateString()}`);
      console.log(`     Issues: ${cycle.issues.nodes.length}`);
      console.log();
    });
  },

  // Help
  help: () => {
    console.log(`${C.bold}Linear Skill for OpenClaw/Clawd${C.reset}\n`);
    console.log(`${C.bold}Setup:${C.reset}`);
    console.log(`  linear auth --token <token>                    Authenticate with Linear`);
    console.log();
    console.log(`${C.bold}User:${C.reset}`);
    console.log(`  linear me                                      Show current user`);
    console.log();
    console.log(`${C.bold}Teams:${C.reset}`);
    console.log(`  linear teams                                   List teams`);
    console.log();
    console.log(`${C.bold}Issues:${C.reset}`);
    console.log(`  linear issues                                  List recent issues`);
    console.log(`  linear issues --team <key>                     Filter by team`);
    console.log(`  linear issues --state <name>                   Filter by state`);
    console.log(`  linear issues --assignee me                    Show my issues`);
    console.log(`  linear issue <identifier>                      Show issue details`);
    console.log(`  linear issue:create --title <title>            Create new issue`);
    console.log(`  linear issue:update <id> --state <state>       Update issue`);
    console.log();
    console.log(`${C.bold}Projects:${C.reset}`);
    console.log(`  linear projects                                List projects`);
    console.log();
    console.log(`${C.bold}Cycles:${C.reset}`);
    console.log(`  linear cycles                                  List cycles`);
    console.log(`  linear cycles --team <key>                     Filter by team`);
    console.log();
    console.log(`${C.bold}Options:${C.reset}`);
    console.log(`  --json, -j                                     Output as JSON`);
    console.log(`  --limit, -n <num>                              Limit results (default: 20)`);
    console.log();
    console.log(`${C.dim}Get API token: https://linear.app/settings/api${C.reset}`);
  }
};

// Parse arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const params = {};
  
  for (let i = 1; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i];
      const value = args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : true;
      params[key] = value;
      if (value !== true) i++;
    } else if (args[i].startsWith('-')) {
      const key = args[i];
      const value = args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : true;
      params[key] = value;
      if (value !== true) i++;
    } else {
      if (!params[0]) params[0] = args[i];
      else if (!params[1]) params[1] = args[i];
    }
  }
  
  return { cmd, params };
}

// Main
async function main() {
  const { cmd, params } = parseArgs();
  
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    commands.help();
    return;
  }

  if (cmd === 'auth') {
    await commands.auth(params);
    return;
  }

  if (!commands[cmd]) {
    console.error(`${C.red}Unknown command: ${cmd}${C.reset}`);
    console.error(`Run 'linear help' for usage`);
    process.exit(1);
  }

  try {
    await commands[cmd](params);
  } catch (e) {
    console.error(`${C.red}Error: ${e.message}${C.reset}`);
    process.exit(1);
  }
}

main();

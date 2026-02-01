#!/usr/bin/env node
/**
 * Linear Skill for OpenClaw/Clawd
 * Manage Linear issues, projects, and teams via the Linear GraphQL API
 * 
 * Usage: node linear.js <command> [args]
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const CONFIG_DIR = path.join(process.env.HOME || '/root', '.config', 'linear');
const CONFIG_FILE = path.join(CONFIG_DIR, 'credentials.json');
const API_HOST = 'api.linear.app';
const API_PATH = '/graphql';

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

// JSON output mode
let jsonOutput = false;

// Output helper
function output(data) {
  if (jsonOutput) {
    console.log(JSON.stringify(data, null, 2));
  }
}

// Load credentials
function loadCredentials() {
  if (!fs.existsSync(CONFIG_FILE)) {
    if (!jsonOutput) {
      console.error(`${C.red}Error: Linear credentials not found.${C.reset}`);
      console.error(`Run: linear auth --token <your-token>`);
    } else {
      console.log(JSON.stringify({ error: 'Credentials not found. Run: linear auth --token <token>' }));
    }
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
  if (!jsonOutput) {
    console.log(`${C.green}✓ Credentials saved${C.reset}`);
  } else {
    console.log(JSON.stringify({ success: true, message: 'Credentials saved' }));
  }
}

// Make Linear GraphQL API request
function apiRequest(query, variables = {}) {
  return new Promise((resolve, reject) => {
    const creds = loadCredentials();
    
    const data = JSON.stringify({ query, variables });
    
    const options = {
      hostname: API_HOST,
      path: API_PATH,
      method: 'POST',
      headers: {
        'Authorization': creds.token,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.errors) {
            reject(new Error(json.errors[0].message || 'GraphQL error'));
          } else if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(json.data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${body}`));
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

// Format priority
function formatPriority(priority) {
  const priorities = {
    0: `${C.dim}⚪ None${C.reset}`,
    1: `${C.yellow}🟡 Low${C.reset}`,
    2: `${C.blue}🔵 Medium${C.reset}`,
    3: `${C.red}🔴 High${C.reset}`,
    4: `${C.magenta}🚨 Urgent${C.reset}`
  };
  return priorities[priority] || priorities[0];
}

// Format state
function formatState(state) {
  if (!state) return `${C.dim}Unknown${C.reset}`;
  const color = state.color || '#999';
  return `${state.name}`;
}

// Commands
const commands = {
  // Authentication
  auth: async (args) => {
    const token = args['--token'] || args['-t'] || args[0];
    
    if (!token) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: --token required${C.reset}`);
        console.error(`Get your token at: https://linear.app/settings/api`);
      } else {
        console.log(JSON.stringify({ error: 'Token required' }));
      }
      process.exit(1);
    }
    
    // Test credentials
    try {
      const testQuery = `
        query {
          viewer {
            id
            name
          }
        }
      `;
      
      const data = JSON.stringify({ query: testQuery });
      const options = {
        hostname: API_HOST,
        path: API_PATH,
        method: 'POST',
        headers: {
          'Authorization': token,
          'Content-Type': 'application/json'
        }
      };
      
      await new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
          let body = '';
          res.on('data', chunk => body += chunk);
          res.on('end', () => {
            try {
              const json = JSON.parse(body);
              if (json.data?.viewer) {
                resolve(json.data.viewer);
              } else {
                reject(new Error(json.errors?.[0]?.message || 'Invalid token'));
              }
            } catch (e) {
              reject(new Error('Invalid response'));
            }
          });
        });
        req.on('error', reject);
        req.write(data);
        req.end();
      });
      
      saveCredentials(token);
      if (!jsonOutput) {
        console.log(`${C.green}✓ Authenticated with Linear${C.reset}`);
      }
    } catch (e) {
      if (!jsonOutput) {
        console.error(`${C.red}Authentication failed: ${e.message}${C.reset}`);
      } else {
        console.log(JSON.stringify({ error: e.message }));
      }
      process.exit(1);
    }
  },

  // Show current user
  me: async () => {
    const query = `
      query {
        viewer {
          id
          name
          email
          displayName
          avatarUrl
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
    
    const result = await apiRequest(query);
    const viewer = result.viewer;
    
    if (jsonOutput) {
      output(viewer);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}${viewer.name}${C.reset}`);
    console.log(`  Email: ${C.dim}${viewer.email}${C.reset}`);
    console.log(`  ID: ${C.dim}${viewer.id}${C.reset}`);
    console.log(`\n${C.bold}Teams:${C.reset}`);
    viewer.teams.nodes.forEach(team => {
      console.log(`  • ${team.name} ${C.dim}(${team.key})${C.reset}`);
      console.log(`    ID: ${C.dim}${team.id}${C.reset}`);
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
    
    const result = await apiRequest(query);
    const teams = result.teams.nodes;
    
    if (jsonOutput) {
      output(teams);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Your Teams:${C.reset}\n`);
    teams.forEach(team => {
      console.log(`  ${C.bold}${team.name}${C.reset} ${C.dim}(${team.key})${C.reset}`);
      console.log(`     ID: ${C.dim}${team.id}${C.reset}`);
      if (team.description) {
        console.log(`     ${C.dim}${team.description}${C.reset}`);
      }
      console.log(`     Members: ${team.members.nodes.length}`);
      console.log();
    });
  },

  // List issues
  issues: async (args) => {
    const teamId = args['--team'] || args['-t'];
    const state = args['--state'] || args['-s'];
    const assignee = args['--assignee'] || args['-a'];
    const limit = parseInt(args['--limit'] || args['-l']) || 50;
    
    let filter = [];
    if (teamId) filter.push(`team: { id: { eq: "${teamId}" } }`);
    if (state) filter.push(`state: { name: { eq: "${state}" } }`);
    if (assignee === 'me') filter.push(`assignee: { isMe: { eq: true } }`);
    
    const filterStr = filter.length > 0 ? `filter: { ${filter.join(', ')} }` : '';
    
    const query = `
      query {
        issues(
          ${filterStr}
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
            state {
              id
              name
              color
            }
            assignee {
              id
              name
            }
            team {
              id
              name
              key
            }
            createdAt
            updatedAt
          }
        }
      }
    `;
    
    const result = await apiRequest(query);
    const issues = result.issues.nodes;
    
    if (jsonOutput) {
      output(issues);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Issues (${issues.length}):${C.reset}\n`);
    
    if (issues.length === 0) {
      console.log(`${C.dim}No issues found${C.reset}`);
      return;
    }
    
    // Group by state
    const grouped = {};
    issues.forEach(issue => {
      const stateName = issue.state?.name || 'Unknown';
      if (!grouped[stateName]) grouped[stateName] = [];
      grouped[stateName].push(issue);
    });
    
    Object.entries(grouped).forEach(([stateName, stateIssues]) => {
      console.log(`${C.bold}${stateName}${C.reset}`);
      stateIssues.forEach(issue => {
        const priority = formatPriority(issue.priority);
        const assignee = issue.assignee ? `@${issue.assignee.name}` : `${C.dim}Unassigned${C.reset}`;
        console.log(`  ${C.bold}${issue.identifier}${C.reset} ${issue.title}`);
        console.log(`     ${priority} | ${assignee}`);
        console.log(`     ID: ${C.dim}${issue.id}${C.reset}`);
      });
      console.log();
    });
  },

  // Get issue details
  issue: async (args) => {
    const issueId = args['--id'] || args[0];
    if (!issueId) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: Issue ID required${C.reset}`);
        console.error(`Usage: linear issue <issue-id>`);
      } else {
        console.log(JSON.stringify({ error: 'Issue ID required' }));
      }
      process.exit(1);
    }

    const query = `
      query($id: String!) {
        issue(identifier: $id) {
          id
          identifier
          title
          description
          priority
          url
          state {
            id
            name
            color
          }
          assignee {
            id
            name
            email
          }
          creator {
            id
            name
          }
          team {
            id
            name
            key
          }
          project {
            id
            name
          }
          cycle {
            id
            number
          }
          labels {
            nodes {
              id
              name
              color
            }
          }
          comments {
            nodes {
              id
              body
              user {
                name
              }
              createdAt
            }
          }
          createdAt
          updatedAt
        }
      }
    `;
    
    const result = await apiRequest(query, { id: issueId });
    const issue = result.issue;
    
    if (!issue) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: Issue not found${C.reset}`);
      } else {
        console.log(JSON.stringify({ error: 'Issue not found' }));
      }
      process.exit(1);
    }
    
    if (jsonOutput) {
      output(issue);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}${issue.identifier}${C.reset}: ${C.bold}${issue.title}${C.reset}`);
    console.log(`${C.dim}${issue.url}${C.reset}\n`);
    
    console.log(`State: ${formatState(issue.state)}`);
    console.log(`Priority: ${formatPriority(issue.priority)}`);
    console.log(`Team: ${issue.team?.name || 'None'}`);
    console.log(`Project: ${issue.project?.name || 'None'}`);
    console.log(`Cycle: ${issue.cycle ? `Cycle ${issue.cycle.number}` : 'None'}`);
    console.log(`Assignee: ${issue.assignee?.name || `${C.dim}Unassigned${C.reset}`}`);
    console.log(`Creator: ${issue.creator?.name || 'Unknown'}`);
    
    if (issue.labels.nodes.length > 0) {
      console.log(`Labels: ${issue.labels.nodes.map(l => l.name).join(', ')}`);
    }
    
    if (issue.description) {
      console.log(`\n${C.bold}Description:${C.reset}`);
      console.log(issue.description);
    }
    
    if (issue.comments.nodes.length > 0) {
      console.log(`\n${C.bold}Comments:${C.reset}`);
      issue.comments.nodes.forEach(comment => {
        console.log(`\n  ${C.bold}${comment.user?.name}${C.reset} ${C.dim}(${new Date(comment.createdAt).toLocaleDateString()})${C.reset}`);
        console.log(`  ${comment.body}`);
      });
    }
    
    console.log(`\n${C.dim}Created: ${new Date(issue.createdAt).toLocaleString()}${C.reset}`);
    console.log(`${C.dim}Updated: ${new Date(issue.updatedAt).toLocaleString()}${C.reset}`);
  },

  // Create issue
  'issue:create': async (args) => {
    const title = args['--title'] || args['-t'] || args[0];
    const teamId = args['--team'] || args['-T'];
    
    if (!title) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: --title required${C.reset}`);
      } else {
        console.log(JSON.stringify({ error: 'Title required' }));
      }
      process.exit(1);
    }

    const mutation = `
      mutation($input: IssueCreateInput!) {
        issueCreate(input: $input) {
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
    
    const input = { title };
    if (teamId) input.teamId = teamId;
    if (args['--description'] || args['-d']) input.description = args['--description'] || args['-d'];
    if (args['--priority'] || args['-p']) input.priority = parseInt(args['--priority'] || args['-p']);
    if (args['--assignee'] || args['-a']) input.assigneeId = args['--assignee'] || args['-a'];
    if (args['--project']) input.projectId = args['--project'];
    if (args['--state']) input.stateId = args['--state'];
    
    const result = await apiRequest(mutation, { input });
    const issue = result.issueCreate.issue;
    
    if (jsonOutput) {
      output(issue);
      return;
    }
    
    console.log(`${C.green}✓ Created issue:${C.reset} ${issue.identifier}`);
    console.log(`  Title: ${issue.title}`);
    console.log(`  URL: ${C.dim}${issue.url}${C.reset}`);
    console.log(`  ID: ${C.dim}${issue.id}${C.reset}`);
  },

  // Update issue
  'issue:update': async (args) => {
    const issueId = args['--id'] || args[0];
    if (!issueId) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: --id required${C.reset}`);
      } else {
        console.log(JSON.stringify({ error: 'Issue ID required' }));
      }
      process.exit(1);
    }

    const mutation = `
      mutation($id: String!, $input: IssueUpdateInput!) {
        issueUpdate(id: $id, input: $input) {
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
    
    const input = {};
    if (args['--title'] || args['-t']) input.title = args['--title'] || args['-t'];
    if (args['--description'] || args['-d']) input.description = args['--description'] || args['-d'];
    if (args['--priority'] || args['-p']) input.priority = parseInt(args['--priority'] || args['-p']);
    if (args['--state']) input.stateId = args['--state'];
    if (args['--assignee'] || args['-a']) input.assigneeId = args['--assignee'] || args['-a'];
    
    if (Object.keys(input).length === 0) {
      if (!jsonOutput) {
        console.error(`${C.red}Error: Nothing to update. Provide at least one field.${C.reset}`);
      } else {
        console.log(JSON.stringify({ error: 'No fields to update' }));
      }
      process.exit(1);
    }
    
    const result = await apiRequest(mutation, { id: issueId, input });
    const issue = result.issueUpdate.issue;
    
    if (jsonOutput) {
      output(issue);
      return;
    }
    
    console.log(`${C.green}✓ Updated issue:${C.reset} ${issue.identifier}`);
    console.log(`  Title: ${issue.title}`);
    console.log(`  URL: ${C.dim}${issue.url}${C.reset}`);
  },

  // List projects
  projects: async () => {
    const query = `
      query {
        projects {
          nodes {
            id
            name
            description
            state
            progress
            teams {
              nodes {
                id
                name
              }
            }
            startDate
            targetDate
            createdAt
          }
        }
      }
    `;
    
    const result = await apiRequest(query);
    const projects = result.projects.nodes;
    
    if (jsonOutput) {
      output(projects);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Projects (${projects.length}):${C.reset}\n`);
    
    projects.forEach(project => {
      const state = project.state === 'started' ? `${C.green}●${C.reset}` : 
                    project.state === 'planned' ? `${C.yellow}○${C.reset}` : 
                    `${C.dim}○${C.reset}`;
      console.log(`  ${state} ${C.bold}${project.name}${C.reset}`);
      console.log(`     ID: ${C.dim}${project.id}${C.reset}`);
      if (project.description) {
        console.log(`     ${C.dim}${project.description.substring(0, 60)}${project.description.length > 60 ? '...' : ''}${C.reset}`);
      }
      console.log(`     Progress: ${Math.round(project.progress * 100)}%`);
      console.log();
    });
  },

  // List cycles
  cycles: async (args) => {
    const teamId = args['--team'] || args['-t'];
    
    let filter = '';
    if (teamId) {
      filter = `filter: { team: { id: { eq: "${teamId}" } } }`;
    }
    
    const query = `
      query {
        cycles(
          ${filter}
          first: 20
        ) {
          nodes {
            id
            number
            name
            description
            state
            team {
              id
              name
              key
            }
            startsAt
            endsAt
            completedAt
          }
        }
      }
    `;
    
    const result = await apiRequest(query);
    const cycles = result.cycles.nodes;
    
    if (jsonOutput) {
      output(cycles);
      return;
    }
    
    console.log(`\n${C.bold}${C.cyan}Cycles (${cycles.length}):${C.reset}\n`);
    
    cycles.forEach(cycle => {
      const state = cycle.state === 'active' ? `${C.green}● Active${C.reset}` : 
                    cycle.state === 'upcoming' ? `${C.yellow}○ Upcoming${C.reset}` : 
                    `${C.dim}✓ Completed${C.reset}`;
      console.log(`  ${C.bold}Cycle ${cycle.number}${C.reset}: ${cycle.name || 'Untitled'}`);
      console.log(`     Team: ${cycle.team.name}`);
      console.log(`     State: ${state}`);
      console.log(`     Starts: ${new Date(cycle.startsAt).toLocaleDateString()}`);
      console.log(`     Ends: ${new Date(cycle.endsAt).toLocaleDateString()}`);
      console.log();
    });
  },

  // Help
  help: () => {
    if (jsonOutput) {
      console.log(JSON.stringify({
        commands: [
          { name: 'auth', description: 'Authenticate with Linear', usage: 'linear auth --token <token>' },
          { name: 'me', description: 'Show current user', usage: 'linear me' },
          { name: 'teams', description: 'List teams', usage: 'linear teams' },
          { name: 'issues', description: 'List issues', usage: 'linear issues [--team <id>] [--state <name>] [--assignee me]' },
          { name: 'issue', description: 'Get issue details', usage: 'linear issue <issue-id>' },
          { name: 'issue:create', description: 'Create new issue', usage: 'linear issue:create --title <title> [--team <id>]' },
          { name: 'issue:update', description: 'Update issue', usage: 'linear issue:update <id> [--title <t>] [--state <s>]' },
          { name: 'projects', description: 'List projects', usage: 'linear projects' },
          { name: 'cycles', description: 'List cycles', usage: 'linear cycles [--team <id>]' }
        ]
      }));
      return;
    }
    
    console.log(`${C.bold}Linear Skill for OpenClaw/Clawd${C.reset}\n`);
    console.log(`${C.bold}Setup:${C.reset}`);
    console.log(`  linear auth --token <token>                   Authenticate with Linear`);
    console.log(`  linear me                                     Show current user`);
    console.log();
    console.log(`${C.bold}Teams:${C.reset}`);
    console.log(`  linear teams                                  List all teams`);
    console.log();
    console.log(`${C.bold}Issues:${C.reset}`);
    console.log(`  linear issues                                 List all issues`);
    console.log(`  linear issues --team <id>                     Filter by team`);
    console.log(`  linear issues --state <name>                  Filter by state (Backlog, Todo, In Progress, etc)`);
    console.log(`  linear issues --assignee me                   Show my issues`);
    console.log(`  linear issues --limit 10                      Limit results`);
    console.log(`  linear issue <identifier>                     Show issue details (e.g., TEAM-123)`);
    console.log();
    console.log(`${C.bold}Issue Management:${C.reset}`);
    console.log(`  linear issue:create --title <title>           Create new issue`);
    console.log(`                      [--team <id>]             Assign to team`);
    console.log(`                      [--description <desc>]    Add description`);
    console.log(`                      [--priority 1-4]          Set priority (4=urgent)`);
    console.log(`                      [--assignee <id>]         Assign to user`);
    console.log(`  linear issue:update <id> --title <new>        Update issue`);
    console.log(`                      [--state <state>]         Change state`);
    console.log(`                      [--priority <n>]          Change priority`);
    console.log();
    console.log(`${C.bold}Projects & Cycles:${C.reset}`);
    console.log(`  linear projects                               List projects`);
    console.log(`  linear cycles                                 List cycles`);
    console.log(`  linear cycles --team <id>                     Filter by team`);
    console.log();
    console.log(`${C.bold}Global Options:${C.reset}`);
    console.log(`  --json, -j                                    Output as JSON`);
    console.log();
    console.log(`${C.dim}Get API token: https://linear.app/settings/api${C.reset}`);
  }
};

// Parse arguments
function parseArgs() {
  const args = process.argv.slice(2);
  
  // Check for JSON flag
  if (args.includes('--json') || args.includes('-j')) {
    jsonOutput = true;
    const idx = args.indexOf('--json') !== -1 ? args.indexOf('--json') : args.indexOf('-j');
    args.splice(idx, 1);
  }
  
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
    if (!jsonOutput) {
      console.error(`${C.red}Unknown command: ${cmd}${C.reset}`);
      console.error(`Run 'linear help' for usage`);
    } else {
      console.log(JSON.stringify({ error: `Unknown command: ${cmd}` }));
    }
    process.exit(1);
  }

  try {
    await commands[cmd](params);
  } catch (e) {
    if (!jsonOutput) {
      console.error(`${C.red}Error: ${e.message}${C.reset}`);
    } else {
      console.log(JSON.stringify({ error: e.message }));
    }
    process.exit(1);
  }
}

main();

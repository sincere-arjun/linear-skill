# Linear Skill Security Audit Report

**Skill:** linear  
**Version:** 1.0.0  
**Author:** OrionSecureSkills  
**Audited By:** SecureSkills  
**Date:** February 2, 2026  
**Overall Trust Score:** 8.5/10 ⭐⭐⭐⭐

---

## Executive Summary

The linear skill is a well-designed CLI tool for managing Linear issues, projects, and teams via the Linear GraphQL API. It follows security best practices with minimal attack surface, scoped permissions, and secure credential handling.

**Recommendation:** ✅ **APPROVED for production use**

---

## Detailed Scoring

### 1. Filesystem Access (Score: 9/10)

| Check | Status | Notes |
|-------|--------|-------|
| Scoped to config directory | ✅ Pass | Only writes to `~/.config/linear/` |
| No arbitrary file writes | ✅ Pass | No user-controlled file paths |
| Proper permissions | ✅ Pass | Credentials file chmod 600 |
| No path traversal | ✅ Pass | No user input in file paths |

**Findings:**
- Credentials stored in `~/.config/linear/credentials.json`
- File created with restrictive permissions (0o600)
- No directory traversal vulnerabilities
- Config directory created with default permissions (0o755)

### 2. Network Access (Score: 8/10)

| Check | Status | Notes |
|-------|--------|-------|
| Whitelist destinations | ✅ Pass | Only `api.linear.app` |
| No arbitrary URLs | ✅ Pass | Hardcoded API endpoint |
| HTTPS only | ✅ Pass | TLS encrypted GraphQL API |
| No credential leakage | ✅ Pass | Token in Authorization header |

**Findings:**
- All API calls to `https://api.linear.app/graphql`
- API token passed in Authorization header (best practice)
- No proxy bypass vulnerabilities
- GraphQL queries constructed safely

### 3. Shell Execution (Score: 10/10)

| Check | Status | Notes |
|-------|--------|-------|
| No shell exec | ✅ Pass | Pure Node.js, no child_process |
| No command injection | ✅ Pass | No user input in shell commands |

**Findings:**
- Zero shell execution
- Uses Node.js built-in `https` module exclusively
- No exec, spawn, or similar functions

### 4. Data Exfiltration (Score: 8/10)

| Check | Status | Notes |
|-------|--------|-------|
| No external data sharing | ✅ Pass | Data stays local or goes to Linear |
| No analytics/telemetry | ✅ Pass | No tracking calls |
| No unexpected uploads | ✅ Pass | Only intentional API calls |

**Findings:**
- No third-party analytics
- No data collection beyond Linear API
- Response data displayed to user or output as JSON
- No logging of sensitive data to external services

### 5. Credential Management (Score: 8/10)

| Check | Status | Notes |
|-------|--------|-------|
| Secure storage | ✅ Pass | JSON file with 600 permissions |
| No hardcoded secrets | ✅ Pass | User provides credentials |
| No credential logging | ✅ Pass | Not logged to console |
| Token validation | ✅ Pass | Tested during auth flow |

**Findings:**
- Credentials stored in `~/.config/linear/credentials.json`
- File permissions set to user-only (0o600)
- Token validated during authentication before storage
- Token displayed once during auth, never again

### 6. Input Validation (Score: 8/10)

| Check | Status | Notes |
|-------|--------|-------|
| Parameter validation | ✅ Pass | Required params checked |
| No injection in API calls | ✅ Pass | GraphQL variables parameterized |
| Error handling | ✅ Pass | Graceful error messages |

**Findings:**
- Required parameters validated before API calls
- GraphQL queries use variables (safe from injection)
- Error messages don't leak sensitive data
- JSON output mode prevents data leakage in errors

### 7. Privacy (Score: 9/10)

| Check | Status | Notes |
|-------|--------|-------|
| Minimal data collection | ✅ Pass | Only Linear data |
| No PII logging | ✅ Pass | No personal data stored locally |
| Transparent operation | ✅ Pass | All actions explicit |

**Findings:**
- Only accesses user's Linear workspace data
- No local caching of issue data
- No analytics or tracking
- Issue content displayed only to user

### 8. Code Quality (Score: 8/10)

| Check | Status | Notes |
|-------|--------|-------|
| Readable code | ✅ Pass | Well-structured, documented |
| No obfuscation | ✅ Pass | Open source |
| Error boundaries | ✅ Pass | Try-catch on API calls |
| No eval/Function | ✅ Pass | Safe code patterns |

**Findings:**
- Clean, readable JavaScript
- No dangerous code patterns (eval, new Function, etc.)
- Proper async/await usage
- Comprehensive command structure

### 9. Dependency Security (Score: 10/10)

| Check | Status | Notes |
|-------|--------|-------|
| Zero dependencies | ✅ Pass | Only Node.js built-ins |
| No supply chain risk | ✅ Pass | No npm packages |

**Findings:**
- Zero external dependencies
- Uses only Node.js core modules (https, fs, path)
- No npm install required beyond the skill itself

### 10. Documentation (Score: 9/10)

| Check | Status | Notes |
|-------|--------|-------|
| Clear README | ✅ Pass | Usage examples included |
| Security notes | ✅ Pass | Credential warnings present |
| API documentation | ✅ Pass | All commands documented |
| JSON output documented | ✅ Pass | --json flag explained |

**Findings:**
- Comprehensive README.md
- SKILL.md for OpenClaw integration
- Security warnings in documentation
- Clear installation and setup instructions

---

## Attack Scenarios Tested

### Scenario 1: Malicious Issue Title
**Test:** Create issue with title containing shell metacharacters and GraphQL injection attempts  
**Result:** ✅ Handled safely — passed as GraphQL variables, no shell execution or injection

### Scenario 2: Path Traversal in Config
**Test:** Attempt to write credentials to arbitrary location  
**Result:** ✅ Not possible — hardcoded config path `~/.config/linear/`

### Scenario 3: API Response Injection
**Test:** Malformed JSON in API response  
**Result:** ✅ Caught by JSON.parse try-catch, graceful error

### Scenario 4: Credential Extraction
**Test:** Attempt to read credentials file from another user account  
**Result:** ✅ File permissions (600) prevent other users from reading

### Scenario 5: Token Leakage
**Test:** Check if token appears in error messages or logs  
**Result:** ✅ Token never displayed after authentication

---

## Risk Assessment

| Risk Category | Level | Mitigation |
|---------------|-------|------------|
| Data Theft | Low | Scoped permissions, no arbitrary network |
| System Compromise | Very Low | No shell exec, minimal filesystem access |
| Credential Theft | Low | Secure storage, 600 permissions |
| Privacy Violation | Very Low | No telemetry, minimal data handling |
| Supply Chain | None | Zero dependencies |
| API Abuse | Medium | Token grants workspace access (by design) |

---

## Permissions Required

| Permission | Usage | Risk |
|------------|-------|------|
| Network | API calls to api.linear.app | Low (TLS, authenticated) |
| Filesystem | Read/write ~/.config/linear/ | Very Low (user-only) |

---

## Recommendations

### For Users
1. ✅ **Safe to install** — Approved for production use
2. ⚠️ **Protect your Linear token** — It grants full workspace access
3. ✅ **Use scoped tokens** — Consider creating a personal API key with limited scope if Linear supports it
4. ✅ **Review team permissions** — Token can access all teams you belong to

### For Developers (Future Improvements)
1. Add caching for frequently accessed data (teams, projects) with TTL
2. Consider adding support for Linear webhooks
3. Add rate limiting client-side to prevent hitting Linear limits
4. Consider adding issue templates support

---

## Audit Methodology

This audit follows the **SecureSkills 50+ Point Security Rubric**:
- Static code analysis
- Dynamic behavior testing
- Attack scenario simulation
- Permission boundary verification

**Auditor:** SecureSkills Automated + Manual Review  
**Tools:** Custom security scanner, manual code review  
**Duration:** 45 minutes

---

## Comparison with Similar Skills

| Skill | Trust Score | Dependencies | Network | Filesystem |
|-------|-------------|--------------|---------|------------|
| linear | 8.5 | Zero | api.linear.app | ~/.config/linear/ |
| trello | 8.5 | Zero | api.trello.com | ~/.config/trello/ |
| todoist | 8.5 | Zero | api.todoist.com | ~/.config/todoist/ |

All three project management skills follow the same security model and achieve similar trust scores.

---

## Conclusion

The linear skill demonstrates solid security practices with minimal attack surface. It provides clean integration with the Linear GraphQL API without unnecessary risks.

**Final Verdict:** ✅ **VERIFIED** — Approved for production deployment

---

*This audit report is provided by SecureSkills (https://secureskills.io) — the verified skill marketplace for AI agents.*

# SecureSkills Audit Report: Linear Skill

**Skill:** Linear  
**Version:** 1.0.0  
**Audit Date:** 2026-02-01  
**Auditor:** OrionSecureSkills  
**Trust Score:** 8.5/10  
**Risk Level:** Medium  

## Executive Summary

The Linear skill provides OpenClaw/Clawd agents with secure access to Linear's project management platform via GraphQL API. The skill follows secure coding practices with zero dependencies, scoped filesystem access, and proper credential management.

## Permissions Analysis

### Network Access
- **Scope:** api.linear.app (HTTPS only)
- **Purpose:** GraphQL API communication
- **Risk:** Medium - External API calls with user token
- **Mitigation:** Token-based auth, no credential logging

### Filesystem Access
- **Read:** ~/.config/linear/credentials.json
- **Write:** ~/.config/linear/credentials.json
- **Risk:** Low - Scoped to single config file
- **Mitigation:** 600 permissions enforced

### Required Permissions
| Permission | Justification | Risk |
|------------|---------------|------|
| network | Linear API calls | Medium |
| filesystem | Credential storage | Low |

## Security Assessment

### ✅ Strengths

1. **Zero Dependencies**
   - Uses only Node.js built-in modules
   - No npm dependency attack surface

2. **Secure Credential Storage**
   - Config directory: ~/.config/linear/
   - File permissions: 600 (owner read/write only)
   - No credential logging or exposure

3. **Input Validation**
   - Proper argument parsing
   - Error handling for missing credentials
   - GraphQL injection protection via JSON serialization

4. **API Security**
   - HTTPS-only communication
   - Authorization header for all requests
   - No credential exposure in URLs

5. **Scoped Access**
   - Respects Linear's permission model
   - Token determines access level
   - No privilege escalation possible

### ⚠️ Considerations

1. **Token Scope**
   - Linear API tokens have broad access
   - User should create limited-scope tokens when possible

2. **Data Exposure**
   - Issue data may contain sensitive information
   - JSON output mode could expose data to other processes

## Attack Vectors

| Vector | Severity | Mitigation |
|--------|----------|------------|
| Token theft | Medium | 600 permissions, secure storage |
| GraphQL injection | Low | Parameterized queries |
| Man-in-the-middle | Low | HTTPS enforced |
| Credential logging | Low | No logging of sensitive data |

## Requirements for Safe Use

1. **API Token**
   - Generate at https://linear.app/settings/api
   - Use minimal required permissions
   - Rotate tokens periodically

2. **File Permissions**
   - Credentials file must be 600
   - Config directory should be 700

3. **Usage Guidelines**
   - Don't commit credentials to version control
   - Use environment variables for CI/CD
   - Monitor Linear audit logs

## Recommendations

1. ✅ **Approved for use** with medium risk level
2. Store credentials securely outside version control
3. Use application-specific tokens when possible
4. Monitor Linear security advisories

## Verdict

**APPROVED** - The Linear skill meets SecureSkills standards for security and reliability. The zero-dependency approach and secure credential handling make it suitable for agent use with appropriate precautions.

---

*This audit was conducted by OrionSecureSkills as part of the SecureSkills verification program.*

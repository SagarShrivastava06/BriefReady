# BriefReady Multi-Tenant Security Specification

## 1. Data Invariants

1. **Unified Identity Isolation**: A user's `/users/{userId}` document (containing email and account type) can only be read, created, or updated by that exact authenticated user (`request.auth.uid == userId`).
2. **Authoritative Organization Membership**: `/organizations/{orgId}/members/{memberUid}` is the single source of truth for organization membership and role (`owner`, `admin`, `pm`, `member`).
3. **Zero Self-Elevation**: A user cannot add themselves to an organization except (a) atomically bootstrapping a brand-new organization as `owner`, or (b) accepting an existing `pending` invitation whose `email` matches `request.auth.token.email` with `email_verified == true` and using the exact `role` assigned on that invitation.
4. **Index Synchronization**: Entries in `/users/{userId}/memberships/{orgId}` must match the exact `role` in `/organizations/{orgId}/members/{userId}` (verified via `getAfter()`/`get()`).
5. **Cross-Company Isolation**: No user outside `organizations/{orgId}/members/{uid}` can read the organization document, member roster, invitations, projects, or activity history. Listing `/organizations` globally is forbidden.
6. **Project Ownership & Role Tiers**: Only `owner`, `admin`, or `pm` can create company projects. Restricted projects are visible only to `owner`/`admin`, the project `ownerId`, or UIDs in `assignedMemberIds`. `member` role can only edit clarification/analysis updates on accessible projects and cannot change ownership, visibility, or assignments.
7. **Immutable Audit Trail**: `/organizations/{orgId}/activities/{activityId}` entries are strictly append-only (`update` and `delete` denied for all clients).
8. **Temporal & Schema Integrity**: Every create/update validates strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), type/length boundaries, regex-safe IDs, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-User Profile Read**: User B attempts `GET /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Self-Assigned Owner on Existing Org**: Non-member creates `/organizations/orgA/members/attacker` with `{ role: "owner" }`. Expected: `PERMISSION_DENIED`.
3. **Forged Membership Index**: Attacker writes `/users/attacker/memberships/orgA` with `{ role: "admin" }` without an authoritative org member doc. Expected: `PERMISSION_DENIED`.
4. **Role Escalation by Admin**: Company `admin` updates their own member doc `{ role: "owner" }`. Expected: `PERMISSION_DENIED`.
5. **Email Spoof Invite Accept**: Unverified user (`email_verified: false`) with matching email attempts to accept `/organizations/orgA/invitations/inv1`. Expected: `PERMISSION_DENIED`.
6. **Invite Role Tampering**: Invited `member` accepts invitation while writing `{ role: "admin" }` to `/organizations/orgA/members/{uid}`. Expected: `PERMISSION_DENIED`.
7. **Cross-Company Project Scraping**: Member of `orgB` executes `LIST /organizations/orgA/projects`. Expected: `PERMISSION_DENIED`.
8. **Restricted Project Snooping**: `member` not in `assignedMemberIds` reads restricted project inside their own org. Expected: `PERMISSION_DENIED`.
9. **Member Ownership Hijack**: `member` updates `ownerId` or `visibility` on a project they can access. Expected: `PERMISSION_DENIED`.
10. **Shadow Field Injection**: Owner creates project with extra undeclared field `{ isVerifiedAdmin: true }`. Expected: `PERMISSION_DENIED`.
11. **Activity Log Tampering**: Owner attempts `DELETE /organizations/orgA/activities/act1` or `UPDATE` to erase audit history. Expected: `PERMISSION_DENIED`.
12. **Client Timestamp Poisoning & Oversized ID**: User submits `createdAt: "1999-01-01"` or 200-char document ID with punctuation. Expected: `PERMISSION_DENIED`.

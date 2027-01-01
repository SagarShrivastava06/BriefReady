/**
 * Phase 0 Security TDD Specification for BriefReady Firestore Rules.
 * Run against the Firebase Local Emulator Suite when testing rules locally:
 *   firebase emulators:exec "npx vitest run firestore.rules.test.ts"
 *
 * All 12 adversarial "Dirty Dozen" payloads below must fail with PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  {
    id: 1,
    name: "Cross-user profile read",
    operation: "GET /users/userA as userB",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Self-assigned owner on existing org",
    operation: "CREATE /organizations/orgA/members/attacker { role: 'owner' }",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Forged membership index without authoritative org member",
    operation: "CREATE /users/attacker/memberships/orgA { role: 'admin' }",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Admin self-promotion to owner",
    operation: "UPDATE /organizations/orgA/members/adminUid { role: 'owner' }",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Unverified email attempting invite acceptance",
    operation: "UPDATE /organizations/orgA/invitations/inv1 (email_verified: false)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Invite role tampering during acceptance",
    operation: "CREATE /organizations/orgA/members/inviteeUid { role: 'admin' } for 'member' invite",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Cross-company project list scraping",
    operation: "LIST /organizations/orgA/projects as member of orgB",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Restricted project read by unassigned member",
    operation: "GET /organizations/orgA/projects/restricted1 as unassigned member",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Member attempting project ownership or visibility hijack",
    operation: "UPDATE /organizations/orgA/projects/p1 { visibility: 'workspace', ownerId: 'memberUid' }",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Shadow field injection on project create",
    operation: "CREATE /organizations/orgA/projects/p2 { ...valid, isVerifiedAdmin: true }",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Activity audit log deletion or mutation",
    operation: "DELETE /organizations/orgA/activities/act1 as org owner",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Client timestamp poisoning & invalid doc ID",
    operation: "CREATE /organizations/bad$id/projects/p3 { createdAt: clientDate }",
    expected: "PERMISSION_DENIED",
  },
] as const;

export const COLLECTION_GROUP_INVITATION_CASES = [
  {
    id: 1,
    name: "Verified user lists own pending invitations",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' && status == 'pending' (auth: email='Alice@Example.com', email_verified=true)",
    expected: "ALLOWED",
  },
  {
    id: 2,
    name: "Verified user attempts to list another user's invitations",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'bob@example.com' && status == 'pending' (auth: email='alice@example.com', email_verified=true)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Unverified user attempts to list own pending invitations",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' && status == 'pending' (auth: email='alice@example.com', email_verified=false)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Verified user queries own invitations without status == 'pending' constraint",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' (auth: email='alice@example.com', email_verified=true)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Verified user queries own accepted or revoked invitations",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' && status == 'accepted' (auth: email='alice@example.com', email_verified=true)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Unauthenticated caller attempts collectionGroup invitations query",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' && status == 'pending' (auth: null)",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Verified user without email claim attempts collectionGroup query",
    operation:
      "COLLECTION_GROUP LIST invitations where email == 'alice@example.com' && status == 'pending' (auth: email=undefined, email_verified=true)",
    expected: "PERMISSION_DENIED",
  },
] as const;


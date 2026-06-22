# Firestore Security Specification

## 1. Data Invariants

- **User Profiles:** A user profile can only be created by the authenticated user themselves and must be initialized as 'user' role. Admins can update roles.
- **System Admin:** The root admin role can only be obtained if the email matches the predefined bootstrapped admin (`dolamthien@gmail.com`).
- **Clients (Multi-tenant):** Clients can only be modified by Admins. Normal users cannot mutate them.
- **Library Entities (Questions, Tests, Blueprints, Skills, Categories, Tags, Levels):** Read access is open to all signed-in users so they can take tests, but only Admins can create, update, or delete them. `clientId` is an optional field. If provided, the entity falls under a specific tenant context.
- **Login Activity:** Read by admins only. Created by users themselves, tracking their current timestamp.
- **Test Sessions:** A user can only access their own test sessions (or if they are an admin). Creation must match their auth `uid` and server timestamp exactly.

## 2. The "Dirty Dozen" Payloads

Here are payloads designed to break the rules:

1. **Identity Spoofing (Create User for another UID):** Try to create `users/victimUID` with `request.auth.uid = attackerUID`.
2. **Privilege Escalation:** Try to create `users/myId` with `role: 'admin'`.
3. **Role Self-Sign (Update):** Attempt to update `users/myId` and change `role: 'admin'`.
4. **Denial of Wallet:** Try to set a `name` or `description` > 1000 characters.
5. **Missing Fields:** Try to create a Question without `correctAnswer`.
6. **Ghost Fields:** Try to create a User with `isAdmin: true` along with required fields.
7. **Timestamp Tampering:** Set `createdAt` to something other than `request.time`.
8. **PII Blanket Retrieval:** Try to list another user's test sessions or login activities.
9. **Invalid Type:** Try to send `score: "90"` instead of a number for a Test Session.
10. **Data Type Poisoning (Hierarchy):** Try to set `parentId: 123` (number instead of string) for Categories.
11. **Tenant Crossover:** Create an event with someone else's `clientId` and ensure they can't maliciously jump boundaries. (Note: Currently everyone who is admin can read/write across boundaries; this is intended until row-level tenant RBAC is needed).
12. **Status Shortcutting:** Attempt to delete a Question instead of updating its status without proper admin rights.

## 3. The Test Runner Framework
*Note: This framework tests the theoretical invariants via emulators if set up.*
```typescript
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { test } from 'vitest';

export async function setupEnv(auth?: any) {
  const env = await initializeTestEnvironment({
    projectId: 'test-project',
    firestore: {
      rules: readFileSync('DRAFT_firestore.rules', 'utf8'),
    },
  });
  return env.authenticatedContext(auth?.uid, auth);
}

// Emulate Test Runner asserting Dirty Dozen...
```

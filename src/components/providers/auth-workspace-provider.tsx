"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import {
  fetchUserProfile,
  loadOrgProjects,
  loadPendingInvitesForEmail,
  loadPersonalProjects,
  loadUserMemberships,
  updateActiveWorkspacePointer,
} from "@/lib/workspace-service";
import type {
  ActiveWorkspace,
  OrganizationInvitation,
  UserMembershipIndex,
  UserProfile,
  WorkspaceProject,
} from "@/types/workspace";

interface AuthWorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  emailVerified: boolean;
  profile: UserProfile | null;
  profileLoading: boolean;
  memberships: UserMembershipIndex[];
  activeWorkspace: ActiveWorkspace;
  pendingInvites: OrganizationInvitation[];
  workspaceProjects: WorkspaceProject[];
  projectsLoading: boolean;
  workspaceError: string | null;

  signInWithGoogle: () => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<User>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logOut: () => Promise<void>;

  refreshWorkspaceData: () => Promise<void>;
  switchWorkspace: (target: { type: "personal" } | { type: "organization"; orgId: string }) => Promise<void>;
}

const DEFAULT_ACTIVE_WORKSPACE: ActiveWorkspace = {
  type: "personal",
  orgName: "Personal Workspace",
};

const AuthWorkspaceContext = createContext<AuthWorkspaceContextValue | null>(null);

export function AuthWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [memberships, setMemberships] = useState<UserMembershipIndex[]>([]);
  const [activeWorkspace, setActiveWorkspace] =
    useState<ActiveWorkspace>(DEFAULT_ACTIVE_WORKSPACE);
  const [pendingInvites, setPendingInvites] = useState<OrganizationInvitation[]>([]);
  const [workspaceProjects, setWorkspaceProjects] = useState<WorkspaceProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  // Tracks which UID has already received a forced ID token refresh in this session
  // so unrelated workspace refreshes do not trigger redundant token requests.
  const refreshedUidRef = useRef<string | null>(null);

  const loadForUser = useCallback(
    async (currentUser: User, options?: { forceTokenRefresh?: boolean }) => {
      setProfileLoading(true);
      setWorkspaceError(null);
      try {
        const [userProfile, userMemberships] = await Promise.all([
          fetchUserProfile(currentUser.uid).catch(() => null),
          loadUserMemberships(currentUser.uid).catch(() => []),
        ]);

        setProfile(userProfile);
        setMemberships(userMemberships);

        let invites: OrganizationInvitation[] = [];
        if (currentUser.emailVerified && currentUser.email) {
          try {
            const shouldForceRefresh =
              Boolean(options?.forceTokenRefresh) &&
              refreshedUidRef.current !== currentUser.uid;
            if (shouldForceRefresh) {
              await currentUser.getIdToken(true);
              refreshedUidRef.current = currentUser.uid;
            }

            const tokenResult = await currentUser.getIdTokenResult(false);
            const claimEmail =
              typeof tokenResult.claims.email === "string"
                ? tokenResult.claims.email
                : null;
            const claimEmailVerified = tokenResult.claims.email_verified === true;

            if (process.env.NODE_ENV === "development") {
              console.log("AUTH CLAIM CHECK REACHED");
              console.log("AUTH PROVIDER LOAD CHECK");
              console.log("[AuthWorkspace] Pending invites auth check:", {
                currentUserEmail: currentUser.email,
                currentUserEmailVerified: currentUser.emailVerified,
                tokenEmail: claimEmail,
                tokenEmailVerified: claimEmailVerified,
              });
            }

            if (claimEmail && claimEmailVerified) {
  console.log("[Invite Debug] Calling invitation function");

  invites = await loadPendingInvitesForEmail(claimEmail).catch((error) => {
    console.error("[Invite Debug] Invitation function failed:", error);
    return [];
  });

  console.log("[Invite Debug] Invitation function returned:", invites.length);
} else {
  console.log("[Invite Debug] Invitation function skipped");
}
          } catch (tokenErr) {
            if (process.env.NODE_ENV === "development") {
              console.debug(
                "[AuthWorkspace] Failed to refresh/read ID token claims:",
                tokenErr instanceof Error ? tokenErr.message : String(tokenErr)
              );
            }
            invites = [];
          }
        }
        setPendingInvites(invites);

        // Resolve active workspace strictly from authoritative DB membership index
        let resolved: ActiveWorkspace = {
          type: "personal",
          orgName:
            userProfile?.accountType === "client"
              ? "Client Workspace"
              : "Personal Workspace",
        };

        if (
          userProfile?.activeWorkspaceType === "organization" &&
          userProfile.activeOrgId
        ) {
          const match = userMemberships.find((m) => m.orgId === userProfile.activeOrgId);
          if (match) {
            resolved = {
              type: "organization",
              orgId: match.orgId,
              orgName: match.orgName,
              orgSlug: match.orgSlug,
              role: match.role,
            };
          }
        }

        setActiveWorkspace(resolved);

        setProjectsLoading(true);
        try {
          if (resolved.type === "organization" && resolved.orgId && resolved.role) {
            const list = await loadOrgProjects({
              orgId: resolved.orgId,
              uid: currentUser.uid,
              role: resolved.role,
            });
            setWorkspaceProjects(list);
          } else {
            const list = await loadPersonalProjects(currentUser.uid);
            setWorkspaceProjects(list);
          }
        } catch {
          setWorkspaceProjects([]);
        } finally {
          setProjectsLoading(false);
        }
      } catch {
        setWorkspaceError("Unable to load workspace data. Please refresh and try again.");
      } finally {
        setProfileLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        refreshedUidRef.current = null;
        setProfile(null);
        setMemberships([]);
        setPendingInvites([]);
        setWorkspaceProjects([]);
        setActiveWorkspace(DEFAULT_ACTIVE_WORKSPACE);
        setProfileLoading(false);
        return;
      }

      void loadForUser(nextUser, { forceTokenRefresh: true });
    });

    return unsubscribe;
  }, [loadForUser]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  }, []);

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
      await sendEmailVerification(cred.user);
      return cred.user;
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error("No signed-in user.");
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      await refreshed.getIdToken(true);
      refreshedUidRef.current = refreshed.uid;
    }
    setUser(refreshed);
    await loadForUser(refreshed, { forceTokenRefresh: false });
    return refreshed.emailVerified;
  }, [loadForUser]);

  const logOut = useCallback(async () => {
    refreshedUidRef.current = null;
    await signOut(auth);
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadForUser(auth.currentUser, { forceTokenRefresh: false });
  }, [loadForUser]);

  const switchWorkspace = useCallback(
    async (target: { type: "personal" } | { type: "organization"; orgId: string }) => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;

      if (target.type === "personal") {
        await updateActiveWorkspacePointer({
          uid,
          activeWorkspaceType: "personal",
        });
      } else {
        const match = memberships.find((m) => m.orgId === target.orgId);
        if (!match) {
          throw new Error("You are not a member of the selected organization.");
        }
        await updateActiveWorkspacePointer({
          uid,
          activeWorkspaceType: "organization",
          activeOrgId: match.orgId,
        });
      }
      await loadForUser(auth.currentUser, { forceTokenRefresh: false });
    },
    [memberships, loadForUser]
  );

  return (
    <AuthWorkspaceContext.Provider
      value={{
        user,
        authReady,
        emailVerified: Boolean(user?.emailVerified),
        profile,
        profileLoading,
        memberships,
        activeWorkspace,
        pendingInvites,
        workspaceProjects,
        projectsLoading,
        workspaceError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        logOut,
        refreshWorkspaceData,
        switchWorkspace,
      }}
    >
      {children}
    </AuthWorkspaceContext.Provider>
  );
}

export function useAuthWorkspace() {
  const ctx = useContext(AuthWorkspaceContext);
  if (!ctx) {
    throw new Error("useAuthWorkspace must be used inside AuthWorkspaceProvider");
  }
  return ctx;
}

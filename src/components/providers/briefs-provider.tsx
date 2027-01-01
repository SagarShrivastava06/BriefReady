"use client";

import React, { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { createSampleDemoAnalysis } from "@/lib/sample-data";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  loadSavedBriefs,
  persistPreferences,
  persistSavedBriefs,
} from "@/lib/storage";
import {
  createWorkspaceProject,
  deleteWorkspaceProject,
  updateWorkspaceProject,
} from "@/lib/workspace-service";
import type { AnalysisRecord, UserPreferences } from "@/types/analysis";
import { canManageProjectMeta, type ProjectVisibility, type WorkspaceProject } from "@/types/workspace";

interface BriefsContextValue {
  briefs: AnalysisRecord[];
  workspaceProjectMeta: Record<string, WorkspaceProject>;
  hydrated: boolean;
  isCloudSynced: boolean;
  preferences: UserPreferences;
  saveBrief: (
    record: AnalysisRecord,
    options?: { visibility?: ProjectVisibility; assignedMemberIds?: string[] }
  ) => void;
  updateBrief: (
    id: string,
    updater: (prev: AnalysisRecord) => AnalysisRecord,
    options?: { visibility?: ProjectVisibility; assignedMemberIds?: string[]; logSummary?: string }
  ) => void;
  deleteBrief: (id: string) => void;
  getBriefById: (id: string) => AnalysisRecord | undefined;
  updatePreferences: (next: Partial<UserPreferences>) => void;
  clearAllLocalData: () => void;
  ensureSampleDemo: () => AnalysisRecord;
}

const BriefsContext = createContext<BriefsContextValue | null>(null);

interface StoreState {
  briefs: AnalysisRecord[];
  preferences: UserPreferences;
}

const SERVER_STATE: StoreState = {
  briefs: [],
  preferences: DEFAULT_PREFERENCES,
};

let clientCache: StoreState | null = null;
const storeListeners = new Set<() => void>();

function ensureClientCache(): StoreState {
  if (clientCache === null) {
    clientCache = {
      briefs: loadSavedBriefs(),
      preferences: loadPreferences(),
    };
  }
  return clientCache;
}

function emitStoreChange() {
  for (const listener of storeListeners) listener();
}

function subscribeStore(callback: () => void) {
  storeListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (
      e.key === "briefready_saved_briefs_v1" ||
      e.key === "briefready_preferences_v1"
    ) {
      clientCache = {
        briefs: loadSavedBriefs(),
        preferences: loadPreferences(),
      };
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    storeListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getStoreSnapshot(): StoreState {
  return ensureClientCache();
}

function getServerStoreSnapshot(): StoreState {
  return SERVER_STATE;
}

function subscribeHydrated() {
  return () => {};
}

export function BriefsProvider({ children }: { children: React.ReactNode }) {
  const {
    user,
    authReady,
    emailVerified,
    profile,
    activeWorkspace,
    workspaceProjects,
    projectsLoading,
    refreshWorkspaceData,
  } = useAuthWorkspace();

  const localState = useSyncExternalStore(
    subscribeStore,
    getStoreSnapshot,
    getServerStoreSnapshot
  );
  const localHydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false
  );

  // Cloud mode activates whenever signed in with a verified email
  const isCloudSynced = Boolean(authReady && user && emailVerified);

  const { briefs, workspaceProjectMeta } = useMemo(() => {
    if (!isCloudSynced) {
      return {
        briefs: localState.briefs,
        workspaceProjectMeta: {} as Record<string, WorkspaceProject>,
      };
    }
    const metaMap: Record<string, WorkspaceProject> = {};
    const list: AnalysisRecord[] = [];
    for (const wp of workspaceProjects) {
      metaMap[wp.id] = wp;
      if (wp.analysis) {
        list.push(wp.analysis);
      }
    }
    // Sort newest updated first
    list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return { briefs: list, workspaceProjectMeta: metaMap };
  }, [isCloudSynced, localState.briefs, workspaceProjects]);

  const preferences = useMemo<UserPreferences>(() => {
    if (isCloudSynced && profile) {
      return {
        ...localState.preferences,
        displayName: profile.displayName || localState.preferences.displayName,
        role: profile.roleLabel || localState.preferences.role,
        company: profile.companyLabel || localState.preferences.company,
      };
    }
    return localState.preferences;
  }, [isCloudSynced, profile, localState.preferences]);

  const saveBrief = useCallback(
    (
      record: AnalysisRecord,
      options?: { visibility?: ProjectVisibility; assignedMemberIds?: string[] }
    ) => {
      if (isCloudSynced && user) {
        const displayName =
          profile?.displayName || user.displayName || user.email?.split("@")[0] || "Member";
        const orgId =
          activeWorkspace.type === "organization" ? activeWorkspace.orgId : undefined;
        void createWorkspaceProject({
          uid: user.uid,
          displayName,
          orgId,
          record,
          visibility: options?.visibility ?? "workspace",
          assignedMemberIds: options?.assignedMemberIds ?? [],
        }).then(() => refreshWorkspaceData());
        return;
      }

      const current = ensureClientCache();
      const exists = current.briefs.some((item) => item.id === record.id);
      const nextBriefs = exists
        ? current.briefs.map((item) => (item.id === record.id ? record : item))
        : [record, ...current.briefs];
      clientCache = { ...current, briefs: nextBriefs };
      persistSavedBriefs(nextBriefs);
      emitStoreChange();
    },
    [isCloudSynced, user, profile, activeWorkspace, refreshWorkspaceData]
  );

  const updateBrief = useCallback(
    (
      id: string,
      updater: (prev: AnalysisRecord) => AnalysisRecord,
      options?: {
        visibility?: ProjectVisibility;
        assignedMemberIds?: string[];
        logSummary?: string;
      }
    ) => {
      if (isCloudSynced && user) {
        const existingProject = workspaceProjectMeta[id];
        if (!existingProject) return;
        const updatedRecord: AnalysisRecord = {
          ...updater(existingProject.analysis),
          updatedAt: new Date().toISOString(),
        };
        const displayName =
          profile?.displayName || user.displayName || user.email?.split("@")[0] || "Member";
        const orgId =
          activeWorkspace.type === "organization" ? activeWorkspace.orgId : undefined;
        const memberTierOnly =
          Boolean(orgId) &&
          !canManageProjectMeta(activeWorkspace.role, existingProject, user.uid);

        void updateWorkspaceProject({
          uid: user.uid,
          displayName,
          orgId,
          record: updatedRecord,
          memberTierOnly,
          visibility: options?.visibility,
          assignedMemberIds: options?.assignedMemberIds,
          logSummary: options?.logSummary,
        }).then(() => refreshWorkspaceData());
        return;
      }

      const current = ensureClientCache();
      const nextBriefs = current.briefs.map((item) => {
        if (item.id !== id) return item;
        const updated = updater(item);
        return { ...updated, updatedAt: new Date().toISOString() };
      });
      clientCache = { ...current, briefs: nextBriefs };
      persistSavedBriefs(nextBriefs);
      emitStoreChange();
    },
    [
      isCloudSynced,
      user,
      workspaceProjectMeta,
      profile,
      activeWorkspace,
      refreshWorkspaceData,
    ]
  );

  const deleteBrief = useCallback(
    (id: string) => {
      if (isCloudSynced && user) {
        const existingProject = workspaceProjectMeta[id];
        const displayName =
          profile?.displayName || user.displayName || user.email?.split("@")[0] || "Member";
        const orgId =
          activeWorkspace.type === "organization" ? activeWorkspace.orgId : undefined;
        void deleteWorkspaceProject({
          uid: user.uid,
          displayName,
          projectId: id,
          projectName: existingProject?.projectName || "Project",
          orgId,
        }).then(() => refreshWorkspaceData());
        return;
      }

      const current = ensureClientCache();
      const nextBriefs = current.briefs.filter((item) => item.id !== id);
      clientCache = { ...current, briefs: nextBriefs };
      persistSavedBriefs(nextBriefs);
      emitStoreChange();
    },
    [isCloudSynced, user, workspaceProjectMeta, profile, activeWorkspace, refreshWorkspaceData]
  );

  const getBriefById = useCallback(
    (id: string) => {
      const found = briefs.find((item) => item.id === id);
      if (found) return found;
      if (id === "sample-ecommerce-demo") {
        return createSampleDemoAnalysis();
      }
      return undefined;
    },
    [briefs]
  );

  const updatePreferences = useCallback((nextPartial: Partial<UserPreferences>) => {
    const current = ensureClientCache();
    const updated = { ...current.preferences, ...nextPartial };
    clientCache = { ...current, preferences: updated };
    persistPreferences(updated);
    emitStoreChange();
  }, []);

  const clearAllLocalData = useCallback(() => {
    clientCache = {
      briefs: [],
      preferences: DEFAULT_PREFERENCES,
    };
    persistSavedBriefs([]);
    persistPreferences(DEFAULT_PREFERENCES);
    emitStoreChange();
  }, []);

  const ensureSampleDemo = useCallback(() => {
    const existing = briefs.find((item) => item.id === "sample-ecommerce-demo");
    if (existing) return existing;
    const demo = createSampleDemoAnalysis();
    if (!isCloudSynced) {
      const current = ensureClientCache();
      const nextBriefs = [demo, ...current.briefs.filter((i) => i.id !== demo.id)];
      clientCache = { ...current, briefs: nextBriefs };
      persistSavedBriefs(nextBriefs);
      emitStoreChange();
    }
    return demo;
  }, [briefs, isCloudSynced]);

  const hydrated = isCloudSynced ? !projectsLoading : localHydrated && authReady;

  return (
    <BriefsContext.Provider
      value={{
        briefs,
        workspaceProjectMeta,
        hydrated,
        isCloudSynced,
        preferences,
        saveBrief,
        updateBrief,
        deleteBrief,
        getBriefById,
        updatePreferences,
        clearAllLocalData,
        ensureSampleDemo,
      }}
    >
      {children}
    </BriefsContext.Provider>
  );
}

export function useBriefs() {
  const ctx = useContext(BriefsContext);
  if (!ctx) {
    throw new Error("useBriefs must be used inside BriefsProvider");
  }
  return ctx;
}

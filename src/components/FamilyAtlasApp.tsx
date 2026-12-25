"use client";

import {
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  CloudCheck,
  CloudSlash,
  CrosshairSimple,
  DownloadSimple,
  GitBranch,
  Graph,
  Monitor,
  Moon,
  Plus,
  Sparkle,
  Sun,
  TreeStructure,
  UploadSimple,
  X,
} from "@phosphor-icons/react";
import {
  addMemberToGraph,
  applySelfMemberFlag,
  createDimensionFromMember,
  deleteMemberFromGraph,
  getMemberFullName,
  loadGraphFromStorage,
  loadSelfMemberId,
  saveGraphToStorage,
  saveSelfMemberId,
  setMemberAsSelf,
  updateMemberInGraph,
  type NewMemberPayload,
} from "@/lib/graph-utils";
import {
  detectBrowserLocale,
  getDictionary,
  getLocalizedDimension,
  isRtlLocale,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  type Locale,
} from "@/lib/i18n";
import { buildKinshipLabelsMap, findKinship } from "@/lib/kinship";
import { GRAPH_SCHEMA_VERSION, SEED_FAMILY_GRAPH } from "@/lib/seed-data";
import {
  applyThemeToDocument,
  nextThemePreference,
  readStoredTheme,
  saveStoredTheme,
  type ThemePreference,
} from "@/lib/theme";
import type {
  FamilyGraphState,
  Member,
  RelativeAttachmentRole,
} from "@/lib/types";
import { FocusFamilyView } from "./FocusFamilyView";
import { MemberDetailDrawer } from "./MemberDetailDrawer";
import { MemberFormModal } from "./MemberFormModal";
import { RelationDock } from "./RelationDock";
import { TreeCanvas } from "./TreeCanvas";

interface ToastMessage {
  id: number;
  text: string;
  canUndo?: boolean;
}

export function FamilyAtlasApp() {
  const [graph, setGraph] = useState<FamilyGraphState>(SEED_FAMILY_GRAPH);
  const [hydrated, setHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    "loading" | "synced" | "saving" | "offline"
  >("loading");
  const selfMemberIdRef = useRef<string | null>(null);
  const revisionRef = useRef<number>(0);
  const isSavingRef = useRef<boolean>(false);

  const [locale, setLocale] = useState<Locale>("en");
  const [themePref, setThemePref] = useState<ThemePreference>("system");
  const [isDark, setIsDark] = useState(false);

  // Unified Focus Navigator (default on both phone & desktop for large-family clarity) + 2D Full Map
  const [viewMode, setViewMode] = useState<"focus" | "map">("focus");
  const [focusedMemberId, setFocusedMemberId] = useState<string>(
    SEED_FAMILY_GRAPH.dimensions[0]?.rootMemberIds[0] ??
      SEED_FAMILY_GRAPH.members[0]?.id ??
      ""
  );

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);

  // On-Canvas / On-Tree Relation Mode
  const [relationMode, setRelationMode] = useState(false);
  const [relationPersonAId, setRelationPersonAId] = useState<string | null>(
    null
  );
  const [relationPersonBId, setRelationPersonBId] = useState<string | null>(
    null
  );
  const [activeRelationSlot, setActiveRelationSlot] = useState<"a" | "b">("b");

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [defaultAnchorId, setDefaultAnchorId] = useState<string | undefined>(
    undefined
  );
  const [defaultRole, setDefaultRole] = useState<
    RelativeAttachmentRole | undefined
  >(undefined);

  const previousGraphRef = useRef<FamilyGraphState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = useMemo(() => getDictionary(locale), [locale]);
  const rtl = isRtlLocale(locale);

  const showToast = useCallback((text: string, canUndo = false) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 6000);
  }, []);

  const mergeRemoteGraph = useCallback(
    (
      remoteGraph: FamilyGraphState,
      preferredActiveDimId?: string | null
    ): FamilyGraphState => {
      const withSelf = applySelfMemberFlag(remoteGraph, selfMemberIdRef.current);
      if (
        preferredActiveDimId &&
        withSelf.dimensions.some((d) => d.id === preferredActiveDimId)
      ) {
        return { ...withSelf, activeDimensionId: preferredActiveDimId };
      }
      return withSelf;
    },
    []
  );

  const fetchSharedGraph = useCallback(
    async (opts?: { silent?: boolean; forceActiveDimId?: string | null }) => {
      if (isSavingRef.current) return;
      try {
        const res = await fetch("/api/family", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to fetch");
        const data = (await res.json()) as {
          ok: boolean;
          revision: number;
          graph: FamilyGraphState;
        };
        if (!data.ok || !data.graph) throw new Error("Invalid payload");
        if (data.revision !== revisionRef.current || !opts?.silent) {
          revisionRef.current = data.revision;
          setGraph((prev) => {
            const keepDim =
              opts?.forceActiveDimId ?? prev.activeDimensionId ?? null;
            const merged = mergeRemoteGraph(data.graph, keepDim);
            saveGraphToStorage(merged);
            return merged;
          });
        }
        setSyncStatus("synced");
      } catch {
        if (!opts?.silent) {
          setSyncStatus("offline");
        }
      }
    },
    [mergeRemoteGraph]
  );

  const commitSharedMutation = useCallback(
    async (
      body: Record<string, unknown>,
      opts?: { switchToCreatedDimension?: boolean }
    ) => {
      isSavingRef.current = true;
      setSyncStatus("saving");
      try {
        const res = await fetch("/api/family", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error("Save failed");
        const data = (await res.json()) as {
          ok: boolean;
          revision: number;
          graph: FamilyGraphState;
          createdDimensionId?: string;
        };
        if (!data.ok || !data.graph) throw new Error("Invalid response");
        revisionRef.current = data.revision;
        setGraph((prev) => {
          const targetDim =
            opts?.switchToCreatedDimension && data.createdDimensionId
              ? data.createdDimensionId
              : prev.activeDimensionId;
          const merged = mergeRemoteGraph(data.graph, targetDim);
          saveGraphToStorage(merged);
          return merged;
        });
        setSyncStatus("synced");
      } catch {
        setSyncStatus("offline");
        showToast(t.toastSyncError);
      } finally {
        isSavingRef.current = false;
      }
    },
    [mergeRemoteGraph, showToast, t.toastSyncError]
  );

  // Hydrate graph, locale, theme, and URL query params + fetch live shared family tree
  useEffect(() => {
    const storedSelf = loadSelfMemberId();
    selfMemberIdRef.current = storedSelf;

    const cachedGraph = applySelfMemberFlag(loadGraphFromStorage(), storedSelf);
    const params = new URLSearchParams(window.location.search);
    const paramDim = params.get("dim");
    const paramMember = params.get("member");
    const paramLang = params.get("lang");
    const paramA = params.get("a");
    const paramB = params.get("b");

    let resolvedLocale: Locale = "en";
    if (paramLang === "ar" || paramLang === "fr" || paramLang === "en") {
      resolvedLocale = paramLang;
    } else {
      try {
        const storedLang = window.localStorage.getItem(LOCALE_STORAGE_KEY);
        if (storedLang === "ar" || storedLang === "fr" || storedLang === "en") {
          resolvedLocale = storedLang;
        } else {
          resolvedLocale = detectBrowserLocale();
        }
      } catch {
        resolvedLocale = detectBrowserLocale();
      }
    }
    setLocale(resolvedLocale);
    document.documentElement.lang = resolvedLocale;
    document.documentElement.dir = isRtlLocale(resolvedLocale) ? "rtl" : "ltr";

    const initialTheme = readStoredTheme();
    setThemePref(initialTheme);
    setIsDark(applyThemeToDocument(initialTheme));

    let initialGraph = cachedGraph;
    if (paramDim && cachedGraph.dimensions.some((d) => d.id === paramDim)) {
      initialGraph = { ...cachedGraph, activeDimensionId: paramDim };
    }
    setGraph(initialGraph);

    if (paramMember && initialGraph.members.some((m) => m.id === paramMember)) {
      setSelectedMemberId(paramMember);
    }

    if (
      paramA &&
      paramB &&
      initialGraph.members.some((m) => m.id === paramA) &&
      initialGraph.members.some((m) => m.id === paramB)
    ) {
      setRelationMode(true);
      setRelationPersonAId(paramA);
      setRelationPersonBId(paramB);
    }

    setHydrated(true);

    // Pull latest shared family tree from cloud immediately
    void fetchSharedGraph({ forceActiveDimId: paramDim });
  }, [fetchSharedGraph]);

  // Live auto-refresh every 15s and whenever phone/browser tab regains focus
  useEffect(() => {
    if (!hydrated) return;
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void fetchSharedGraph({ silent: true });
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSharedGraph({ silent: true });
      }
    }, 15000);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(interval);
    };
  }, [hydrated, fetchSharedGraph]);

  // Follow live phone/OS dark mode when set to "system"
  useEffect(() => {
    if (!hydrated) return;
    setIsDark(applyThemeToDocument(themePref));
    saveStoredTheme(themePref);

    if (themePref !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setIsDark(applyThemeToDocument("system"));
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePref, hydrated]);

  // Sync locale attributes
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale, hydrated]);

  // Persist graph
  useEffect(() => {
    if (!hydrated) return;
    saveGraphToStorage(graph);
  }, [graph, hydrated]);

  // Sync URL params
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams();
    params.set("lang", locale);
    params.set("dim", graph.activeDimensionId);
    if (selectedMemberId) params.set("member", selectedMemberId);
    if (relationMode && relationPersonAId && relationPersonBId) {
      params.set("a", relationPersonAId);
      params.set("b", relationPersonBId);
    }
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [
    hydrated,
    locale,
    graph.activeDimensionId,
    selectedMemberId,
    relationMode,
    relationPersonAId,
    relationPersonBId,
  ]);

  const activeDimension = useMemo(
    () =>
      graph.dimensions.find((d) => d.id === graph.activeDimensionId) ??
      graph.dimensions[0],
    [graph.dimensions, graph.activeDimensionId]
  );

  const activeDimLocalized = useMemo(
    () =>
      activeDimension
        ? getLocalizedDimension(activeDimension, locale)
        : { name: "My Family", subtitle: "" },
    [activeDimension, locale]
  );

  const selectedMember = useMemo(
    () => graph.members.find((m) => m.id === selectedMemberId) ?? null,
    [graph.members, selectedMemberId]
  );

  const activeDimensionMembers = useMemo(
    () =>
      graph.members.filter((m) =>
        m.dimensionIds.includes(activeDimension?.id ?? "")
      ),
    [graph.members, activeDimension]
  );

  // Keep focusedMemberId valid whenever activeDimension or remote graph changes
  const resolvedFocusedMemberId = useMemo(() => {
    if (
      focusedMemberId &&
      activeDimensionMembers.some((m) => m.id === focusedMemberId)
    ) {
      return focusedMemberId;
    }
    const rootId = activeDimension?.rootMemberIds.find((id) =>
      activeDimensionMembers.some((m) => m.id === id)
    );
    return rootId ?? activeDimensionMembers[0]?.id ?? "";
  }, [focusedMemberId, activeDimensionMembers, activeDimension]);

  // O(N) kinship label map anchored on "You" (or root if "You" isn't set) so relations are always visible on cards
  const selfMember = useMemo(
    () => graph.members.find((m) => m.isSelf) ?? null,
    [graph.members]
  );

  const kinshipLabels = useMemo(
    () => buildKinshipLabelsMap(graph, selfMember?.id, locale),
    [graph, selfMember?.id, locale]
  );

  const parentDimension = useMemo(() => {
    if (!activeDimension?.parentDimensionId) return null;
    return (
      graph.dimensions.find((d) => d.id === activeDimension.parentDimensionId) ??
      null
    );
  }, [graph.dimensions, activeDimension]);

  const bridgeMember = useMemo(() => {
    if (!activeDimension?.bridgeMemberId) return null;
    return (
      graph.members.find((m) => m.id === activeDimension.bridgeMemberId) ?? null
    );
  }, [graph.members, activeDimension]);

  const relationResult = useMemo(() => {
    if (!relationMode || !relationPersonAId || !relationPersonBId) return null;
    return findKinship(graph, relationPersonAId, relationPersonBId, locale);
  }, [graph, relationMode, relationPersonAId, relationPersonBId, locale]);

  const highlightedPathIds = useMemo(() => {
    if (!relationMode || !relationResult?.found) return [];
    return relationResult.pathMemberIds;
  }, [relationMode, relationResult]);

  const toggleRelationMode = useCallback(() => {
    setRelationMode((prev) => {
      if (prev) return false;
      const self = graph.members.find((m) => m.isSelf) ?? graph.members[0];
      setRelationPersonAId((cur) => cur ?? self?.id ?? null);
      setActiveRelationSlot("b");
      setSelectedMemberId(null);
      return true;
    });
  }, [graph.members]);

  const handleEnterDimension = useCallback(
    (dimensionId: string, direction: "forward" | "back") => {
      startTransition(() => {
        addTransitionType(
          direction === "forward" ? "dimension-forward" : "dimension-back"
        );
        setGraph((prev) => ({
          ...prev,
          activeDimensionId: dimensionId,
        }));
      });
    },
    []
  );

  const handleTreeMemberClick = useCallback(
    (memberId: string) => {
      if (relationMode) {
        if (activeRelationSlot === "a") {
          setRelationPersonAId(memberId);
          setActiveRelationSlot("b");
        } else {
          setRelationPersonBId(memberId);
        }
        return;
      }
      startTransition(() => {
        setSelectedMemberId(memberId);
      });
    },
    [relationMode, activeRelationSlot]
  );

  const handleSelectDrawerMember = useCallback((memberId: string) => {
    startTransition(() => {
      setSelectedMemberId(memberId);
    });
  }, []);

  const handleCloseDrawer = useCallback(() => {
    startTransition(() => {
      setSelectedMemberId(null);
    });
  }, []);

  const openAddModal = useCallback(
    (anchorId?: string, role?: RelativeAttachmentRole) => {
      setModalMode("add");
      setEditingMember(null);
      setDefaultAnchorId(anchorId);
      setDefaultRole(role ?? "child");
      setModalOpen(true);
    },
    []
  );

  const openEditModal = useCallback((member: Member) => {
    setModalMode("edit");
    setEditingMember(member);
    setModalOpen(true);
  }, []);

  const editingCurrentParentId = useMemo(() => {
    if (!editingMember) return "";
    const parentEdge = graph.edges.find(
      (e) => e.type === "parent-child" && e.to === editingMember.id
    );
    return parentEdge?.from ?? "";
  }, [editingMember, graph.edges]);

  const handleSubmitAdd = useCallback(
    (payload: NewMemberPayload) => {
      setGraph((prev) => {
        previousGraphRef.current = prev;
        const { nextState, createdMember } = addMemberToGraph(prev, payload);
        const dim = prev.dimensions.find((d) => d.id === payload.dimensionId);
        const dimName = dim ? getLocalizedDimension(dim, locale).name : "";
        showToast(t.toastAdded(getMemberFullName(createdMember), dimName), true);
        return nextState;
      });
      void commitSharedMutation({ action: "add-member", payload });
    },
    [showToast, locale, t, commitSharedMutation]
  );

  const handleSubmitEdit = useCallback(
    (
      memberId: string,
      updates: Partial<Omit<Member, "id" | "dimensionIds">>,
      newParentId?: string | null
    ) => {
      setGraph((prev) => {
        previousGraphRef.current = prev;
        return updateMemberInGraph(prev, memberId, updates, newParentId);
      });
      showToast(t.toastSavedEdit);
      void commitSharedMutation({
        action: "update-member",
        memberId,
        updates,
        newParentId,
      });
    },
    [showToast, t, commitSharedMutation]
  );

  const handleDeleteMember = useCallback(
    (memberId: string) => {
      const target = graph.members.find((m) => m.id === memberId);
      setGraph((prev) => {
        previousGraphRef.current = prev;
        return deleteMemberFromGraph(prev, memberId);
      });
      startTransition(() => {
        setSelectedMemberId(null);
      });
      showToast(
        t.toastRemoved(target ? getMemberFullName(target) : ""),
        true
      );
      void commitSharedMutation({ action: "delete-member", memberId });
    },
    [graph.members, showToast, t, commitSharedMutation]
  );

  const handleSetSelf = useCallback(
    (memberId: string) => {
      const target = graph.members.find((m) => m.id === memberId);
      selfMemberIdRef.current = memberId;
      saveSelfMemberId(memberId);
      setGraph((prev) => setMemberAsSelf(prev, memberId));
      if (target) {
        showToast(t.toastSetSelf(getMemberFullName(target)));
      }
    },
    [graph.members, showToast, t]
  );

  const handleCreateDimension = useCallback(
    (bridgeMemberId: string, dimensionName: string) => {
      startTransition(() => {
        addTransitionType("dimension-forward");
        setGraph((prev) => {
          previousGraphRef.current = prev;
          const { nextState } = createDimensionFromMember(
            prev,
            bridgeMemberId,
            dimensionName
          );
          return nextState;
        });
        setSelectedMemberId(null);
      });
      showToast(t.toastCreatedDim(dimensionName), true);
      void commitSharedMutation(
        {
          action: "create-dimension",
          bridgeMemberId,
          dimensionName,
        },
        { switchToCreatedDimension: true }
      );
    },
    [showToast, t, commitSharedMutation]
  );

  const handleCompareOnTree = useCallback(
    (memberId: string) => {
      const self = graph.members.find((m) => m.isSelf);
      if (self && self.id !== memberId) {
        setRelationPersonAId(self.id);
        setRelationPersonBId(memberId);
        setActiveRelationSlot("b");
      } else {
        setRelationPersonAId(memberId);
        setRelationPersonBId(null);
        setActiveRelationSlot("b");
      }
      setRelationMode(true);
      startTransition(() => {
        setSelectedMemberId(null);
      });
    },
    [graph.members]
  );

  const handleFocusMemberFromChain = useCallback(
    (memberId: string) => {
      const target = graph.members.find((m) => m.id === memberId);
      if (!target) return;
      setFocusedMemberId(memberId);
      if (!target.dimensionIds.includes(graph.activeDimensionId)) {
        const nextDim = target.dimensionIds[0];
        if (nextDim) handleEnterDimension(nextDim, "forward");
        setTimeout(() => setFocusRequestId(memberId), 200);
      } else {
        setFocusRequestId(memberId);
      }
    },
    [graph.members, graph.activeDimensionId, handleEnterDimension]
  );

  const handleFocusInNavigator = useCallback(
    (memberId: string) => {
      const target = graph.members.find((m) => m.id === memberId);
      if (!target) return;
      setFocusedMemberId(memberId);
      setViewMode("focus");
      if (!target.dimensionIds.includes(graph.activeDimensionId)) {
        const nextDim = target.dimensionIds[0];
        if (nextDim) handleEnterDimension(nextDim, "forward");
      }
    },
    [graph.members, graph.activeDimensionId, handleEnterDimension]
  );

  const handleUndo = useCallback(() => {
    if (!previousGraphRef.current) return;
    const restored = previousGraphRef.current;
    previousGraphRef.current = null;
    setGraph(restored);
    setToast(null);
    void commitSharedMutation({ action: "replace-graph", graph: restored });
  }, [commitSharedMutation]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(graph, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kinatlas-family-tree.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.toastExported);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FamilyGraphState;
      if (
        !parsed ||
        !Array.isArray(parsed.members) ||
        !Array.isArray(parsed.edges) ||
        !Array.isArray(parsed.dimensions) ||
        parsed.dimensions.length === 0
      ) {
        showToast(t.toastInvalidJson);
        return;
      }
      previousGraphRef.current = graph;
      const importedGraph: FamilyGraphState = {
        ...parsed,
        version: GRAPH_SCHEMA_VERSION,
      };
      setGraph(applySelfMemberFlag(importedGraph, selfMemberIdRef.current));
      setSelectedMemberId(null);
      setRelationMode(false);
      showToast(t.toastImported, true);
      void commitSharedMutation({
        action: "replace-graph",
        graph: importedGraph,
      });
    } catch {
      showToast(t.toastReadJsonErr);
    } finally {
      e.target.value = "";
    }
  };

  const handleResetTemplate = () => {
    previousGraphRef.current = graph;
    setGraph(applySelfMemberFlag(SEED_FAMILY_GRAPH, selfMemberIdRef.current));
    setSelectedMemberId(null);
    setRelationMode(false);
    setRelationPersonAId(null);
    setRelationPersonBId(null);
    showToast(t.toastResetFamily, true);
    void commitSharedMutation({
      action: "replace-graph",
      graph: SEED_FAMILY_GRAPH,
    });
  };

  const themeLabel =
    themePref === "system"
      ? t.themeSystem
      : themePref === "dark"
        ? t.themeDark
        : t.themeLight;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white dark:bg-[#0b0f0e]">
      <a
        href="#atlas-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-[#14533c] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]"
      >
        {t.skipToTree}
      </a>

      {/* Clean Single-Line Header (Spacious on Phones & Desktops) */}
      <header
        style={{ viewTransitionName: "persistent-nav" }}
        className="sticky top-0 z-40 h-14 border-b border-[#e5e7eb] bg-white/95 backdrop-blur-md sm:h-16 dark:border-[#23302b] dark:bg-[#0b0f0e]/95"
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          {/* Brand Mark */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#14533c] text-white dark:bg-[#1f7a58]">
              <TreeStructure size={18} weight="bold" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
              KinAtlas
            </span>
          </div>

          {/* Right Controls: Desktop shows View Switcher + Relation + Add; Phone keeps header super clean */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Desktop Focus View / Full Map Segmented Switcher */}
            <div
              role="group"
              aria-label="View mode"
              className="hidden items-center rounded-full border border-[#e5e7eb] bg-[#f5f6f7] p-0.5 md:inline-flex dark:border-[#23302b] dark:bg-[#141b18]"
            >
              <button
                type="button"
                onClick={() => setViewMode("focus")}
                aria-pressed={viewMode === "focus"}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "focus"
                    ? "bg-white text-[#14533c] shadow-2xs dark:bg-[#1f7a58] dark:text-white"
                    : "text-[#4b5563] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-white"
                }`}
              >
                <CrosshairSimple size={14} weight="bold" aria-hidden="true" />
                <span>{t.viewModeFocus}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                aria-pressed={viewMode === "map"}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "map"
                    ? "bg-white text-[#14533c] shadow-2xs dark:bg-[#1f7a58] dark:text-white"
                    : "text-[#4b5563] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-white"
                }`}
              >
                <Graph size={14} weight="bold" aria-hidden="true" />
                <span>{t.viewModeMap}</span>
              </button>
            </div>

            {/* Desktop On-Canvas Relation Toggle */}
            <button
              type="button"
              onClick={toggleRelationMode}
              aria-pressed={relationMode}
              className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] md:inline-flex ${
                relationMode
                  ? "bg-[#14533c] text-white dark:bg-[#1f7a58]"
                  : "border border-[#d1d5db] bg-white text-[#111827] hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
              }`}
            >
              <GitBranch size={15} weight="bold" aria-hidden="true" />
              <span>{t.relationModeBtn}</span>
            </button>

            {/* Language Switcher (EN / FR / ع) */}
            <div
              role="group"
              aria-label={t.languageAria}
              dir="ltr"
              className="inline-flex items-center rounded-full border border-[#e5e7eb] bg-[#f5f6f7] p-0.5 dark:border-[#23302b] dark:bg-[#141b18]"
            >
              {SUPPORTED_LOCALES.map((item) => {
                const active = locale === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLocale(item.code)}
                    aria-pressed={active}
                    title={item.nativeName}
                    className={`min-h-[30px] min-w-[30px] rounded-full px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] ${
                      active
                        ? "bg-white text-[#111827] shadow-2xs dark:bg-[#1f7a58] dark:text-white"
                        : "text-[#4b5563] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-white"
                    }`}
                  >
                    {item.short}
                  </button>
                );
              })}
            </div>

            {/* Theme Switcher (Auto / Dark / Light) */}
            <button
              type="button"
              onClick={() => setThemePref((prev) => nextThemePreference(prev))}
              aria-label={t.themeCycleAria}
              title={`${t.themeCycleAria}: ${themeLabel}`}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#111827] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#23302b] dark:bg-[#141b18] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-white"
            >
              {themePref === "system" ? (
                <Monitor size={16} aria-hidden="true" />
              ) : themePref === "dark" ? (
                <Moon size={16} weight="fill" aria-hidden="true" />
              ) : (
                <Sun size={16} weight="fill" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{themeLabel}</span>
            </button>

            {/* Desktop Add Member CTA */}
            <button
              type="button"
              onClick={() => openAddModal()}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-[#14533c] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0e3d2c] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] focus-visible:ring-offset-2 md:inline-flex dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
            >
              <Plus size={15} weight="bold" aria-hidden="true" />
              <span>{t.addMember}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Family Tree Workspace */}
      <main
        id="atlas-workspace"
        className="mx-auto w-full max-w-[1440px] flex-1 space-y-3 px-3 py-3 sm:space-y-3.5 sm:px-6 sm:py-5"
      >
        {/* Dimension Header & Switcher */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-[#e5e7eb] bg-white px-3.5 py-3 sm:px-4 sm:py-3.5 lg:flex-row lg:items-center lg:justify-between dark:border-[#23302b] dark:bg-[#141b18]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
              {parentDimension ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleEnterDimension(parentDimension.id, "back")
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[#f5f6f7] px-2.5 py-1 font-semibold text-[#111827] dark:bg-[#101513] dark:text-[#f3f4f6]"
                  >
                    {rtl ? (
                      <ArrowRight size={12} weight="bold" aria-hidden="true" />
                    ) : (
                      <ArrowLeft size={12} weight="bold" aria-hidden="true" />
                    )}
                    <span>
                      {getLocalizedDimension(parentDimension, locale).name}
                    </span>
                  </button>
                  {rtl ? (
                    <CaretLeft size={12} aria-hidden="true" />
                  ) : (
                    <CaretRight size={12} aria-hidden="true" />
                  )}
                  {bridgeMember ? (
                    <>
                      <span>
                        {t.viaBridge(getMemberFullName(bridgeMember))}
                      </span>
                      {rtl ? (
                        <CaretLeft size={12} aria-hidden="true" />
                      ) : (
                        <CaretRight size={12} aria-hidden="true" />
                      )}
                    </>
                  ) : null}
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#14533c] dark:text-[#6ee7b7]">
                  <Sparkle size={12} weight="fill" aria-hidden="true" />
                  <span>{t.activeDimensionLabel}</span>
                </span>
              )}
            </div>

            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-[#111827] sm:text-2xl dark:text-[#f3f4f6]">
                  {activeDimLocalized.name}
                </h1>
                <button
                  type="button"
                  onClick={() => void fetchSharedGraph()}
                  aria-label={t.syncRefreshAria}
                  title={t.syncRefreshAria}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    syncStatus === "offline"
                      ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#2a1215] dark:text-[#fca5a5]"
                      : "border-[#b3d9ca] bg-[#ecf6f2] text-[#14533c] hover:bg-[#14533c] hover:text-white dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
                  }`}
                >
                  {syncStatus === "offline" ? (
                    <CloudSlash size={12} aria-hidden="true" />
                  ) : syncStatus === "saving" || syncStatus === "loading" ? (
                    <ArrowsClockwise
                      size={12}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <CloudCheck size={12} weight="bold" aria-hidden="true" />
                  )}
                  <span>
                    {syncStatus === "offline"
                      ? t.syncOffline
                      : syncStatus === "saving" || syncStatus === "loading"
                        ? t.syncSaving
                        : t.syncLive}
                  </span>
                </button>
              </div>
              <span className="tabular-nums shrink-0 rounded-full bg-[#ecf6f2] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#14533c] lg:hidden dark:bg-[#132a22] dark:text-[#6ee7b7]">
                {activeDimensionMembers.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4b5563] sm:text-sm dark:text-[#94a3b8]">
              {activeDimLocalized.subtitle}
            </p>
          </div>

          {/* Dimension Pills (horizontal scroll on phones if multiple dimensions exist) */}
          {graph.dimensions.length > 1 ? (
            <div
              role="tablist"
              aria-label={t.familyDimensionsTitle}
              className="flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              {graph.dimensions.map((dim) => {
                const isActive = dim.id === graph.activeDimensionId;
                const count = graph.members.filter((m) =>
                  m.dimensionIds.includes(dim.id)
                ).length;
                const locDim = getLocalizedDimension(dim, locale);
                return (
                  <button
                    key={dim.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      if (isActive) return;
                      const isBack =
                        dim.id === activeDimension?.parentDimensionId;
                      handleEnterDimension(
                        dim.id,
                        isBack ? "back" : "forward"
                      );
                    }}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-[#14533c] text-white dark:bg-[#1f7a58]"
                        : "border border-[#e5e7eb] bg-[#f9fafb] text-[#374151] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#cbd5e1]"
                    }`}
                  >
                    <span>{locDim.name}</span>
                    <span
                      className={`tabular-nums rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white text-[#6b7280] dark:bg-[#18221e] dark:text-[#94a3b8]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="tabular-nums hidden shrink-0 items-center gap-2 rounded-full bg-[#14533c] px-3.5 py-1.5 text-xs font-semibold text-white lg:inline-flex dark:bg-[#1f7a58]">
              <span>{activeDimLocalized.name}</span>
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                {activeDimensionMembers.length}
              </span>
            </span>
          )}
        </div>

        {/* Visual On-Tree Relation Dock (when active) */}
        {relationMode ? (
          <ViewTransition enter="panel-fade" exit="panel-fade" default="none">
            <div>
              <RelationDock
                graph={graph}
                locale={locale}
                personAId={relationPersonAId}
                personBId={relationPersonBId}
                activeSlot={activeRelationSlot}
                result={relationResult}
                onActivateSlot={setActiveRelationSlot}
                onSelectSlotMember={(slot, id) => {
                  if (slot === "a") {
                    setRelationPersonAId(id);
                    setActiveRelationSlot("b");
                  } else {
                    setRelationPersonBId(id);
                  }
                }}
                onSwap={() => {
                  setRelationPersonAId(relationPersonBId);
                  setRelationPersonBId(relationPersonAId);
                }}
                onFocusMember={handleFocusMemberFromChain}
                onClose={() => setRelationMode(false)}
              />
            </div>
          </ViewTransition>
        ) : null}

        {/* Unified Responsive Workspace: Focus Navigator (default on phone & desktop) OR Full 2D Map */}
        <ViewTransition
          key={`${graph.activeDimensionId}-${viewMode}`}
          enter={{
            "dimension-forward": "dimension-forward",
            "dimension-back": "dimension-back",
            default: "none",
          }}
          exit={{
            "dimension-forward": "dimension-forward",
            "dimension-back": "dimension-back",
            default: "none",
          }}
          default="none"
        >
          <div>
            {viewMode === "focus" ? (
              <FocusFamilyView
                graph={graph}
                locale={locale}
                activeDimensionId={graph.activeDimensionId}
                focusedMemberId={resolvedFocusedMemberId}
                selectedMemberId={selectedMemberId}
                kinshipLabels={kinshipLabels}
                relationMode={relationMode}
                relationPersonAId={relationPersonAId}
                relationPersonBId={relationPersonBId}
                highlightedPathIds={highlightedPathIds}
                onFocusMember={setFocusedMemberId}
                onInspectMember={handleSelectDrawerMember}
                onRelationPickMember={handleTreeMemberClick}
                onAddRelative={(anchorId, role) => openAddModal(anchorId, role)}
                onEnterDimension={handleEnterDimension}
              />
            ) : (
              <TreeCanvas
                graph={graph}
                locale={locale}
                isDark={isDark}
                activeDimensionId={graph.activeDimensionId}
                selectedMemberId={selectedMemberId}
                kinshipLabels={kinshipLabels}
                relationMode={relationMode}
                relationPersonAId={relationPersonAId}
                relationPersonBId={relationPersonBId}
                highlightedPathIds={highlightedPathIds}
                focusRequestMemberId={focusRequestId}
                onFocusHandled={() => setFocusRequestId(null)}
                onSelectMember={handleTreeMemberClick}
                onQuickAddRelative={(anchorId) => openAddModal(anchorId, "child")}
                onFocusInNavigator={handleFocusInNavigator}
                onEnterDimension={handleEnterDimension}
              />
            )}
          </div>
        </ViewTransition>
      </main>

      {/* Compact Family Backup Footer (extra bottom clearance on mobile for thumb nav bar) */}
      <footer className="mt-4 border-t border-[#e5e7eb] bg-[#f5f6f7] pt-4 pb-24 md:py-4 dark:border-[#23302b] dark:bg-[#101513]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
              {t.archiveTitle}
            </p>
            <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {t.archiveDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#d1d5db] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#111827] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399]"
            >
              <DownloadSimple size={14} aria-hidden="true" />
              <span>{t.exportJson}</span>
            </button>

            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d1d5db] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#111827] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399]">
              <UploadSimple size={14} aria-hidden="true" />
              <span>{t.importJson}</span>
              <input
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={handleResetTemplate}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#6b7280] transition-colors hover:bg-white hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#141b18] dark:hover:text-white"
            >
              <ArrowCounterClockwise size={14} aria-hidden="true" />
              <span>{t.resetFamily}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Mobile Relation Result Banner (always visible above thumb nav while scrolling!) */}
      {relationMode && relationResult?.found && relationPersonAId && relationPersonBId ? (
        <div
          aria-live="polite"
          className="fixed inset-x-3 bottom-[72px] z-30 flex items-center justify-between gap-2 rounded-2xl border border-[#14533c] bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md md:hidden dark:border-[#34d399] dark:bg-[#13221c]/95"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                {relationResult.title}
              </span>
              <span className="tabular-nums shrink-0 rounded-full bg-[#ecf6f2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                {relationResult.degreeLabel}
              </span>
            </div>
            <p className="truncate text-xs text-[#4b5563] dark:text-[#cbd5e1]">
              {relationResult.shortChain}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRelationMode(false)}
            aria-label={t.closeRelationMode}
            className="shrink-0 rounded-full p-1.5 text-[#4b5563] hover:bg-[#f5f6f7] dark:text-[#cbd5e1] dark:hover:bg-[#1c2f27]"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Native-Style Sticky Bottom Thumb Bar (Phones <768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5e7eb] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-[#23302b] dark:bg-[#0b0f0e]/95"
      >
        <div className="grid h-16 grid-cols-4 items-center px-2">
          <button
            type="button"
            onClick={() => setViewMode("focus")}
            aria-current={viewMode === "focus" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              viewMode === "focus"
                ? "text-[#14533c] dark:text-[#6ee7b7]"
                : "text-[#6b7280] dark:text-[#94a3b8]"
            }`}
          >
            <CrosshairSimple
              size={20}
              weight={viewMode === "focus" ? "bold" : "regular"}
              aria-hidden="true"
            />
            <span>{t.mobileNavList}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("map")}
            aria-current={viewMode === "map" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              viewMode === "map"
                ? "text-[#14533c] dark:text-[#6ee7b7]"
                : "text-[#6b7280] dark:text-[#94a3b8]"
            }`}
          >
            <Graph
              size={20}
              weight={viewMode === "map" ? "bold" : "regular"}
              aria-hidden="true"
            />
            <span>{t.mobileNavCanvas}</span>
          </button>

          <button
            type="button"
            onClick={toggleRelationMode}
            aria-pressed={relationMode}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              relationMode
                ? "text-[#14533c] dark:text-[#6ee7b7]"
                : "text-[#6b7280] dark:text-[#94a3b8]"
            }`}
          >
            <GitBranch
              size={20}
              weight={relationMode ? "bold" : "regular"}
              aria-hidden="true"
            />
            <span>{t.mobileNavRelation}</span>
          </button>

          <button
            type="button"
            onClick={() => openAddModal()}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold text-[#14533c] dark:text-[#6ee7b7]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#14533c] text-white dark:bg-[#1f7a58]">
              <Plus size={14} weight="bold" aria-hidden="true" />
            </span>
            <span>{t.mobileNavAdd}</span>
          </button>
        </div>
      </nav>

      {/* Member Detail Drawer / Mobile Bottom Sheet */}
      <MemberDetailDrawer
        graph={graph}
        locale={locale}
        member={selectedMember}
        activeDimensionId={graph.activeDimensionId}
        onClose={handleCloseDrawer}
        onSelectMember={handleSelectDrawerMember}
        onEditMember={openEditModal}
        onAddRelative={(anchorId, role) => openAddModal(anchorId, role)}
        onDeleteMember={handleDeleteMember}
        onSetSelf={handleSetSelf}
        onEnterDimension={handleEnterDimension}
        onCreateDimensionFromMember={handleCreateDimension}
        onCompareOnTree={handleCompareOnTree}
        onFocusInTree={handleFocusInNavigator}
      />

      {/* Add / Edit Member Modal / Mobile Bottom Sheet */}
      <MemberFormModal
        open={modalOpen}
        locale={locale}
        mode={modalMode}
        initialMember={editingMember}
        currentParentId={editingCurrentParentId}
        defaultAnchorId={defaultAnchorId}
        defaultRole={defaultRole}
        activeDimensionId={graph.activeDimensionId}
        activeDimensionName={activeDimLocalized.name}
        availableAnchors={
          activeDimensionMembers.length > 0
            ? activeDimensionMembers
            : graph.members
        }
        onClose={() => setModalOpen(false)}
        onSubmitAdd={handleSubmitAdd}
        onSubmitEdit={handleSubmitEdit}
      />

      {/* Accessible Live Toast Notification (clears mobile bottom nav bar!) */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 start-3 end-3 z-[60] flex items-center justify-between gap-3 rounded-full border border-[#1f2937] bg-[#111827] py-2.5 pe-3 ps-4 text-sm text-white shadow-xl md:bottom-4 md:end-auto md:start-4 md:max-w-md dark:border-[#2c3c36] dark:bg-[#18221e]"
        >
          <span className="truncate">{toast.text}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            {toast.canUndo ? (
              <button
                type="button"
                onClick={handleUndo}
                className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
              >
                {t.undo}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={t.dismissAria}
              className="rounded-full p-1 text-white/70 hover:text-white"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

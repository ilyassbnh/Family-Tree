"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowsInSimple,
  ArrowsOutSimple,
  ArrowUpRight,
  CaretDown,
  CaretUp,
  Crosshair,
  CrosshairSimple,
  MagnifyingGlass,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  MapPin,
  Plus,
  Rows,
  X,
} from "@phosphor-icons/react";
import { gsap } from "gsap";
import { useReducedMotion } from "motion/react";
import {
  getMemberAgeLabel,
  getMemberFullName,
} from "@/lib/graph-utils";
import {
  getDictionary,
  getLocalizedDimension,
  isRtlLocale,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";
import {
  getLocalizedFirstName,
  getLocalizedFullName,
  getLocalizedLocation,
  getLocalizedPlace,
  memberMatchesSearch,
} from "@/lib/name-i18n";
import {
  computeDimensionTreeLayout,
  NODE_HEIGHT,
  NODE_WIDTH,
  type PositionedNode,
} from "@/lib/tree-layout";
import type { FamilyGraphState, Member } from "@/lib/types";
import { MemberAvatar } from "./MemberAvatar";

interface TreeCanvasProps {
  graph: FamilyGraphState;
  locale: Locale;
  isDark: boolean;
  activeDimensionId: string;
  selectedMemberId: string | null;
  kinshipLabels: Map<string, string>;
  relationMode: boolean;
  relationPersonAId: string | null;
  relationPersonBId: string | null;
  highlightedPathIds: string[];
  focusRequestMemberId: string | null;
  onFocusHandled: () => void;
  onSelectMember: (memberId: string) => void;
  onQuickAddRelative: (anchorMemberId: string) => void;
  onFocusInNavigator: (memberId: string) => void;
  onEnterDimension: (dimensionId: string, direction: "forward" | "back") => void;
}

interface MemberNodeCardProps {
  node: PositionedNode;
  locale: Locale;
  t: Dictionary;
  kinshipLabel?: string;
  isSelected: boolean;
  isDrawerOpenForThis: boolean;
  relationMode: boolean;
  relationBadge: "1" | "2" | null;
  isHighlighted: boolean;
  isDimmed: boolean;
  onSelectMember: (id: string) => void;
  onQuickAddRelative: (id: string) => void;
  onFocusInNavigator: (id: string) => void;
  onEnterDimension: (dimId: string, direction: "forward" | "back") => void;
  onToggleCollapse: (id: string) => void;
}

const MemberNodeCard = memo(function MemberNodeCard({
  node,
  locale,
  t,
  kinshipLabel,
  isSelected,
  isDrawerOpenForThis,
  relationMode,
  relationBadge,
  isHighlighted,
  isDimmed,
  onSelectMember,
  onQuickAddRelative,
  onFocusInNavigator,
  onEnterDimension,
  onToggleCollapse,
}: MemberNodeCardProps) {
  const { member, linkedDimensions, childCount, isCollapsed } = node;
  const fullName = getLocalizedFullName(member, locale);
  const firstNameLoc = getLocalizedFirstName(member, locale);
  const ageLabel =
    member.isDeceased && member.birthYear && member.deathYear
      ? `${member.birthYear}–${member.deathYear}`
      : getMemberAgeLabel(member, {
          ageUnlisted: t.ageUnlisted,
          yearsShort: t.yearsShort,
          bornPrefix: t.bornPrefix,
          deceasedShort: t.deceasedBadge,
        });
  const location = getLocalizedLocation(member, locale);
  const primaryPlace = getLocalizedPlace(member.city || member.country, locale);
  const primaryBridge = linkedDimensions[0];
  const bridgeLabel = primaryBridge
    ? getLocalizedDimension(primaryBridge, locale).name
    : null;
  const rtl = isRtlLocale(locale);

  const borderClasses = isHighlighted
    ? "border-[#14533c] ring-2 ring-[#14533c]/35 bg-white shadow-[0_12px_28px_rgba(20,83,60,0.18)] dark:border-[#34d399] dark:ring-[#34d399]/40 dark:bg-[#14231d] dark:shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(110,231,183,0.18)]"
    : isSelected
      ? "border-[#14533c] ring-2 ring-[#14533c]/25 bg-white shadow-[0_6px_18px_rgba(20,83,60,0.12)] dark:border-[#34d399] dark:ring-[#34d399]/30 dark:bg-[#14201b] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(110,231,183,0.12)]"
      : member.isDeceased
        ? "border-[#cbd5e1] border-dashed bg-[#fafafa] hover:border-[#64748b] dark:border-[#3c524a] dark:bg-[#121917] dark:hover:border-[#557469] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        : "border-[#d8dee6] bg-white hover:border-[#64748b] shadow-[0_2px_10px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-[#2c3f38] dark:bg-[#151e1b] dark:hover:border-[#4b6d60] dark:shadow-[0_4px_14px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.06)]";

  const canToggleBranch = node.generationIndex >= 1 && childCount > 0;

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${node.width}px`,
        height: `${node.height}px`,
      }}
      className={`tree-node-card group absolute rounded-2xl border transition-[border-color,box-shadow,opacity] duration-200 ${borderClasses} ${
        isDimmed ? "opacity-35 hover:opacity-90" : "opacity-100"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelectMember(member.id)}
        aria-label={fullName}
        className="flex h-full w-full items-center gap-2.5 rounded-2xl p-2.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] focus-visible:ring-offset-2 dark:focus-visible:ring-[#34d399] dark:focus-visible:ring-offset-[#0b0f0e]"
      >
        <MemberAvatar
          member={member}
          locale={locale}
          size="md"
          sharedTransitionName={
            isDrawerOpenForThis || relationMode
              ? undefined
              : `member-photo-${member.id}`
          }
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] leading-snug font-semibold tracking-[-0.01em] text-[#090d12] dark:text-[#ffffff]">
              {fullName}
            </span>
            {member.isSelf ? (
              <span className="shrink-0 rounded-full bg-[#14533c] px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1f7a58]">
                {t.youBadge}
              </span>
            ) : null}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5">
            {member.isDeceased ? (
              <span className="shrink-0 rounded-full bg-[#e5e7eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#374151] dark:bg-[#24342e] dark:text-[#e2e8f0]">
                {t.deceasedBadge}
              </span>
            ) : null}
            {kinshipLabel ? (
              <span className="truncate text-[12px] font-semibold text-[#14533c] dark:text-[#6ee7b7]">
                {kinshipLabel}
              </span>
            ) : (
              <p className="truncate text-[12px] text-[#4b5563] dark:text-[#cbd5e1]">
                {member.job || (member.isDeceased ? "" : t.memberFallback)}
              </p>
            )}
          </div>

          {(ageLabel && ageLabel !== t.deceasedBadge) || location ? (
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#4b5563] dark:text-[#cbd5e1]">
              {ageLabel && ageLabel !== t.deceasedBadge ? (
                <span className="tabular-nums font-mono font-medium">{ageLabel}</span>
              ) : null}
              {location ? (
                <span className="flex min-w-0 items-center gap-0.5 truncate">
                  <MapPin size={11} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">
                    {primaryPlace}
                  </span>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </button>

      {/* Relation Picked Badge (1 or 2) */}
      {relationBadge ? (
        <span className="pointer-events-none absolute -top-2.5 -start-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#14533c] font-mono text-xs font-bold text-white shadow-sm ring-2 ring-white dark:bg-[#34d399] dark:text-[#0b0f0e] dark:ring-[#0b0f0e]">
          {relationBadge}
        </span>
      ) : null}

      {/* Quick Focus & Add Relative Buttons (hidden during Relation Mode so tap is crisp) */}
      {!relationMode ? (
        <div className="absolute -top-2.5 -end-2.5 flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusInNavigator(member.id);
            }}
            aria-label={`${t.focusOnPerson}: ${fullName}`}
            title={t.focusOnPerson}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#b3d9ca] bg-[#ecf6f2] text-[#14533c] shadow-sm transition-[background-color,color,transform] duration-150 hover:bg-[#14533c] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
          >
            <CrosshairSimple size={12} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAddRelative(member.id);
            }}
            aria-label={t.addRelativeTo(firstNameLoc)}
            title={t.addRelativeTo(firstNameLoc)}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#d1d5db] bg-white text-[#111827] shadow-sm transition-[background-color,color,border-color,transform] duration-150 hover:border-[#14533c] hover:bg-[#14533c] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#32443d] dark:bg-[#18221e] dark:text-[#f3f4f6] dark:hover:border-[#1f7a58] dark:hover:bg-[#1f7a58]"
          >
            <Plus size={12} weight="bold" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Bottom Chips: Bridge Dimension Portal OR Collapsible Branch Toggle */}
      <div className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1">
        {primaryBridge && bridgeLabel ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnterDimension(primaryBridge.id, "forward");
            }}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-2 py-0.5 text-[10px] font-semibold text-[#14533c] shadow-xs transition-colors hover:bg-[#14533c] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
          >
            <span>{bridgeLabel}</span>
            <ArrowUpRight size={10} weight="bold" aria-hidden="true" />
          </button>
        ) : null}

        {canToggleBranch ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(member.id);
            }}
            aria-expanded={!isCollapsed}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] ${
              isCollapsed
                ? "border-[#14533c] bg-[#14533c] text-white dark:border-[#1f7a58] dark:bg-[#1f7a58]"
                : "border-[#e5e7eb] bg-white text-[#4b5563] hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#94a3b8] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            }`}
          >
            <span>{t.childrenCount(childCount)}</span>
            {isCollapsed ? (
              <CaretDown size={10} weight="bold" aria-hidden="true" />
            ) : (
              <CaretUp size={10} weight="bold" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
});

export function TreeCanvas({
  graph,
  locale,
  isDark,
  activeDimensionId,
  selectedMemberId,
  kinshipLabels,
  relationMode,
  relationPersonAId,
  relationPersonBId,
  highlightedPathIds,
  focusRequestMemberId,
  onFocusHandled,
  onSelectMember,
  onQuickAddRelative,
  onFocusInNavigator,
  onEnterDimension,
}: TreeCanvasProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const reduceMotion = useReducedMotion();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [cameraSnapshot, setCameraSnapshot] = useState({
    x: 0,
    y: 0,
    scale: 1,
    vw: 1200,
    vh: 640,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const cameraRef = useRef({ x: 0, y: 0, scale: 1 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startScale: number;
    midX: number;
    midY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    startDist: 0,
    startScale: 1,
    midX: 0,
    midY: 0,
    originX: 0,
    originY: 0,
  });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const dragMovedRef = useRef(false);
  const wasPinchRef = useRef(false);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
    null
  );

  // Reset collapsed state when switching dimensions
  useEffect(() => {
    setCollapsedIds(new Set());
  }, [activeDimensionId]);

  // If a highlighted relation path includes hidden nodes, auto-expand so the path is visible
  useEffect(() => {
    if (highlightedPathIds.length > 0 && collapsedIds.size > 0) {
      setCollapsedIds(new Set());
    }
  }, [highlightedPathIds, collapsedIds.size]);

  const layout = useMemo(
    () => computeDimensionTreeLayout(graph, activeDimensionId, collapsedIds),
    [graph, activeDimensionId, collapsedIds]
  );

  // Build parent-name helper for quick search disambiguation
  const parentNameMap = useMemo(() => {
    const memberMap = new Map<string, Member>();
    for (const m of graph.members) memberMap.set(m.id, m);
    const map = new Map<string, { raw: string; localized: string }>();
    for (const e of graph.edges) {
      if (e.type === "parent-child" && !map.has(e.to)) {
        const p = memberMap.get(e.from);
        if (p) {
          map.set(e.to, {
            raw: getMemberFullName(p),
            localized: getLocalizedFullName(p, locale),
          });
        }
      }
    }
    return map;
  }, [graph.members, graph.edges, locale]);

  const highlightSet = useMemo(
    () => new Set(highlightedPathIds),
    [highlightedPathIds]
  );

  const highlightEdgePairs = useMemo(() => {
    const pairs = new Set<string>();
    for (let i = 0; i < highlightedPathIds.length - 1; i++) {
      const a = highlightedPathIds[i];
      const b = highlightedPathIds[i + 1];
      pairs.add(`${a}::${b}`);
      pairs.add(`${b}::${a}`);
    }
    return pairs;
  }, [highlightedPathIds]);

  const syncCameraSnapshot = useCallback((x: number, y: number, scale: number) => {
    const viewport = viewportRef.current;
    setCameraSnapshot({
      x,
      y,
      scale,
      vw: viewport?.clientWidth || 1200,
      vh: viewport?.clientHeight || 640,
    });
  }, []);

  // Dynamic minimum zoom so "Whole Map" can ALWAYS fit 100% of any wide tree (even on 360px phones)
  const getMinAllowedScale = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return 0.06;
    const vw = Math.max(viewport.clientWidth, 280);
    const vh = Math.max(viewport.clientHeight, 280);
    const exactFit = Math.min(
      (vw - 32) / Math.max(layout.width, 1),
      (vh - 48) / Math.max(layout.height, 1)
    );
    return Math.max(0.05, Math.min(0.2, exactFit * 0.9));
  }, [layout.width, layout.height]);

  const applyTransform = useCallback(
    (x: number, y: number, scale: number, animate = false) => {
      const minScale = getMinAllowedScale();
      const clampedScale = Math.min(2, Math.max(minScale, scale));
      const rx = Math.round(x);
      const ry = Math.round(y);
      cameraRef.current = { x: rx, y: ry, scale: clampedScale };
      setZoomPercent(Math.round(clampedScale * 100));
      syncCameraSnapshot(rx, ry, clampedScale);

      const stage = stageRef.current;
      if (!stage) return;

      // force3D: false keeps 2D vector rasterization sharp on 4K HiDPI displays & at all zoom levels
      // (avoids Chromium's oversized GPU layer downsampling blur on wide 6,000px+ trees!)
      if (animate && !reduceMotion) {
        gsap.to(stage, {
          x: rx,
          y: ry,
          scale: clampedScale,
          force3D: false,
          duration: 0.36,
          ease: "power3.out",
          overwrite: "auto",
        });
      } else {
        gsap.set(stage, {
          x: rx,
          y: ry,
          scale: clampedScale,
          force3D: false,
        });
      }
    },
    [reduceMotion, syncCameraSnapshot, getMinAllowedScale]
  );

  const fitTreeToViewport = useCallback(
    (animate = true, preferReadable = false) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      if (vw === 0 || vh === 0) return;

      const padX = vw < 640 ? 24 : 48;
      const padY = vw < 640 ? 40 : 64;
      const scaleX = (vw - padX) / Math.max(layout.width, 1);
      const scaleY = (vh - padY) / Math.max(layout.height, 1);
      const exactFit = Math.min(0.98, Math.max(0.05, Math.min(scaleX, scaleY)));

      const minReadable = vw >= 1800 ? 0.92 : vw < 640 ? 0.56 : 0.72;
      const targetScale =
        preferReadable && exactFit < minReadable ? minReadable : exactFit;

      const targetX = Math.round((vw - layout.width * targetScale) / 2);
      const targetY = Math.max(
        16,
        Math.round((vh - layout.height * targetScale) / 2)
      );

      applyTransform(targetX, targetY, targetScale, animate);
    },
    [layout.width, layout.height, applyTransform]
  );

  const focusNode = useCallback(
    (memberId: string) => {
      const viewport = viewportRef.current;
      const target = layout.nodes.find((n) => n.member.id === memberId);
      if (!viewport || !target) return;
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      const scale = vw < 640 ? 0.85 : 1;
      const cx = target.x + target.width / 2;
      const cy = target.y + target.height / 2;
      applyTransform(
        Math.round(vw / 2 - cx * scale),
        Math.round(vh / 2 - cy * scale),
        scale,
        true
      );
    },
    [layout.nodes, applyTransform]
  );

  // Initial / dimension / fullscreen / phone orientation-change camera framing
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      fitTreeToViewport(false, true);
    });
    const el = viewportRef.current;
    let lastW = el?.clientWidth ?? 0;
    let lastH = el?.clientHeight ?? 0;
    const ro =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(() => {
            const nw = el.clientWidth;
            const nh = el.clientHeight;
            if (Math.abs(nw - lastW) > 80 || Math.abs(nh - lastH) > 80) {
              lastW = nw;
              lastH = nh;
              fitTreeToViewport(false, true);
            }
          })
        : null;
    if (ro && el) ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [activeDimensionId, fitTreeToViewport, isFullscreen]);

  // Handle external focus request (e.g., clicking a relative in the Relation Dock chain)
  useEffect(() => {
    if (!focusRequestMemberId) return;
    focusNode(focusRequestMemberId);
    onFocusHandled();
  }, [focusRequestMemberId, focusNode, onFocusHandled]);

  // GSAP animated path draw when highlighting a relationship
  useEffect(() => {
    if (reduceMotion || highlightedPathIds.length < 2 || !svgRef.current) return;
    const ctx = gsap.context(() => {
      const activePaths = svgRef.current?.querySelectorAll<SVGPathElement>(
        "path.connector-highlighted"
      );
      activePaths?.forEach((p) => {
        const len = p.getTotalLength();
        gsap.fromTo(
          p,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: 0.75,
            ease: "power3.out",
            clearProps: "strokeDasharray,strokeDashoffset",
          }
        );
      });
    }, svgRef);
    return () => ctx.revert();
  }, [highlightedPathIds, reduceMotion]);

  // Drag-to-pan and 2-finger pinch-to-zoom handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, input, a")) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = viewportRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      dragRef.current.active = false;
      wasPinchRef.current = true;
      lastTapRef.current = null;
      pinchRef.current = {
        active: true,
        startDist: Math.max(dist, 1),
        startScale: cameraRef.current.scale,
        midX,
        midY,
        originX: cameraRef.current.x,
        originY: cameraRef.current.y,
      };
      return;
    }

    wasPinchRef.current = false;
    dragMovedRef.current = false;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: cameraRef.current.x,
      originY: cameraRef.current.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });
    }

    if (pinchRef.current.active && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rawScale =
        pinchRef.current.startScale * (dist / pinchRef.current.startDist);
      const nextScale = Math.min(2, Math.max(getMinAllowedScale(), rawScale));
      const ratio = nextScale / pinchRef.current.startScale;
      const nx =
        pinchRef.current.midX -
        (pinchRef.current.midX - pinchRef.current.originX) * ratio;
      const ny =
        pinchRef.current.midY -
        (pinchRef.current.midY - pinchRef.current.originY) * ratio;
      applyTransform(Math.round(nx), Math.round(ny), nextScale, false);
      return;
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 10) {
      dragMovedRef.current = true;
    }
    const nx = Math.round(dragRef.current.originX + dx);
    const ny = Math.round(dragRef.current.originY + dy);
    cameraRef.current.x = nx;
    cameraRef.current.y = ny;
    if (stageRef.current) {
      gsap.set(stageRef.current, { x: nx, y: ny, force3D: false });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTapCandidate =
      e.type === "pointerup" &&
      e.button === 0 &&
      !wasPinchRef.current &&
      !dragMovedRef.current &&
      dragRef.current.active;

    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
    if (dragRef.current.active) {
      dragRef.current.active = false;
      setIsDragging(false);
      syncCameraSnapshot(
        cameraRef.current.x,
        cameraRef.current.y,
        cameraRef.current.scale
      );
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    // Double-tap / double-click zoom toggle: zooms in to 90% and zooms out to 40%
    if (wasTapCandidate && activePointersRef.current.size === 0) {
      const now = Date.now();
      const prev = lastTapRef.current;
      if (
        prev &&
        now - prev.time < 340 &&
        Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40
      ) {
        lastTapRef.current = null;
        const viewport = viewportRef.current;
        if (viewport) {
          const rect = viewport.getBoundingClientRect();
          const tapX = e.clientX - rect.left;
          const tapY = e.clientY - rect.top;
          const { x, y, scale } = cameraRef.current;
          const nextScale = scale < 0.88 ? 0.9 : 0.4;
          const ratio = nextScale / scale;
          const nextX = tapX - (tapX - x) * ratio;
          const nextY = tapY - (tapY - y) * ratio;
          applyTransform(Math.round(nextX), Math.round(nextY), nextScale, true);
        }
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      }
    }
  };

  // Smooth wheel zoom toward cursor
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const { x, y, scale } = cameraRef.current;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextScale = Math.min(
      2,
      Math.max(getMinAllowedScale(), scale * factor)
    );
    const ratio = nextScale / scale;
    const nextX = mouseX - (mouseX - x) * ratio;
    const nextY = mouseY - (mouseY - y) * ratio;
    applyTransform(Math.round(nextX), Math.round(nextY), nextScale, false);
  };

  const handleZoomBy = (delta: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const { x, y, scale } = cameraRef.current;
    const nextScale = Math.min(
      2,
      Math.max(getMinAllowedScale(), scale + delta)
    );
    const ratio = nextScale / scale;
    const nextX = vw / 2 - (vw / 2 - x) * ratio;
    const nextY = vh / 2 - (vh / 2 - y) * ratio;
    applyTransform(Math.round(nextX), Math.round(nextY), nextScale, true);
  };

  const handleToggleCollapse = useCallback((memberId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  }, []);

  const collapsibleGen2Ids = useMemo(
    () =>
      layout.nodes
        .filter((n) => n.generationIndex === 1 && n.childCount > 0)
        .map((n) => n.member.id),
    [layout.nodes]
  );

  const anyCollapsed = collapsedIds.size > 0;

  const handleToggleAllBranches = () => {
    if (anyCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(collapsibleGen2Ids));
    }
  };

  const searchMatches: Member[] = useMemo(() => {
    const q = searchTerm.trim();
    if (!q) return [];
    return graph.members
      .filter((m) => {
        const pInfo = parentNameMap.get(m.id);
        return memberMatchesSearch(m, q, locale, pInfo?.raw, pInfo?.localized);
      })
      .slice(0, 7);
  }, [graph.members, parentNameMap, searchTerm, locale]);

  const hasPathHighlight = highlightedPathIds.length > 0;
  // High-contrast accessible strokes in both dark and light modes so relations stay crisp
  const lineStrokeBase = isDark ? "#52786a" : "#94a3b8";
  const spouseStrokeBase = isDark ? "#6ee7b7" : "#14533c";
  const highlightStroke = isDark ? "#34d399" : "#14533c";
  const spouseCircleBg = isDark ? "#132a22" : "#ecf6f2";

  // Interactive Minimap dimensions
  const minimapW = 196;
  const minimapH = 92;
  const minimapScale = Math.min(
    (minimapW - 12) / Math.max(layout.width, 1),
    (minimapH - 12) / Math.max(layout.height, 1)
  );
  const minimapOffsetX = (minimapW - layout.width * minimapScale) / 2;
  const minimapOffsetY = (minimapH - layout.height * minimapScale) / 2;

  const handleMinimapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const worldX = (clickX - minimapOffsetX) / minimapScale;
    const worldY = (clickY - minimapOffsetY) / minimapScale;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const scale = cameraRef.current.scale;
    applyTransform(
      Math.round(vw / 2 - worldX * scale),
      Math.round(vh / 2 - worldY * scale),
      scale,
      true
    );
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#0b0f0e]"
          : "relative flex flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white dark:border-[#23302b] dark:bg-[#141b18]"
      }
    >
      {/* Canvas Top Control Strip (single compact line on landscape phones!) */}
      <div className="kin-canvas-bar flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-white px-3 py-2 dark:border-[#23302b] dark:bg-[#141b18]">
        {/* Search Jump Input */}
        <div className="relative min-w-[150px] flex-1 sm:max-w-xs">
          <label htmlFor="canvas-member-search" className="sr-only">
            {t.searchJumpAria}
          </label>
          <MagnifyingGlass
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-[#6b7280] dark:text-[#94a3b8]"
          />
          <input
            id="canvas-member-search"
            name="memberSearch"
            type="search"
            autoComplete="off"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.searchJumpPlaceholder}
            className="w-full rounded-xl border border-[#d1d5db] bg-[#f9fafb] py-1.5 pe-8 ps-9 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]/25 dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8] dark:focus:border-[#34d399] dark:focus:bg-[#141b18]"
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label={t.clearSearchAria}
              className="absolute top-1/2 end-2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] hover:bg-[#e5e7eb] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#23302b] dark:hover:text-white"
            >
              <X size={13} aria-hidden="true" />
            </button>
          ) : null}

          {searchMatches.length > 0 ? (
            <div
              role="listbox"
              aria-label={t.searchJumpAria}
              className="absolute top-full start-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-lg dark:border-[#2c3c36] dark:bg-[#141b18]"
            >
              {searchMatches.map((m) => {
                const inCurrentDim = m.dimensionIds.includes(activeDimensionId);
                const targetDimId = m.dimensionIds[0];
                const targetDim = graph.dimensions.find(
                  (d) => d.id === targetDimId
                );
                const pName = parentNameMap.get(m.id)?.localized;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={selectedMemberId === m.id}
                    onClick={() => {
                      setSearchTerm("");
                      setCollapsedIds(new Set());
                      if (!inCurrentDim && targetDimId) {
                        onEnterDimension(targetDimId, "forward");
                        setTimeout(() => onSelectMember(m.id), 180);
                      } else {
                        setTimeout(() => focusNode(m.id), 50);
                        onSelectMember(m.id);
                      }
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-[#f5f6f7] dark:hover:bg-[#1b2622]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#111827] dark:text-[#f3f4f6]">
                        {getLocalizedFullName(m, locale)}
                      </div>
                      <div className="truncate text-xs text-[#6b7280] dark:text-[#94a3b8]">
                        {pName
                          ? t.childOfHint(pName)
                          : m.job || getLocalizedLocation(m, locale)}
                      </div>
                    </div>
                    {!inCurrentDim && targetDim ? (
                      <span className="shrink-0 rounded-full bg-[#ecf6f2] px-2 py-0.5 text-[10px] font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                        {getLocalizedDimension(targetDim, locale).name}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Zoom, Fold & Navigation Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          {collapsibleGen2Ids.length > 0 || anyCollapsed ? (
            <button
              type="button"
              onClick={handleToggleAllBranches}
              className="inline-flex items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            >
              <Rows size={14} aria-hidden="true" />
              <span>{anyCollapsed ? t.expandAll : t.collapseBranches}</span>
            </button>
          ) : null}

          <div
            dir="ltr"
            className="inline-flex items-center rounded-full border border-[#e5e7eb] bg-[#f9fafb] p-0.5 dark:border-[#2c3c36] dark:bg-[#101513]"
          >
            <button
              type="button"
              onClick={() => handleZoomBy(-0.15)}
              aria-label={t.zoomOutAria}
              className="rounded-full p-1 text-[#374151] hover:bg-white hover:text-[#111827] dark:text-[#cbd5e1] dark:hover:bg-[#1b2622] dark:hover:text-white"
            >
              <MagnifyingGlassMinus size={14} aria-hidden="true" />
            </button>
            <span className="tabular-nums min-w-[40px] text-center font-mono text-[11px] font-medium text-[#374151] dark:text-[#cbd5e1]">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomBy(0.15)}
              aria-label={t.zoomInAria}
              className="rounded-full p-1 text-[#374151] hover:bg-white hover:text-[#111827] dark:text-[#cbd5e1] dark:hover:bg-[#1b2622] dark:hover:text-white"
            >
              <MagnifyingGlassPlus size={14} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (collapsedIds.size > 0) {
                setCollapsedIds(new Set());
                setTimeout(() => fitTreeToViewport(true, false), 60);
              } else {
                fitTreeToViewport(true, false);
              }
            }}
            aria-label={t.fitViewAria}
            className="inline-flex items-center gap-1 rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-2.5 py-1.5 text-xs font-semibold text-[#14533c] transition-colors hover:bg-[#14533c] hover:text-white dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
          >
            <Crosshair size={14} aria-hidden="true" />
            <span>{t.fitView}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-label={isFullscreen ? t.exitFullscreen : t.expandCanvas}
            className="inline-flex items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:border-[#111827] hover:text-[#111827] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#cbd5e1] dark:hover:border-[#6ee7b7] dark:hover:text-white"
          >
            {isFullscreen ? (
              <>
                <ArrowsInSimple size={14} aria-hidden="true" />
                <span>{t.exitFullscreen}</span>
              </>
            ) : (
              <>
                <ArrowsOutSimple size={14} aria-hidden="true" />
                <span>{t.expandCanvas}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Pannable Stage */}
      <div
        ref={viewportRef}
        dir="ltr"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`atlas-dot-grid relative w-full touch-none overflow-hidden select-none ${
          isFullscreen
            ? "flex-1"
            : relationMode
              ? "kin-canvas-stage kin-canvas-stage-relation"
              : "kin-canvas-stage"
        } ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        {layout.nodes.length === 0 ? (
          <div
            dir={isRtlLocale(locale) ? "rtl" : "ltr"}
            className="flex h-full flex-col items-center justify-center p-8 text-center"
          >
            <p className="text-base font-medium text-[#111827] dark:text-[#f3f4f6]">
              {t.emptyDimensionTitle}
            </p>
            <p className="mt-1 text-sm text-[#6b7280] dark:text-[#94a3b8]">
              {t.emptyDimensionBody}
            </p>
          </div>
        ) : (
          <div
            ref={stageRef}
            style={{
              width: `${layout.width}px`,
              height: `${layout.height}px`,
              transformOrigin: "0 0",
            }}
            className="kin-tree-stage relative"
          >
            {/* Generation Rail Markers */}
            {layout.generations.map((band) => (
              <div
                key={band.generationIndex}
                style={{ top: `${band.y + 34}px` }}
                className="pointer-events-none absolute left-3 flex items-center gap-2"
              >
                <span className="tabular-nums rounded-full border border-[#e5e7eb] bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#6b7280] uppercase dark:border-[#24322d] dark:bg-[#141b18]/90 dark:text-[#94a3b8]">
                  {t.genShort(band.generationIndex + 1)}
                </span>
              </div>
            ))}

            {/* SVG Connector Layer */}
            <svg
              ref={svgRef}
              width={layout.width}
              height={layout.height}
              shapeRendering="geometricPrecision"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-visible"
            >
              {/* Subtle Couple Halo Frames behind adjacent married partners so couples pop out instantly */}
              {layout.spouseConnectors
                .filter((sp) => !sp.isCrossUnit)
                .map((sp) => {
                  const leftX = sp.x1 - NODE_WIDTH;
                  const topY = sp.y1 - NODE_HEIGHT / 2;
                  const totalW = sp.x2 + NODE_WIDTH - leftX;
                  return (
                    <rect
                      key={`halo-${sp.id}`}
                      x={leftX - 8}
                      y={topY - 8}
                      width={totalW + 16}
                      height={NODE_HEIGHT + 16}
                      rx={22}
                      fill={
                        isDark
                          ? "rgba(52, 211, 153, 0.055)"
                          : "rgba(20, 83, 60, 0.045)"
                      }
                      stroke={
                        isDark
                          ? "rgba(110, 231, 183, 0.34)"
                          : "rgba(20, 83, 60, 0.24)"
                      }
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                    />
                  );
                })}

              {layout.parentChildConnectors.map((conn) => {
                const isPathHit = conn.parentIds.some((pid) =>
                  highlightEdgePairs.has(`${pid}::${conn.childId}`)
                );
                return (
                  <path
                    key={conn.id}
                    d={conn.pathD}
                    fill="none"
                    stroke={isPathHit ? highlightStroke : lineStrokeBase}
                    strokeWidth={isPathHit ? 3.5 : 2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`connector-path ${
                      isPathHit ? "connector-highlighted" : ""
                    }`}
                  />
                );
              })}

              {layout.spouseConnectors.map((sp) => {
                const isPathHit = highlightEdgePairs.has(
                  `${sp.fromId}::${sp.toId}`
                );
                return (
                  <g key={sp.id}>
                    {sp.pathD ? (
                      <path
                        d={sp.pathD}
                        fill="none"
                        stroke={isPathHit ? highlightStroke : spouseStrokeBase}
                        strokeWidth={isPathHit ? 3.5 : 2.25}
                        strokeDasharray={isPathHit ? undefined : "6 4"}
                        strokeLinecap="round"
                        className={isPathHit ? "connector-highlighted" : ""}
                      />
                    ) : (
                      <line
                        x1={sp.x1}
                        y1={sp.y1}
                        x2={sp.x2}
                        y2={sp.y2}
                        stroke={isPathHit ? highlightStroke : spouseStrokeBase}
                        strokeWidth={isPathHit ? 3.5 : 2.5}
                        strokeDasharray={isPathHit ? undefined : "5 3"}
                      />
                    )}
                    <circle
                      cx={sp.midX}
                      cy={sp.midY}
                      r={sp.isCrossUnit ? 6 : 4.5}
                      fill={isPathHit ? highlightStroke : spouseCircleBg}
                      stroke={isPathHit ? highlightStroke : spouseStrokeBase}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Member Cards */}
            {layout.nodes.map((node) => {
              const isHighlighted =
                hasPathHighlight && highlightSet.has(node.member.id);
              const isDimmed =
                hasPathHighlight && !highlightSet.has(node.member.id);
              const relationBadge: "1" | "2" | null = relationMode
                ? node.member.id === relationPersonAId
                  ? "1"
                  : node.member.id === relationPersonBId
                    ? "2"
                    : null
                : null;
              return (
                <MemberNodeCard
                  key={node.member.id}
                  node={node}
                  locale={locale}
                  t={t}
                  kinshipLabel={kinshipLabels.get(node.member.id)}
                  isSelected={selectedMemberId === node.member.id}
                  isDrawerOpenForThis={selectedMemberId === node.member.id}
                  relationMode={relationMode}
                  relationBadge={relationBadge}
                  isHighlighted={isHighlighted}
                  isDimmed={isDimmed}
                  onSelectMember={onSelectMember}
                  onQuickAddRelative={onQuickAddRelative}
                  onFocusInNavigator={onFocusInNavigator}
                  onEnterDimension={onEnterDimension}
                  onToggleCollapse={handleToggleCollapse}
                />
              );
            })}
          </div>
        )}

        {/* Interactive Corner Minimap (Desktop tall screens; hidden on short phone landscape) */}
        {layout.nodes.length > 4 ? (
          <div className="kin-minimap absolute bottom-3 left-3 z-20 hidden overflow-hidden rounded-xl border border-[#d1d5db] bg-white/92 p-1.5 shadow-md backdrop-blur-xs md:block dark:border-[#2c3c36] dark:bg-[#111815]/92">
            <svg
              width={minimapW}
              height={minimapH}
              role="img"
              aria-label={t.minimapAria}
              onClick={handleMinimapClick}
              className="block cursor-pointer"
            >
              {layout.nodes.map((n) => (
                <rect
                  key={n.member.id}
                  x={minimapOffsetX + n.x * minimapScale}
                  y={minimapOffsetY + n.y * minimapScale}
                  width={Math.max(4, n.width * minimapScale)}
                  height={Math.max(3, n.height * minimapScale)}
                  rx={1.5}
                  fill={
                    hasPathHighlight && highlightSet.has(n.member.id)
                      ? highlightStroke
                      : n.member.isSelf
                        ? "#14533c"
                        : isDark
                          ? "#4b6d60"
                          : "#94a3b8"
                  }
                />
              ))}
              {/* Active Viewport Indicator */}
              <rect
                x={
                  minimapOffsetX +
                  (-cameraSnapshot.x / cameraSnapshot.scale) * minimapScale
                }
                y={
                  minimapOffsetY +
                  (-cameraSnapshot.y / cameraSnapshot.scale) * minimapScale
                }
                width={Math.max(
                  14,
                  (cameraSnapshot.vw / cameraSnapshot.scale) * minimapScale
                )}
                height={Math.max(
                  10,
                  (cameraSnapshot.vh / cameraSnapshot.scale) * minimapScale
                )}
                rx={2}
                fill={isDark ? "rgba(52, 211, 153, 0.14)" : "rgba(20, 83, 60, 0.12)"}
                stroke={highlightStroke}
                strokeWidth={1.5}
              />
            </svg>
          </div>
        ) : null}

        {/* Quiet Canvas Usage Hint */}
        <div
          dir={isRtlLocale(locale) ? "rtl" : "ltr"}
          className="kin-canvas-hint pointer-events-none absolute right-3 bottom-3 hidden rounded-full border border-[#e5e7eb] bg-white/90 px-3 py-1 text-[11px] font-medium text-[#6b7280] sm:block dark:border-[#24322d] dark:bg-[#141b18]/90 dark:text-[#94a3b8]"
        >
          {relationMode ? t.canvasRelationHint : t.canvasHint}
        </div>
      </div>
    </div>
  );
}

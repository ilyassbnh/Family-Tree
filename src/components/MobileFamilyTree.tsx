"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CaretDown,
  CaretUp,
  MagnifyingGlass,
  MapPin,
  Plus,
  Rows,
  X,
} from "@phosphor-icons/react";
import {
  getMemberAgeLabel,
  getMemberFullName,
  getMemberLocation,
} from "@/lib/graph-utils";
import {
  getDictionary,
  getLocalizedDimension,
  type Locale,
} from "@/lib/i18n";
import type { FamilyDimension, FamilyGraphState, Member } from "@/lib/types";
import { MemberAvatar } from "./MemberAvatar";

interface MobileFamilyTreeProps {
  graph: FamilyGraphState;
  locale: Locale;
  activeDimensionId: string;
  selectedMemberId: string | null;
  relationMode: boolean;
  relationPersonAId: string | null;
  relationPersonBId: string | null;
  highlightedPathIds: string[];
  onSelectMember: (memberId: string) => void;
  onQuickAddRelative: (anchorMemberId: string) => void;
  onEnterDimension: (dimensionId: string, direction: "forward" | "back") => void;
}

interface BranchNode {
  id: string;
  members: Member[];
  children: BranchNode[];
  depth: number;
}

function buildHierarchyForest(
  graph: FamilyGraphState,
  dimensionId: string
): BranchNode[] {
  const dimension =
    graph.dimensions.find((d) => d.id === dimensionId) ?? graph.dimensions[0];
  if (!dimension) return [];

  const dimMembers = graph.members.filter((m) =>
    m.dimensionIds.includes(dimension.id)
  );
  const dimSet = new Set(dimMembers.map((m) => m.id));
  const memberMap = new Map<string, Member>();
  const orderMap = new Map<string, number>();
  dimMembers.forEach((m, i) => {
    memberMap.set(m.id, m);
    orderMap.set(m.id, i);
  });

  const spousesMap = new Map<string, string[]>();
  const childrenMap = new Map<string, string[]>();
  const parentsMap = new Map<string, string[]>();

  const pushUnique = (map: Map<string, string[]>, k: string, v: string) => {
    const arr = map.get(k);
    if (!arr) map.set(k, [v]);
    else if (!arr.includes(v)) arr.push(v);
  };

  for (const e of graph.edges) {
    if (!dimSet.has(e.from) || !dimSet.has(e.to)) continue;
    if (e.type === "spouse") {
      pushUnique(spousesMap, e.from, e.to);
      pushUnique(spousesMap, e.to, e.from);
    } else {
      pushUnique(childrenMap, e.from, e.to);
      pushUnique(parentsMap, e.to, e.from);
    }
  }

  const placed = new Set<string>();

  function build(primaryId: string, depth: number): BranchNode | null {
    if (placed.has(primaryId)) return null;
    const primary = memberMap.get(primaryId);
    if (!primary) return null;
    placed.add(primaryId);

    const unitMembers: Member[] = [primary];
    for (const spId of spousesMap.get(primaryId) ?? []) {
      if (!placed.has(spId)) {
        const sp = memberMap.get(spId);
        if (sp && (depth === 0 || (parentsMap.get(spId) ?? []).length === 0)) {
          placed.add(spId);
          unitMembers.push(sp);
        }
      }
    }

    const childSet = new Set<string>();
    for (const m of unitMembers) {
      for (const cId of childrenMap.get(m.id) ?? []) {
        if (!placed.has(cId)) childSet.add(cId);
      }
    }

    const sortedChildIds = Array.from(childSet).sort((a, b) => {
      const ma = memberMap.get(a);
      const mb = memberMap.get(b);
      if (ma?.birthYear && mb?.birthYear && ma.birthYear !== mb.birthYear) {
        return ma.birthYear - mb.birthYear;
      }
      return (orderMap.get(a) ?? 0) - (orderMap.get(b) ?? 0);
    });

    const children: BranchNode[] = [];
    for (const cId of sortedChildIds) {
      const childNode = build(cId, depth + 1);
      if (childNode) children.push(childNode);
    }

    return {
      id: unitMembers.map((m) => m.id).join("+"),
      members: unitMembers,
      children,
      depth,
    };
  }

  const roots: BranchNode[] = [];
  for (const rId of dimension.rootMemberIds) {
    const u = build(rId, 0);
    if (u) roots.push(u);
  }
  for (const m of dimMembers) {
    if (!placed.has(m.id) && (parentsMap.get(m.id) ?? []).length === 0) {
      const u = build(m.id, 0);
      if (u) roots.push(u);
    }
  }
  for (const m of dimMembers) {
    if (!placed.has(m.id)) {
      const u = build(m.id, 0);
      if (u) roots.push(u);
    }
  }
  return roots;
}

export function MobileFamilyTree({
  graph,
  locale,
  activeDimensionId,
  selectedMemberId,
  relationMode,
  relationPersonAId,
  relationPersonBId,
  highlightedPathIds,
  onSelectMember,
  onQuickAddRelative,
  onEnterDimension,
}: MobileFamilyTreeProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const [searchTerm, setSearchTerm] = useState("");
  // Keep root (Gen 1) expanded by default; Gen 2 branches start collapsed on phones so 34 members fit cleanly & tap to expand!
  const [expandedUnits, setExpandedUnits] = useState<Set<string>>(() => new Set());

  const forest = useMemo(
    () => buildHierarchyForest(graph, activeDimensionId),
    [graph, activeDimensionId]
  );

  // Auto-expand root units whenever activeDimension changes
  useEffect(() => {
    const rootIds = new Set<string>(forest.map((r) => r.id));
    setExpandedUnits(rootIds);
  }, [activeDimensionId, forest]);

  // Auto-expand any unit along a highlighted relation path so both selected relatives are visible
  useEffect(() => {
    if (highlightedPathIds.length === 0) return;
    const hitSet = new Set(highlightedPathIds);
    const toExpand = new Set<string>();
    const walk = (node: BranchNode): boolean => {
      const selfHit = node.members.some((m) => hitSet.has(m.id));
      let childHit = false;
      for (const c of node.children) {
        if (walk(c)) childHit = true;
      }
      if (childHit || (selfHit && node.depth === 0)) {
        toExpand.add(node.id);
      }
      return selfHit || childHit;
    };
    forest.forEach(walk);
    if (toExpand.size > 0) {
      setExpandedUnits((prev) => new Set([...prev, ...toExpand]));
    }
  }, [highlightedPathIds, forest]);

  const highlightSet = useMemo(
    () => new Set(highlightedPathIds),
    [highlightedPathIds]
  );
  const hasHighlight = highlightedPathIds.length > 0;

  const otherDimsByMember = useMemo(() => {
    const map = new Map<string, FamilyDimension[]>();
    for (const m of graph.members) {
      map.set(
        m.id,
        graph.dimensions.filter(
          (d) => d.id !== activeDimensionId && m.dimensionIds.includes(d.id)
        )
      );
    }
    return map;
  }, [graph.members, graph.dimensions, activeDimensionId]);

  const allExpandableIds = useMemo(() => {
    const ids: string[] = [];
    const walk = (n: BranchNode) => {
      if (n.children.length > 0) ids.push(n.id);
      n.children.forEach(walk);
    };
    forest.forEach(walk);
    return ids;
  }, [forest]);

  const allExpanded =
    allExpandableIds.length > 0 &&
    allExpandableIds.every((id) => expandedUnits.has(id));

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedUnits(new Set(forest.map((r) => r.id)));
    } else {
      setExpandedUnits(new Set(allExpandableIds));
    }
  };

  const toggleUnit = (unitId: string) => {
    setExpandedUnits((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const matchesMember = (m: Member) => {
    if (!normalizedQuery) return true;
    return (
      getMemberFullName(m).toLowerCase().includes(normalizedQuery) ||
      (m.job ?? "").toLowerCase().includes(normalizedQuery) ||
      (m.city ?? "").toLowerCase().includes(normalizedQuery) ||
      (m.country ?? "").toLowerCase().includes(normalizedQuery)
    );
  };

  const subtreeMatches = (node: BranchNode): boolean => {
    if (!normalizedQuery) return true;
    if (node.members.some(matchesMember)) return true;
    return node.children.some(subtreeMatches);
  };

  const renderMemberTile = (member: Member, compact = false) => {
    const fullName = getMemberFullName(member);
    const age = getMemberAgeLabel(member, {
      ageUnlisted: t.ageUnlisted,
      yearsShort: t.yearsShort,
      bornPrefix: t.bornPrefix,
      deceasedShort: t.deceasedBadge,
    });
    const loc = getMemberLocation(member);
    const isHit = hasHighlight && highlightSet.has(member.id);
    const isDimmed = hasHighlight && !highlightSet.has(member.id);
    const badge = relationMode
      ? member.id === relationPersonAId
        ? "1"
        : member.id === relationPersonBId
          ? "2"
          : null
      : null;
    const bridges = otherDimsByMember.get(member.id) ?? [];

    return (
      <div
        key={member.id}
        className={`relative flex-1 min-w-0 rounded-2xl border transition-[border-color,background-color,opacity] ${
          isHit
            ? "border-[#14533c] bg-[#ecf6f2]/45 ring-2 ring-[#14533c]/25 dark:border-[#34d399] dark:bg-[#132a22]/60 dark:ring-[#34d399]/30"
            : selectedMemberId === member.id
              ? "border-[#14533c] bg-white ring-2 ring-[#14533c]/20 dark:border-[#34d399] dark:bg-[#141d19]"
              : member.isDeceased
                ? "border-dashed border-[#d1d5db] bg-[#fafafa] dark:border-[#33413c] dark:bg-[#111715]"
                : "border-[#e5e7eb] bg-white dark:border-[#23302b] dark:bg-[#141b18]"
        } ${isDimmed ? "opacity-45" : "opacity-100"}`}
      >
        <div className="flex items-center gap-2.5 p-3">
          <button
            type="button"
            onClick={() => onSelectMember(member.id)}
            className="flex min-w-0 flex-1 items-center gap-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] rounded-xl"
          >
            <div className="relative shrink-0">
              <MemberAvatar member={member} size={compact ? "sm" : "md"} />
              {badge ? (
                <span className="absolute -top-1.5 -start-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#14533c] font-mono text-[11px] font-bold text-white ring-2 ring-white dark:bg-[#34d399] dark:text-[#0b0f0e] dark:ring-[#0b0f0e]">
                  {badge}
                </span>
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  {fullName}
                </span>
                {member.isSelf ? (
                  <span className="rounded-full bg-[#14533c] px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1f7a58]">
                    {t.youBadge}
                  </span>
                ) : null}
                {member.isDeceased ? (
                  <span className="rounded-full bg-[#e5e7eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                    {t.deceasedBadge}
                  </span>
                ) : null}
              </div>

              {(member.job || (age && age !== t.deceasedBadge) || loc) ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                  {member.job ? <span className="truncate">{member.job}</span> : null}
                  {age && age !== t.deceasedBadge ? (
                    <span className="tabular-nums font-mono">{age}</span>
                  ) : null}
                  {loc ? (
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <MapPin size={11} aria-hidden="true" />
                      <span>{member.city || member.country}</span>
                    </span>
                  ) : null}
                </div>
              ) : (
                <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                  {t.memberFallback}
                </p>
              )}
            </div>
          </button>

          {!relationMode ? (
            <button
              type="button"
              onClick={() => onQuickAddRelative(member.id)}
              aria-label={t.addRelativeTo(member.firstName)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e5e7eb] bg-[#f9fafb] text-[#374151] active:scale-95 hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            >
              <Plus size={15} weight="bold" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Dimension Bridge Button if this member links to another family dimension */}
        {bridges.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 border-t border-[#f3f4f6] px-3 py-2 dark:border-[#23302b]">
            {bridges.map((dim) => (
              <button
                key={dim.id}
                type="button"
                onClick={() => onEnterDimension(dim.id, "forward")}
                className="inline-flex items-center gap-1 rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-2.5 py-1 text-xs font-semibold text-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7]"
              >
                <span>{getLocalizedDimension(dim, locale).name}</span>
                <ArrowUpRight size={12} weight="bold" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  const renderBranch = (node: BranchNode) => {
    if (!subtreeMatches(node)) return null;
    const isExpanded = Boolean(normalizedQuery) || expandedUnits.has(node.id);
    const hasChildren = node.children.length > 0;
    const isCouple = node.members.length >= 2;

    return (
      <div key={node.id} className="space-y-2.5">
        <div className="space-y-2">
          {/* Generation Pill for Root */}
          {node.depth === 0 ? (
            <div className="flex items-center justify-between">
              <span className="tabular-nums rounded-full border border-[#e5e7eb] bg-[#f5f6f7] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4b5563] dark:border-[#24322d] dark:bg-[#141b18] dark:text-[#94a3b8]">
                {t.genShort(1)}
              </span>
            </div>
          ) : null}

          {/* Member Card(s) in this Family Unit */}
          <div
            className={
              isCouple
                ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
                : "flex flex-col"
            }
          >
            {node.members.map((m) => renderMemberTile(m, node.depth >= 2))}
          </div>

          {/* Expand / Collapse Children Pill */}
          {hasChildren && node.depth >= 1 ? (
            <div className="flex items-center ps-3">
              <button
                type="button"
                onClick={() => toggleUnit(node.id)}
                aria-expanded={isExpanded}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  isExpanded
                    ? "border-[#b3d9ca] bg-[#ecf6f2] text-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7]"
                    : "border-[#e5e7eb] bg-white text-[#374151] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#cbd5e1]"
                }`}
              >
                <span>{t.childrenCount(node.children.length)}</span>
                {isExpanded ? (
                  <CaretUp size={12} weight="bold" aria-hidden="true" />
                ) : (
                  <CaretDown size={12} weight="bold" aria-hidden="true" />
                )}
              </button>
            </div>
          ) : null}
        </div>

        {/* Children Subtree with Architectural Vertical Lineage Connector */}
        {hasChildren && isExpanded ? (
          <div className="ms-3.5 space-y-2.5 border-s-2 border-[#d1d5db] ps-3.5 dark:border-[#2a3b34]">
            {node.depth === 0 ? (
              <div className="pt-0.5">
                <span className="tabular-nums rounded-full border border-[#e5e7eb] bg-[#f5f6f7] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4b5563] dark:border-[#24322d] dark:bg-[#141b18] dark:text-[#94a3b8]">
                  {t.genShort(2)}
                </span>
              </div>
            ) : null}
            {node.children.map((child) => renderBranch(child))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Mobile Search + Expand/Fold Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <label htmlFor="mobile-tree-search" className="sr-only">
            {t.searchJumpAria}
          </label>
          <MagnifyingGlass
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-[#6b7280] dark:text-[#94a3b8]"
          />
          <input
            id="mobile-tree-search"
            name="mobileSearch"
            type="search"
            autoComplete="off"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.searchJumpPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#d1d5db] bg-white py-2 pe-9 ps-9 text-base text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]/25 sm:text-sm dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8] dark:focus:border-[#34d399]"
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              aria-label={t.clearSearchAria}
              className="absolute top-1/2 end-2 -translate-y-1/2 rounded-full p-1.5 text-[#6b7280] dark:text-[#94a3b8]"
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#d1d5db] bg-white px-3 text-xs font-semibold text-[#111827] active:scale-[0.98] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6]"
        >
          <Rows size={15} aria-hidden="true" />
          <span>{allExpanded ? t.collapseBranches : t.expandAll}</span>
        </button>
      </div>

      {/* Vertical Lineage List */}
      {forest.length === 0 ? (
        <div className="rounded-2xl border border-[#e5e7eb] bg-[#f5f6f7] p-8 text-center dark:border-[#23302b] dark:bg-[#101513]">
          <p className="text-sm font-medium text-[#111827] dark:text-[#f3f4f6]">
            {t.emptyDimensionTitle}
          </p>
        </div>
      ) : (
        <div className="space-y-4">{forest.map((root) => renderBranch(root))}</div>
      )}
    </div>
  );
}

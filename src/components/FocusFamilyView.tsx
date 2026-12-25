"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Briefcase,
  CaretLeft,
  CaretRight,
  Heart,
  HouseSimple,
  IdentificationCard,
  MagnifyingGlass,
  MapPin,
  Phone,
  Plus,
  UserCircle,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { gsap } from "gsap";
import { useReducedMotion } from "motion/react";
import {
  getDirectRelatives,
  getMemberAgeLabel,
  getMemberFullName,
  getMemberLocation,
} from "@/lib/graph-utils";
import {
  getDictionary,
  getLocalizedDimension,
  isRtlLocale,
  type Locale,
} from "@/lib/i18n";
import type {
  FamilyDimension,
  FamilyGraphState,
  Member,
  RelativeAttachmentRole,
} from "@/lib/types";
import { MemberAvatar } from "./MemberAvatar";

interface FocusFamilyViewProps {
  graph: FamilyGraphState;
  locale: Locale;
  activeDimensionId: string;
  focusedMemberId: string;
  selectedMemberId: string | null;
  kinshipLabels: Map<string, string>;
  relationMode: boolean;
  relationPersonAId: string | null;
  relationPersonBId: string | null;
  highlightedPathIds: string[];
  onFocusMember: (memberId: string) => void;
  onInspectMember: (memberId: string) => void;
  onRelationPickMember: (memberId: string) => void;
  onAddRelative: (anchorMemberId: string, role: RelativeAttachmentRole) => void;
  onEnterDimension: (dimensionId: string, direction: "forward" | "back") => void;
}

type NavDirection = "up" | "down" | "side" | "none";

export function FocusFamilyView({
  graph,
  locale,
  activeDimensionId,
  focusedMemberId,
  selectedMemberId,
  kinshipLabels,
  relationMode,
  relationPersonAId,
  relationPersonBId,
  highlightedPathIds,
  onFocusMember,
  onInspectMember,
  onRelationPickMember,
  onAddRelative,
  onEnterDimension,
}: FocusFamilyViewProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const rtl = isRtlLocale(locale);
  const reduceMotion = useReducedMotion();

  const topRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const navDirectionRef = useRef<NavDirection>("none");

  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of graph.members) map.set(m.id, m);
    return map;
  }, [graph.members]);

  const activeDimension = useMemo(
    () =>
      graph.dimensions.find((d) => d.id === activeDimensionId) ??
      graph.dimensions[0],
    [graph.dimensions, activeDimensionId]
  );

  const dimMembers = useMemo(
    () =>
      graph.members.filter((m) =>
        m.dimensionIds.includes(activeDimension?.id ?? "")
      ),
    [graph.members, activeDimension]
  );

  const dimMemberSet = useMemo(
    () => new Set(dimMembers.map((m) => m.id)),
    [dimMembers]
  );

  // Build parent-name helper for quick search disambiguation
  const parentNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of graph.edges) {
      if (e.type === "parent-child" && !map.has(e.to)) {
        const p = memberMap.get(e.from);
        if (p) map.set(e.to, getMemberFullName(p));
      }
    }
    return map;
  }, [graph.edges, memberMap]);

  // Direct children count for every member (to display child badges on siblings & children cards)
  const childrenCountMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const spousesOf = new Map<string, string[]>();
    for (const e of graph.edges) {
      if (e.type === "parent-child") {
        let set = map.get(e.from);
        if (!set) {
          set = new Set<string>();
          map.set(e.from, set);
        }
        set.add(e.to);
      } else if (e.type === "spouse") {
        const a = spousesOf.get(e.from) ?? [];
        a.push(e.to);
        spousesOf.set(e.from, a);
        const b = spousesOf.get(e.to) ?? [];
        b.push(e.from);
        spousesOf.set(e.to, b);
      }
    }
    const counts = new Map<string, number>();
    for (const m of graph.members) {
      const combined = new Set<string>(map.get(m.id) ?? []);
      for (const spId of spousesOf.get(m.id) ?? []) {
        for (const cId of map.get(spId) ?? []) {
          combined.add(cId);
        }
      }
      counts.set(m.id, combined.size);
    }
    return counts;
  }, [graph.members, graph.edges]);

  // Primary spouse lookup for child cards
  const primarySpouseMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const e of graph.edges) {
      if (e.type !== "spouse") continue;
      if (!map.has(e.from)) {
        const sp = memberMap.get(e.to);
        if (sp) map.set(e.from, sp);
      }
      if (!map.has(e.to)) {
        const sp = memberMap.get(e.from);
        if (sp) map.set(e.to, sp);
      }
    }
    return map;
  }, [graph.edges, memberMap]);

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

  // Resolve focal member safely inside the active dimension
  const focalMember = useMemo(() => {
    const candidate = memberMap.get(focusedMemberId);
    if (candidate && dimMemberSet.has(candidate.id)) return candidate;
    const rootId = activeDimension?.rootMemberIds.find((id) =>
      dimMemberSet.has(id)
    );
    if (rootId) {
      const root = memberMap.get(rootId);
      if (root) return root;
    }
    return dimMembers[0] ?? null;
  }, [focusedMemberId, memberMap, dimMemberSet, activeDimension, dimMembers]);

  const rootMember = useMemo(() => {
    const rootId = activeDimension?.rootMemberIds.find((id) =>
      dimMemberSet.has(id)
    );
    return (rootId ? memberMap.get(rootId) : null) ?? dimMembers[0] ?? null;
  }, [activeDimension, dimMemberSet, memberMap, dimMembers]);

  const selfMember = useMemo(
    () => graph.members.find((m) => m.isSelf) ?? null,
    [graph.members]
  );

  // Focal household relatives
  const focalRelatives = useMemo(() => {
    if (!focalMember) {
      return {
        parents: [] as Member[],
        spouses: [] as Member[],
        siblings: [] as Member[],
        children: [] as Member[],
      };
    }
    const rel = getDirectRelatives(graph, focalMember.id);
    // Combine children of focalMember AND children of their spouse(s) so shared children always appear
    const childMap = new Map<string, Member>();
    for (const c of rel.children) {
      if (dimMemberSet.has(c.id)) childMap.set(c.id, c);
    }
    for (const sp of rel.spouses) {
      const spRel = getDirectRelatives(graph, sp.id);
      for (const c of spRel.children) {
        if (dimMemberSet.has(c.id) && !childMap.has(c.id)) {
          childMap.set(c.id, c);
        }
      }
    }
    const sortedChildren = Array.from(childMap.values()).sort((a, b) => {
      if (a.birthYear && b.birthYear && a.birthYear !== b.birthYear) {
        return a.birthYear - b.birthYear;
      }
      return 0;
    });

    return {
      parents: rel.parents.filter((p) => dimMemberSet.has(p.id)),
      spouses: rel.spouses.filter((s) => dimMemberSet.has(s.id)),
      siblings: rel.siblings.filter((s) => dimMemberSet.has(s.id)),
      children: sortedChildren,
    };
  }, [graph, focalMember, dimMemberSet]);

  const primarySpouse = focalRelatives.spouses[0] ?? null;

  // Spouse's parents (so married-in parents like El Mehdi Arbaoui -> Lkbira Arbaoui are ALWAYS visible right above Lkbira!)
  const spouseParents = useMemo(() => {
    if (!primarySpouse) return [] as Member[];
    const rel = getDirectRelatives(graph, primarySpouse.id);
    return rel.parents.filter((p) => dimMemberSet.has(p.id));
  }, [graph, primarySpouse, dimMemberSet]);

  // Lineage Breadcrumb Trail from top ancestor down to focalMember
  const ancestryTrail = useMemo(() => {
    if (!focalMember) return [] as Member[];
    const trail: Member[] = [focalMember];
    const seen = new Set<string>([focalMember.id]);
    let cursor = focalMember;

    for (let guard = 0; guard < 12; guard++) {
      const rel = getDirectRelatives(graph, cursor.id);
      const nextParent = rel.parents.find(
        (p) => dimMemberSet.has(p.id) && !seen.has(p.id)
      );
      if (!nextParent) break;
      trail.unshift(nextParent);
      seen.add(nextParent.id);
      cursor = nextParent;
    }
    return trail;
  }, [graph, focalMember, dimMemberSet]);

  // GSAP directional choreography on focal transition (strictly GPU transform + opacity, cleaned up via gsap.context)
  useEffect(() => {
    if (reduceMotion || !stageRef.current || !focalMember) return;
    const dir = navDirectionRef.current;
    if (dir === "none") return;

    const fromVars =
      dir === "down"
        ? { y: 18, opacity: 0.25 }
        : dir === "up"
          ? { y: -18, opacity: 0.25 }
          : { x: rtl ? -18 : 18, opacity: 0.35 };

    const ctx = gsap.context(() => {
      gsap.fromTo(stageRef.current, fromVars, {
        x: 0,
        y: 0,
        opacity: 1,
        duration: 0.28,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, stageRef);

    navDirectionRef.current = "none";
    return () => ctx.revert();
  }, [focalMember?.id, reduceMotion, rtl]);

  const navigateFocus = useCallback(
    (memberId: string, direction: NavDirection) => {
      if (relationMode) {
        onRelationPickMember(memberId);
        return;
      }
      navDirectionRef.current = direction;
      onFocusMember(memberId);
      if (topRef.current) {
        const rect = topRef.current.getBoundingClientRect();
        if (rect.top < 64 || rect.top > 260) {
          topRef.current.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "start",
          });
        }
      }
    },
    [relationMode, onRelationPickMember, onFocusMember, reduceMotion]
  );

  const highlightSet = useMemo(
    () => new Set(highlightedPathIds),
    [highlightedPathIds]
  );
  const hasHighlight = highlightedPathIds.length > 0;

  const getRelationBadge = (id: string): "1" | "2" | null => {
    if (!relationMode) return null;
    if (id === relationPersonAId) return "1";
    if (id === relationPersonBId) return "2";
    return null;
  };

  const searchMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return graph.members
      .filter((m) => {
        const full = getMemberFullName(m).toLowerCase();
        const pName = (parentNameMap.get(m.id) ?? "").toLowerCase();
        const city = (m.city ?? "").toLowerCase();
        const job = (m.job ?? "").toLowerCase();
        return (
          full.includes(q) ||
          pName.includes(q) ||
          city.includes(q) ||
          job.includes(q)
        );
      })
      .slice(0, 8);
  }, [graph.members, parentNameMap, searchTerm]);

  const formatAge = (member: Member) =>
    member.isDeceased && member.birthYear && member.deathYear
      ? `${member.birthYear}–${member.deathYear}`
      : getMemberAgeLabel(member, {
          ageUnlisted: t.ageUnlisted,
          yearsShort: t.yearsShort,
          bornPrefix: t.bornPrefix,
          deceasedShort: t.deceasedBadge,
        });

  if (!focalMember) {
    return (
      <div className="rounded-2xl border border-[#e5e7eb] bg-[#f5f6f7] p-8 text-center dark:border-[#23302b] dark:bg-[#101513]">
        <p className="text-base font-medium text-[#111827] dark:text-[#f3f4f6]">
          {t.emptyDimensionTitle}
        </p>
        <p className="mt-1 text-sm text-[#6b7280] dark:text-[#94a3b8]">
          {t.emptyDimensionBody}
        </p>
      </div>
    );
  }

  const hasAnyParents =
    focalRelatives.parents.length > 0 || spouseParents.length > 0;

  const renderParentMiniCard = (parent: Member) => {
    const fullName = getMemberFullName(parent);
    const kinship = kinshipLabels.get(parent.id);
    const badge = getRelationBadge(parent.id);
    const isHit = hasHighlight && highlightSet.has(parent.id);

    return (
      <div
        key={parent.id}
        className={`relative flex items-center gap-2 rounded-2xl border p-2.5 transition-[border-color,background-color,box-shadow] ${
          isHit
            ? "border-[#14533c] bg-[#ecf6f2]/60 ring-2 ring-[#14533c]/25 dark:border-[#34d399] dark:bg-[#132a22]/75 dark:ring-[#34d399]/30"
            : parent.isDeceased
              ? "border-dashed border-[#d1d5db] bg-[#fafafa] hover:border-[#14533c] dark:border-[#354841] dark:bg-[#111815] dark:hover:border-[#34d399]"
              : "border-[#e5e7eb] bg-white hover:border-[#14533c] dark:border-[#25352f] dark:bg-[#141c19] dark:hover:border-[#34d399]"
        }`}
      >
        <button
          type="button"
          onClick={() => navigateFocus(parent.id, "up")}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] rounded-xl"
        >
          <div className="relative shrink-0">
            <MemberAvatar member={parent} size="sm" />
            {badge ? (
              <span className="absolute -top-1.5 -start-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#14533c] font-mono text-[10px] font-bold text-white ring-2 ring-white dark:bg-[#34d399] dark:text-[#0b0f0e] dark:ring-[#0b0f0e]">
                {badge}
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="break-words text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                {fullName}
              </span>
              {parent.isDeceased ? (
                <span className="rounded-full bg-[#e5e7eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                  {t.deceasedBadge}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {kinship ? (
                <span className="font-medium text-[#14533c] dark:text-[#6ee7b7]">
                  {kinship}
                </span>
              ) : null}
              {parent.city ? <span>{parent.city}</span> : null}
            </div>
          </div>
          {!relationMode ? (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f5f6f7] text-[#4b5563] dark:bg-[#1a2420] dark:text-[#94a3b8]">
              <ArrowUp size={13} weight="bold" aria-hidden="true" />
            </span>
          ) : null}
        </button>

        {!relationMode ? (
          <button
            type="button"
            onClick={() => onInspectMember(parent.id)}
            aria-label={`${t.focusInspectProfile}: ${fullName}`}
            title={t.focusInspectProfile}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e5e7eb] bg-[#f9fafb] text-[#4b5563] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#94a3b8] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
          >
            <IdentificationCard size={15} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  };

  const renderSpotlightPerson = (person: Member, isPrimary: boolean) => {
    const fullName = getMemberFullName(person);
    const kinship = kinshipLabels.get(person.id);
    const age = formatAge(person);
    const location = getMemberLocation(person);
    const badge = getRelationBadge(person.id);
    const bridges = otherDimsByMember.get(person.id) ?? [];
    const isHit = hasHighlight && highlightSet.has(person.id);
    const isSelected = selectedMemberId === person.id;

    return (
      <div
        key={person.id}
        className={`relative flex flex-1 flex-col justify-between rounded-2xl border p-4 transition-[border-color,box-shadow,background-color] ${
          isHit
            ? "border-[#14533c] bg-[#ecf6f2]/55 ring-2 ring-[#14533c]/30 dark:border-[#34d399] dark:bg-[#132a22]/80 dark:ring-[#34d399]/35"
            : isSelected
              ? "border-[#14533c] bg-white ring-2 ring-[#14533c]/20 dark:border-[#34d399] dark:bg-[#15221d]"
              : isPrimary
                ? "border-[#b3d9ca] bg-white shadow-[0_8px_24px_rgba(20,83,60,0.08)] dark:border-[#2b634e] dark:bg-[#141e1a] dark:shadow-none"
                : "border-[#e5e7eb] bg-white dark:border-[#25352f] dark:bg-[#121a17]"
        }`}
      >
        {badge ? (
          <span className="pointer-events-none absolute -top-2.5 -start-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#14533c] font-mono text-xs font-bold text-white shadow-sm ring-2 ring-white dark:bg-[#34d399] dark:text-[#0b0f0e] dark:ring-[#0b0f0e]">
            {badge}
          </span>
        ) : null}

        {/* Person Main Identity */}
        <div>
          <div className="flex items-start gap-3.5">
            <button
              type="button"
              onClick={() =>
                relationMode
                  ? onRelationPickMember(person.id)
                  : onInspectMember(person.id)
              }
              aria-label={fullName}
              className="shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]"
            >
              <MemberAvatar member={person} size="lg" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    relationMode
                      ? onRelationPickMember(person.id)
                      : onInspectMember(person.id)
                  }
                  className="break-words text-start text-base font-semibold tracking-tight text-[#111827] hover:text-[#14533c] sm:text-lg dark:text-[#f3f4f6] dark:hover:text-[#6ee7b7]"
                >
                  {fullName}
                </button>
                {person.isSelf ? (
                  <span className="rounded-full bg-[#14533c] px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1f7a58]">
                    {t.youBadge}
                  </span>
                ) : null}
                {person.isDeceased ? (
                  <span className="rounded-full bg-[#e5e7eb] px-2 py-0.5 text-[10px] font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                    {t.deceasedBadge}
                  </span>
                ) : null}
              </div>

              {/* Live Relation-to-You Badge */}
              {kinship ? (
                <div className="mt-1">
                  <span className="inline-flex items-center rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-2.5 py-0.5 text-xs font-semibold text-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                    {t.yourRelation(kinship)}
                  </span>
                </div>
              ) : null}

              {/* Rich Facts Row */}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4b5563] dark:text-[#94a3b8]">
                {age && age !== t.deceasedBadge ? (
                  <span className="tabular-nums font-mono font-medium text-[#111827] dark:text-[#e5e7eb]">
                    {age}
                  </span>
                ) : null}
                {person.job ? (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase size={12} aria-hidden="true" />
                    <span>{person.job}</span>
                  </span>
                ) : null}
                {location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} aria-hidden="true" />
                    <span>{location}</span>
                  </span>
                ) : null}
                {person.phone ? (
                  <a
                    href={`tel:${person.phone.replace(/\s+/g, "")}`}
                    dir="ltr"
                    className="tabular-nums inline-flex items-center gap-1 font-medium text-[#14533c] hover:underline dark:text-[#6ee7b7]"
                  >
                    <Phone size={12} aria-hidden="true" />
                    <span>{person.phone}</span>
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar inside Spotlight Card */}
        {!relationMode ? (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#f3f4f6] pt-3 dark:border-[#22302b]">
            <button
              type="button"
              onClick={() => onInspectMember(person.id)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1 text-xs font-semibold text-[#111827] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            >
              <IdentificationCard size={14} aria-hidden="true" />
              <span>{t.focusInspectProfile}</span>
            </button>

            <button
              type="button"
              onClick={() => onAddRelative(person.id, "child")}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-semibold text-[#374151] transition-colors hover:border-[#14533c] hover:bg-[#ecf6f2] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:bg-[#132a22] dark:hover:text-[#6ee7b7]"
            >
              <Plus size={13} weight="bold" aria-hidden="true" />
              <span>{t.addShort}</span>
            </button>

            {!isPrimary ? (
              <button
                type="button"
                onClick={() => navigateFocus(person.id, "side")}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-3 py-1 text-xs font-semibold text-[#14533c] transition-colors hover:bg-[#14533c] hover:text-white dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
              >
                <span>{t.focusOnPerson}</span>
                {rtl ? (
                  <ArrowLeft size={12} weight="bold" aria-hidden="true" />
                ) : (
                  <ArrowRight size={12} weight="bold" aria-hidden="true" />
                )}
              </button>
            ) : null}

            {bridges.map((dim) => (
              <button
                key={dim.id}
                type="button"
                onClick={() => onEnterDimension(dim.id, "forward")}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#14533c] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0e3d2c] dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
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

  return (
    <div ref={topRef} className="scroll-mt-20 space-y-4">
      {/* Top Focus Navigator Bar: Instant Search + Quick Jump + Lineage Breadcrumb */}
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-3 sm:p-3.5 dark:border-[#23302b] dark:bg-[#141b18]">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Instant Search Input */}
          <div className="relative flex-1 sm:max-w-sm">
            <label htmlFor="focus-member-search" className="sr-only">
              {t.searchJumpAria}
            </label>
            <MagnifyingGlass
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-[#6b7280] dark:text-[#94a3b8]"
            />
            <input
              id="focus-member-search"
              name="focusSearch"
              type="search"
              autoComplete="off"
              value={searchTerm}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setSearchOpen(true);
              }}
              placeholder={t.searchJumpPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#d1d5db] bg-[#f9fafb] py-2 pe-9 ps-9 text-base text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]/25 sm:min-h-[38px] sm:py-1.5 sm:text-sm dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8] dark:focus:border-[#34d399] dark:focus:bg-[#141b18]"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSearchOpen(false);
                }}
                aria-label={t.clearSearchAria}
                className="absolute top-1/2 end-2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] hover:bg-[#e5e7eb] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#23302b] dark:hover:text-white"
              >
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}

            {searchOpen && searchMatches.length > 0 ? (
              <div
                role="listbox"
                aria-label={t.searchJumpAria}
                className="absolute top-full start-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-xl dark:border-[#2c3c36] dark:bg-[#141b18]"
              >
                {searchMatches.map((m) => {
                  const inDim = m.dimensionIds.includes(activeDimensionId);
                  const targetDimId = m.dimensionIds[0];
                  const targetDim = graph.dimensions.find(
                    (d) => d.id === targetDimId
                  );
                  const pName = parentNameMap.get(m.id);
                  const kinship = kinshipLabels.get(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="option"
                      aria-selected={focalMember.id === m.id}
                      onClick={() => {
                        setSearchTerm("");
                        setSearchOpen(false);
                        if (!inDim && targetDimId) {
                          onEnterDimension(targetDimId, "forward");
                        }
                        navigateFocus(m.id, "side");
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start text-sm hover:bg-[#f5f6f7] dark:hover:bg-[#1b2622]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#111827] dark:text-[#f3f4f6]">
                          {getMemberFullName(m)}
                        </div>
                        <div className="truncate text-xs text-[#6b7280] dark:text-[#94a3b8]">
                          {pName
                            ? t.childOfHint(pName)
                            : m.job || getMemberLocation(m)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {kinship ? (
                          <span className="rounded-full bg-[#ecf6f2] px-2 py-0.5 text-[10px] font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                            {kinship}
                          </span>
                        ) : null}
                        {!inDim && targetDim ? (
                          <span className="rounded-full border border-[#d1d5db] px-2 py-0.5 text-[10px] font-medium text-[#4b5563] dark:border-[#2c3c36] dark:text-[#94a3b8]">
                            {getLocalizedDimension(targetDim, locale).name}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Quick Jump Buttons: Grandparents + Jump to Me */}
          <div className="flex flex-wrap items-center gap-1.5">
            {rootMember && rootMember.id !== focalMember.id ? (
              <button
                type="button"
                onClick={() => navigateFocus(rootMember.id, "up")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
              >
                <HouseSimple size={14} weight="bold" aria-hidden="true" />
                <span>{t.focusBackToRoot}</span>
              </button>
            ) : null}

            {selfMember &&
            selfMember.id !== focalMember.id &&
            dimMemberSet.has(selfMember.id) ? (
              <button
                type="button"
                onClick={() => navigateFocus(selfMember.id, "down")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-3 py-1.5 text-xs font-semibold text-[#14533c] transition-colors hover:bg-[#14533c] hover:text-white dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
              >
                <UserCircle size={14} weight="bold" aria-hidden="true" />
                <span>{t.focusJumpToMe}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Lineage Breadcrumb Trail (Ancestors -> Current Focal Person) */}
        {ancestryTrail.length > 0 ? (
          <nav
            aria-label={t.focusAncestryTrailAria}
            className="mt-2.5 flex items-center gap-1 overflow-x-auto border-t border-[#f3f4f6] pt-2.5 pb-0.5 dark:border-[#22302b]"
          >
            {ancestryTrail.map((ancestor, idx) => {
              const isCurrent = ancestor.id === focalMember.id;
              return (
                <div
                  key={ancestor.id}
                  className="flex shrink-0 items-center gap-1"
                >
                  {idx > 0 ? (
                    rtl ? (
                      <CaretLeft
                        size={12}
                        aria-hidden="true"
                        className="text-[#9ca3af] dark:text-[#64748b]"
                      />
                    ) : (
                      <CaretRight
                        size={12}
                        aria-hidden="true"
                        className="text-[#9ca3af] dark:text-[#64748b]"
                      />
                    )
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCurrent) navigateFocus(ancestor.id, "up");
                    }}
                    aria-current={isCurrent ? "location" : undefined}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isCurrent
                        ? "bg-[#14533c] text-white dark:bg-[#1f7a58]"
                        : "bg-[#f5f6f7] text-[#374151] hover:bg-[#ecf6f2] hover:text-[#14533c] dark:bg-[#101513] dark:text-[#cbd5e1] dark:hover:bg-[#132a22] dark:hover:text-[#6ee7b7]"
                    }`}
                  >
                    {getMemberFullName(ancestor)}
                  </button>
                </div>
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* Animated 3-Tier Lineage Spotlight Stage */}
      <div ref={stageRef} className="space-y-0">
        {/* TIER 1: PARENTS BAND (Focused Person's Parents + Spouse's Parents Side-by-Side!) */}
        <section
          aria-label={t.focusParentsTier}
          className="rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] p-3.5 sm:p-4 dark:border-[#23302b] dark:bg-[#101614]"
        >
          {hasAnyParents ? (
            <div
              className={`grid grid-cols-1 gap-4 ${
                focalRelatives.parents.length > 0 && spouseParents.length > 0
                  ? "md:grid-cols-2"
                  : ""
              }`}
            >
              {/* Focused Person's Parents */}
              {focalRelatives.parents.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[#4b5563] uppercase dark:text-[#94a3b8]">
                      {t.focusParentsLabel(focalMember.firstName)}
                    </span>
                    {!relationMode ? (
                      <button
                        type="button"
                        onClick={() => onAddRelative(focalMember.id, "parent")}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14533c] hover:underline dark:text-[#6ee7b7]"
                      >
                        <Plus size={11} weight="bold" aria-hidden="true" />
                        <span>{t.addParent}</span>
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {focalRelatives.parents.map((p) => renderParentMiniCard(p))}
                  </div>
                </div>
              ) : null}

              {/* Spouse's Parents (fixes the floating detached Arbaoui parents issue permanently!) */}
              {primarySpouse && spouseParents.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[#14533c] uppercase dark:text-[#6ee7b7]">
                      {t.focusSpouseParentsLabel(primarySpouse.firstName)}
                    </span>
                    {!relationMode ? (
                      <button
                        type="button"
                        onClick={() =>
                          onAddRelative(primarySpouse.id, "parent")
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14533c] hover:underline dark:text-[#6ee7b7]"
                      >
                        <Plus size={11} weight="bold" aria-hidden="true" />
                        <span>{t.addParent}</span>
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {spouseParents.map((p) => renderParentMiniCard(p))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
                {t.focusNoParentsYet}
              </span>
              {!relationMode ? (
                <button
                  type="button"
                  onClick={() => onAddRelative(focalMember.id, "parent")}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#d1d5db] bg-white px-3 py-1 text-xs font-semibold text-[#111827] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
                >
                  <Plus size={12} weight="bold" aria-hidden="true" />
                  <span>{t.addParent}</span>
                </button>
              ) : null}
            </div>
          )}
        </section>

        {/* Visual Vertical Lineage Connector Stem (Parents -> Focal Household) */}
        <div
          aria-hidden="true"
          className="flex justify-center py-0"
        >
          <div className="flex flex-col items-center">
            <div className="h-5 w-0.5 bg-[#14533c]/45 dark:bg-[#34d399]/55" />
            <div className="h-2 w-2 rounded-full bg-[#14533c] dark:bg-[#34d399]" />
          </div>
        </div>

        {/* TIER 2: FOCAL HOUSEHOLD SPOTLIGHT (Focused Person <-> Spouse(s) + Siblings Strip) */}
        <section
          aria-label={t.focusCurrentHousehold}
          className="rounded-3xl border-2 border-[#b3d9ca] bg-[#ecf6f2]/35 p-3.5 sm:p-5 dark:border-[#285947] dark:bg-[#111f1a]"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#14533c] uppercase dark:text-[#6ee7b7]">
              {t.focusCurrentHousehold}
            </span>
            {focalRelatives.spouses.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#14533c] ring-1 ring-[#b3d9ca] dark:bg-[#142921] dark:text-[#6ee7b7] dark:ring-[#285947]">
                <Heart size={11} weight="fill" aria-hidden="true" />
                <span>{t.spouse}</span>
              </span>
            ) : null}
          </div>

          {/* Focal Person + Marriage Bridge + Spouse(s) */}
          <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-stretch">
            {renderSpotlightPerson(focalMember, true)}

            {focalRelatives.spouses.length > 0 ? (
              focalRelatives.spouses.map((sp) => (
                <div
                  key={sp.id}
                  className="flex flex-col items-stretch gap-3 lg:flex-1 lg:flex-row lg:items-center"
                >
                  {/* Unmistakable Marriage Connector Badge */}
                  <div
                    aria-hidden="true"
                    className="flex items-center justify-center lg:flex-col"
                  >
                    <div className="h-0.5 w-8 bg-[#14533c]/50 lg:h-0.5 lg:w-6 dark:bg-[#34d399]/60" />
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#b3d9ca] bg-white text-[#14533c] shadow-2xs dark:border-[#2f6f58] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                      <Heart size={13} weight="fill" />
                    </span>
                    <div className="h-0.5 w-8 bg-[#14533c]/50 lg:h-0.5 lg:w-6 dark:bg-[#34d399]/60" />
                  </div>

                  {renderSpotlightPerson(sp, false)}
                </div>
              ))
            ) : !relationMode ? (
              <div className="flex items-center justify-center lg:w-52">
                <button
                  type="button"
                  onClick={() => onAddRelative(focalMember.id, "spouse")}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#b3d9ca] bg-white/70 px-4 py-3 text-xs font-semibold text-[#14533c] transition-colors hover:border-[#14533c] hover:bg-white lg:h-full lg:flex-col dark:border-[#2c5e4b] dark:bg-[#13201b]/70 dark:text-[#6ee7b7] dark:hover:border-[#34d399] dark:hover:bg-[#14261f]"
                >
                  <Plus size={16} weight="bold" aria-hidden="true" />
                  <span>{t.focusNoSpouseYet}</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Siblings Horizontal Swipe Strip (Instant 1-Tap Switch Across 10 Uncles & Aunts!) */}
          {focalRelatives.siblings.length > 0 ? (
            <div className="mt-4 border-t border-[#b3d9ca]/70 pt-3.5 dark:border-[#234538]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#374151] uppercase dark:text-[#cbd5e1]">
                  <UsersThree size={14} aria-hidden="true" />
                  <span>{t.focusSiblingsLabel(focalRelatives.siblings.length)}</span>
                </span>
                {!relationMode ? (
                  <button
                    type="button"
                    onClick={() => onAddRelative(focalMember.id, "sibling")}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14533c] hover:underline dark:text-[#6ee7b7]"
                  >
                    <Plus size={11} weight="bold" aria-hidden="true" />
                    <span>{t.addSibling}</span>
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {focalRelatives.siblings.map((sib) => {
                  const sibChildren = childrenCountMap.get(sib.id) ?? 0;
                  const sibKinship = kinshipLabels.get(sib.id);
                  const sibBadge = getRelationBadge(sib.id);
                  const isHit = hasHighlight && highlightSet.has(sib.id);
                  return (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => navigateFocus(sib.id, "side")}
                      className={`relative flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2 text-start transition-[border-color,background-color] active:scale-[0.98] ${
                        isHit
                          ? "border-[#14533c] bg-[#ecf6f2] ring-2 ring-[#14533c]/25 dark:border-[#34d399] dark:bg-[#132a22]"
                          : sib.isDeceased
                            ? "border-dashed border-[#cbd5e1] bg-white/85 hover:border-[#14533c] dark:border-[#354a42] dark:bg-[#121a17] dark:hover:border-[#34d399]"
                            : "border-[#e5e7eb] bg-white hover:border-[#14533c] dark:border-[#263831] dark:bg-[#141d19] dark:hover:border-[#34d399]"
                      }`}
                    >
                      {sibBadge ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#14533c] font-mono text-[10px] font-bold text-white dark:bg-[#34d399] dark:text-[#0b0f0e]">
                          {sibBadge}
                        </span>
                      ) : (
                        <MemberAvatar member={sib} size="sm" />
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                          <span>{getMemberFullName(sib)}</span>
                          {sib.isDeceased ? (
                            <span className="rounded-full bg-[#e5e7eb] px-1.5 py-0.5 text-[9px] font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                              {t.deceasedBadge}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                          {sibKinship ? (
                            <span className="font-medium text-[#14533c] dark:text-[#6ee7b7]">
                              {sibKinship}
                            </span>
                          ) : null}
                          {sibChildren > 0 ? (
                            <span className="tabular-nums font-mono">
                              {t.childrenCount(sibChildren)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* Visual Vertical Lineage Connector Stem (Focal Household -> Children) */}
        <div
          aria-hidden="true"
          className="flex justify-center py-0"
        >
          <div className="flex flex-col items-center">
            <div className="h-2 w-2 rounded-full bg-[#14533c] dark:bg-[#34d399]" />
            <div className="h-5 w-0.5 bg-[#14533c]/45 dark:bg-[#34d399]/55" />
          </div>
        </div>

        {/* TIER 3: CHILDREN GRID (100% Legible Responsive Cards, Tap Any Child to Drill Down!) */}
        <section
          aria-label={t.focusChildrenLabel(focalRelatives.children.length)}
          className="rounded-2xl border border-[#e5e7eb] bg-white p-3.5 sm:p-4 dark:border-[#23302b] dark:bg-[#141b18]"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#111827] uppercase dark:text-[#f3f4f6]">
              <ArrowDown
                size={14}
                weight="bold"
                aria-hidden="true"
                className="text-[#14533c] dark:text-[#6ee7b7]"
              />
              <span>{t.focusChildrenLabel(focalRelatives.children.length)}</span>
            </span>

            {!relationMode ? (
              <button
                type="button"
                onClick={() => onAddRelative(focalMember.id, "child")}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#14533c] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0e3d2c] dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
              >
                <Plus size={13} weight="bold" aria-hidden="true" />
                <span>{t.addChild}</span>
              </button>
            ) : null}
          </div>

          {focalRelatives.children.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#e5e7eb] bg-[#f9fafb] px-4 py-5 text-center text-xs font-medium text-[#6b7280] dark:border-[#25352f] dark:bg-[#101614] dark:text-[#94a3b8]">
              {t.focusNoChildrenYet}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {focalRelatives.children.map((child) => {
                const fullName = getMemberFullName(child);
                const childSpouse = primarySpouseMap.get(child.id) ?? null;
                const grandChildCount = childrenCountMap.get(child.id) ?? 0;
                const kinship = kinshipLabels.get(child.id);
                const age = formatAge(child);
                const location = getMemberLocation(child);
                const badge = getRelationBadge(child.id);
                const isHit = hasHighlight && highlightSet.has(child.id);
                const isDimmed = hasHighlight && !highlightSet.has(child.id);

                return (
                  <div
                    key={child.id}
                    className={`relative flex flex-col justify-between rounded-2xl border p-3.5 transition-[border-color,background-color,box-shadow,opacity] ${
                      isHit
                        ? "border-[#14533c] bg-[#ecf6f2]/55 ring-2 ring-[#14533c]/25 dark:border-[#34d399] dark:bg-[#132a22]/75 dark:ring-[#34d399]/30"
                        : child.isDeceased
                          ? "border-dashed border-[#d1d5db] bg-[#fafafa] hover:border-[#14533c] dark:border-[#354841] dark:bg-[#111715] dark:hover:border-[#34d399]"
                          : "border-[#e5e7eb] bg-white hover:border-[#14533c] dark:border-[#24332d] dark:bg-[#111916] dark:hover:border-[#34d399]"
                    } ${isDimmed ? "opacity-45" : "opacity-100"}`}
                  >
                    {badge ? (
                      <span className="pointer-events-none absolute -top-2 -start-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#14533c] font-mono text-xs font-bold text-white shadow-sm ring-2 ring-white dark:bg-[#34d399] dark:text-[#0b0f0e] dark:ring-[#0b0f0e]">
                        {badge}
                      </span>
                    ) : null}

                    {/* Top Identity Area */}
                    <button
                      type="button"
                      onClick={() => navigateFocus(child.id, "down")}
                      className="flex w-full items-start gap-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] rounded-xl"
                    >
                      <MemberAvatar member={child} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="break-words text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                            {fullName}
                          </span>
                          {child.isSelf ? (
                            <span className="rounded-full bg-[#14533c] px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1f7a58]">
                              {t.youBadge}
                            </span>
                          ) : null}
                          {child.isDeceased ? (
                            <span className="rounded-full bg-[#e5e7eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                              {t.deceasedBadge}
                            </span>
                          ) : null}
                        </div>

                        {kinship ? (
                          <div className="mt-1">
                            <span className="inline-flex rounded-full bg-[#ecf6f2] px-2 py-0.5 text-[11px] font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                              {kinship}
                            </span>
                          </div>
                        ) : null}

                        {(child.job ||
                          (age && age !== t.deceasedBadge) ||
                          location) ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                            {child.job ? <span>{child.job}</span> : null}
                            {age && age !== t.deceasedBadge ? (
                              <span className="tabular-nums font-mono">
                                {age}
                              </span>
                            ) : null}
                            {location ? (
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin size={11} aria-hidden="true" />
                                <span>{child.city || child.country}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </button>

                    {/* Spouse Preview Pill (visible right on the child card!) */}
                    {childSpouse ? (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            relationMode
                              ? onRelationPickMember(childSpouse.id)
                              : navigateFocus(child.id, "down")
                          }
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2a3b34] dark:bg-[#141d19] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
                        >
                          <Heart
                            size={11}
                            weight="fill"
                            aria-hidden="true"
                            className="shrink-0 text-[#14533c] dark:text-[#6ee7b7]"
                          />
                          <span className="truncate">
                            {t.focusMarriedTo(getMemberFullName(childSpouse))}
                          </span>
                        </button>
                      </div>
                    ) : null}

                    {/* Card Footer: Drill Into Branch + Profile + Quick Add */}
                    {!relationMode ? (
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#f3f4f6] pt-2.5 dark:border-[#202d28]">
                        <button
                          type="button"
                          onClick={() => navigateFocus(child.id, "down")}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                            grandChildCount > 0
                              ? "bg-[#ecf6f2] text-[#14533c] hover:bg-[#14533c] hover:text-white dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
                              : "bg-[#f5f6f7] text-[#374151] hover:bg-[#ecf6f2] hover:text-[#14533c] dark:bg-[#18231e] dark:text-[#cbd5e1] dark:hover:bg-[#132a22] dark:hover:text-[#6ee7b7]"
                          }`}
                        >
                          <span>
                            {grandChildCount > 0
                              ? t.childrenCount(grandChildCount)
                              : t.focusOpenBranch}
                          </span>
                          {rtl ? (
                            <ArrowLeft
                              size={12}
                              weight="bold"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowRight
                              size={12}
                              weight="bold"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectMember(child.id)}
                            aria-label={`${t.focusInspectProfile}: ${fullName}`}
                            title={t.focusInspectProfile}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[#4b5563] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#94a3b8] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
                          >
                            <IdentificationCard size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddRelative(child.id, "child")}
                            aria-label={t.addRelativeTo(child.firstName)}
                            title={t.addRelativeTo(child.firstName)}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[#4b5563] transition-colors hover:border-[#14533c] hover:bg-[#14533c] hover:text-white dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#94a3b8] dark:hover:border-[#1f7a58] dark:hover:bg-[#1f7a58] dark:hover:text-white"
                          >
                            <Plus size={14} weight="bold" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowsLeftRight,
  GitBranch,
  MagnifyingGlass,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import { getMemberFullName } from "@/lib/graph-utils";
import { getDictionary, isRtlLocale, type Locale } from "@/lib/i18n";
import {
  getLocalizedFullName,
  memberMatchesSearch,
} from "@/lib/name-i18n";
import type {
  FamilyGraphState,
  KinshipResult,
  Member,
} from "@/lib/types";
import { MemberAvatar } from "./MemberAvatar";

interface RelationDockProps {
  graph: FamilyGraphState;
  locale: Locale;
  personAId: string | null;
  personBId: string | null;
  activeSlot: "a" | "b";
  result: KinshipResult | null;
  onActivateSlot: (slot: "a" | "b") => void;
  onSelectSlotMember: (slot: "a" | "b", memberId: string) => void;
  onSwap: () => void;
  onFocusMember: (memberId: string) => void;
  onClose: () => void;
}

export function RelationDock({
  graph,
  locale,
  personAId,
  personBId,
  activeSlot,
  result,
  onActivateSlot,
  onSelectSlotMember,
  onSwap,
  onFocusMember,
  onClose,
}: RelationDockProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const rtl = isRtlLocale(locale);
  const [searchOpenFor, setSearchOpenFor] = useState<"a" | "b" | null>(null);
  const [query, setQuery] = useState("");

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of graph.members) map.set(m.id, m);
    return map;
  }, [graph.members]);

  // Build parent-name disambiguator map for every member (essential for large families!)
  const parentNameMap = useMemo(() => {
    const map = new Map<string, { raw: string; localized: string }>();
    for (const e of graph.edges) {
      if (e.type === "parent-child" && !map.has(e.to)) {
        const parent = memberMap.get(e.from);
        if (parent) {
          map.set(e.to, {
            raw: getMemberFullName(parent),
            localized: getLocalizedFullName(parent, locale),
          });
        }
      }
    }
    return map;
  }, [graph.edges, memberMap, locale]);

  const personA = personAId ? memberMap.get(personAId) ?? null : null;
  const personB = personBId ? memberMap.get(personBId) ?? null : null;

  const searchResults = useMemo(() => {
    if (!searchOpenFor) return [];
    const q = query.trim();
    return graph.members
      .filter((m) => {
        if (!q) return true;
        const pInfo = parentNameMap.get(m.id);
        return memberMatchesSearch(m, q, locale, pInfo?.raw, pInfo?.localized);
      })
      .slice(0, 8);
  }, [graph.members, parentNameMap, query, searchOpenFor, locale]);

  const handleOpenSearch = (slot: "a" | "b") => {
    onActivateSlot(slot);
    setSearchOpenFor(slot);
    setQuery("");
  };

  const handlePickFromSearch = (memberId: string) => {
    if (!searchOpenFor) return;
    onSelectSlotMember(searchOpenFor, memberId);
    setSearchOpenFor(null);
    setQuery("");
  };

  return (
    <section
      aria-label={t.relationDockTitle}
      className="rounded-2xl border border-[#b3d9ca] bg-white p-4 shadow-sm dark:border-[#285947] dark:bg-[#131d19]"
    >
      {/* Top Row: Two Visual Slots + Swap + Close */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecf6f2] px-2.5 py-1 text-xs font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
            <GitBranch size={14} weight="bold" aria-hidden="true" />
            <span>{t.relationDockTitle}</span>
          </span>
          <span className="text-xs text-[#4b5563] dark:text-[#94a3b8]">
            {t.relationDockHint}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-semibold text-[#374151] transition-colors hover:border-[#111827] hover:text-[#111827] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#cbd5e1] dark:hover:border-[#6ee7b7] dark:hover:text-white"
        >
          <X size={13} weight="bold" aria-hidden="true" />
          <span>{t.closeRelationMode}</span>
        </button>
      </div>

      {/* Interactive Slot Selector Strip */}
      <div className="mt-3 grid grid-cols-1 items-center gap-2.5 md:grid-cols-[1fr_auto_1fr]">
        {/* Slot A */}
        <div className="relative">
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
              activeSlot === "a"
                ? "border-[#14533c] bg-[#ecf6f2]/50 ring-2 ring-[#14533c]/20 dark:border-[#34d399] dark:bg-[#132a22]/60 dark:ring-[#34d399]/25"
                : "border-[#e5e7eb] bg-[#f9fafb] dark:border-[#24322d] dark:bg-[#101513]"
            }`}
          >
            <button
              type="button"
              onClick={() => onActivateSlot("a")}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-start focus-visible:outline-none"
            >
              {personA ? (
                <MemberAvatar member={personA} locale={locale} size="sm" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#9ca3af] text-xs font-semibold text-[#6b7280] dark:border-[#3d564c] dark:text-[#94a3b8]">
                  1
                </span>
              )}
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider text-[#6b7280] uppercase dark:text-[#94a3b8]">
                  {t.slotALabel}
                </div>
                <div className="truncate text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  {personA ? getLocalizedFullName(personA, locale) : t.pickFirstPrompt}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                searchOpenFor === "a"
                  ? setSearchOpenFor(null)
                  : handleOpenSearch("a")
              }
              aria-label={t.searchPersonPlaceholder}
              className="shrink-0 rounded-full border border-[#d1d5db] bg-white p-1.5 text-[#374151] hover:border-[#14533c] hover:text-[#14533c] dark:border-[#32443d] dark:bg-[#141b18] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            >
              <MagnifyingGlass size={14} aria-hidden="true" />
            </button>
          </div>

          {searchOpenFor === "a" ? (
            <div className="absolute top-full start-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-xl dark:border-[#2c3c36] dark:bg-[#141b18]">
              <div className="border-b border-[#f3f4f6] p-2 dark:border-[#23302b]">
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPersonPlaceholder}
                  className="w-full rounded-lg border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-base text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:bg-white focus:outline-none sm:py-1.5 sm:text-sm dark:border-[#32443d] dark:bg-[#101513] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8]"
                />
              </div>
              <div className="max-h-56 overflow-y-auto overscroll-contain">
                {searchResults.map((m) => {
                  const pName = parentNameMap.get(m.id)?.localized;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handlePickFromSearch(m.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-[#f5f6f7] dark:hover:bg-[#1b2622]"
                    >
                      <span className="truncate font-medium text-[#111827] dark:text-[#f3f4f6]">
                        {getLocalizedFullName(m, locale)}
                      </span>
                      {pName ? (
                        <span className="shrink-0 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                          {t.childOfHint(pName)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Swap Button */}
        <button
          type="button"
          onClick={onSwap}
          aria-label={t.swapPeopleAria}
          className="inline-flex h-9 w-9 items-center justify-center self-center justify-self-center rounded-full border border-[#d1d5db] bg-white text-[#111827] transition-colors hover:border-[#14533c] hover:text-[#14533c] active:scale-95 dark:border-[#32443d] dark:bg-[#101513] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
        >
          <ArrowsLeftRight size={15} weight="bold" aria-hidden="true" />
        </button>

        {/* Slot B */}
        <div className="relative">
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
              activeSlot === "b"
                ? "border-[#14533c] bg-[#ecf6f2]/50 ring-2 ring-[#14533c]/20 dark:border-[#34d399] dark:bg-[#132a22]/60 dark:ring-[#34d399]/25"
                : "border-[#e5e7eb] bg-[#f9fafb] dark:border-[#24322d] dark:bg-[#101513]"
            }`}
          >
            <button
              type="button"
              onClick={() => onActivateSlot("b")}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-start focus-visible:outline-none"
            >
              {personB ? (
                <MemberAvatar member={personB} locale={locale} size="sm" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#9ca3af] text-xs font-semibold text-[#6b7280] dark:border-[#3d564c] dark:text-[#94a3b8]">
                  2
                </span>
              )}
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider text-[#6b7280] uppercase dark:text-[#94a3b8]">
                  {t.slotBLabel}
                </div>
                <div className="truncate text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  {personB ? getLocalizedFullName(personB, locale) : t.pickSecondPrompt}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                searchOpenFor === "b"
                  ? setSearchOpenFor(null)
                  : handleOpenSearch("b")
              }
              aria-label={t.searchPersonPlaceholder}
              className="shrink-0 rounded-full border border-[#d1d5db] bg-white p-1.5 text-[#374151] hover:border-[#14533c] hover:text-[#14533c] dark:border-[#32443d] dark:bg-[#141b18] dark:text-[#cbd5e1] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
            >
              <MagnifyingGlass size={14} aria-hidden="true" />
            </button>
          </div>

          {searchOpenFor === "b" ? (
            <div className="absolute top-full start-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-xl dark:border-[#2c3c36] dark:bg-[#141b18]">
              <div className="border-b border-[#f3f4f6] p-2 dark:border-[#23302b]">
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPersonPlaceholder}
                  className="w-full rounded-lg border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-base text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:bg-white focus:outline-none sm:py-1.5 sm:text-sm dark:border-[#32443d] dark:bg-[#101513] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8]"
                />
              </div>
              <div className="max-h-56 overflow-y-auto overscroll-contain">
                {searchResults.map((m) => {
                  const pName = parentNameMap.get(m.id)?.localized;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handlePickFromSearch(m.id)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-[#f5f6f7] dark:hover:bg-[#1b2622]"
                    >
                      <span className="truncate font-medium text-[#111827] dark:text-[#f3f4f6]">
                        {getLocalizedFullName(m, locale)}
                      </span>
                      {pName ? (
                        <span className="shrink-0 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                          {t.childOfHint(pName)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Live Inline Result + Compact Step Chain */}
      {result && personA && personB ? (
        <div
          aria-live="polite"
          className="mt-3.5 rounded-xl border border-[#e5e7eb] bg-[#f5f6f7] p-3.5 dark:border-[#23302b] dark:bg-[#0e1412]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold tracking-tight text-[#111827] sm:text-xl dark:text-[#f3f4f6]">
                {result.title}
              </span>
              <span className="rounded-full bg-[#14533c] px-2.5 py-0.5 text-[11px] font-semibold text-white dark:bg-[#1f7a58]">
                {result.isBloodRelation
                  ? t.bloodLineageBadge
                  : t.inLawBranchBadge}
              </span>
              {result.degreeLabel ? (
                <span className="tabular-nums rounded-full border border-[#d1d5db] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#374151] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#cbd5e1]">
                  {result.degreeLabel}
                </span>
              ) : null}
              {result.crossesDimensions ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#b3d9ca] bg-[#ecf6f2] px-2.5 py-0.5 text-[11px] font-semibold text-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                  <Sparkle size={11} weight="fill" aria-hidden="true" />
                  <span>{t.spansDimensionsBadge}</span>
                </span>
              ) : null}
            </div>
          </div>

          <p className="mt-1 text-xs text-[#4b5563] sm:text-sm dark:text-[#cbd5e1]">
            {result.explanation}
          </p>

          {result.found && result.pathMemberIds.length > 1 ? (
            <ol className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#e5e7eb] pt-2.5 dark:border-[#23302b]">
              {result.pathMemberIds.map((id, idx) => {
                const m = memberMap.get(id);
                if (!m) return null;
                const hop = idx > 0 ? result.hops[idx - 1] : null;
                return (
                  <li key={`${id}-${idx}`} className="flex items-center gap-1.5">
                    {hop ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#14533c] dark:text-[#6ee7b7]">
                        <span>{hop.label}</span>
                        {rtl ? (
                          <ArrowLeft size={12} aria-hidden="true" />
                        ) : (
                          <ArrowRight size={12} aria-hidden="true" />
                        )}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onFocusMember(m.id)}
                      className="rounded-full border border-[#d1d5db] bg-white px-2.5 py-0.5 text-xs font-medium text-[#111827] hover:border-[#14533c] hover:text-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]"
                    >
                      {getLocalizedFullName(m, locale)}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

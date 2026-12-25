"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Briefcase,
  CalendarBlank,
  Check,
  CrosshairSimple,
  GitBranch,
  MapPin,
  PencilSimple,
  Phone,
  Plus,
  Sparkle,
  Trash,
  UserCheck,
  X,
} from "@phosphor-icons/react";
import {
  getDirectRelatives,
  getMemberAgeLabel,
} from "@/lib/graph-utils";
import {
  getDictionary,
  getLocalizedDimension,
  type Locale,
} from "@/lib/i18n";
import { findKinship } from "@/lib/kinship";
import {
  getLocalizedFirstName,
  getLocalizedFullName,
  getLocalizedLocation,
  translatePersonName,
} from "@/lib/name-i18n";
import type {
  FamilyGraphState,
  Member,
  RelativeAttachmentRole,
} from "@/lib/types";
import { MemberAvatar } from "./MemberAvatar";

interface MemberDetailDrawerProps {
  graph: FamilyGraphState;
  locale: Locale;
  member: Member | null;
  activeDimensionId: string;
  onClose: () => void;
  onSelectMember: (memberId: string) => void;
  onEditMember: (member: Member) => void;
  onAddRelative: (anchorMemberId: string, role: RelativeAttachmentRole) => void;
  onDeleteMember: (memberId: string) => void;
  onSetSelf: (memberId: string | null) => void;
  onEnterDimension: (dimensionId: string, direction: "forward" | "back") => void;
  onCreateDimensionFromMember: (
    bridgeMemberId: string,
    dimensionName: string
  ) => void;
  onCompareOnTree: (memberId: string) => void;
  onFocusInTree: (memberId: string) => void;
}

export function MemberDetailDrawer({
  graph,
  locale,
  member,
  activeDimensionId,
  onClose,
  onSelectMember,
  onEditMember,
  onAddRelative,
  onDeleteMember,
  onSetSelf,
  onEnterDimension,
  onCreateDimensionFromMember,
  onCompareOnTree,
  onFocusInTree,
}: MemberDetailDrawerProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showNewDimForm, setShowNewDimForm] = useState(false);
  const [newDimName, setNewDimName] = useState("");

  useEffect(() => {
    setConfirmDelete(false);
    setShowNewDimForm(false);
    const labelBase = translatePersonName(
      member?.lastName || member?.firstName || "",
      locale
    );
    setNewDimName(
      member
        ? locale === "ar"
          ? `عائلة ${labelBase}`
          : locale === "fr"
            ? `Famille ${labelBase}`
            : `${labelBase} Family`
        : ""
    );
  }, [member?.id, member, locale]);

  useEffect(() => {
    if (!member) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [member, onClose]);

  const relatives = useMemo(
    () => (member ? getDirectRelatives(graph, member.id) : null),
    [graph, member]
  );

  const selfMember = useMemo(
    () => graph.members.find((m) => m.isSelf),
    [graph.members]
  );

  const relationToSelf = useMemo(() => {
    if (!member || !selfMember || member.id === selfMember.id) return null;
    return findKinship(graph, selfMember.id, member.id, locale);
  }, [graph, member, selfMember, locale]);

  const otherDimensions = useMemo(() => {
    if (!member) return [];
    return graph.dimensions.filter(
      (d) =>
        d.id !== activeDimensionId && member.dimensionIds.includes(d.id)
    );
  }, [graph.dimensions, activeDimensionId, member]);

  if (!member || !relatives) return null;

  const fullName = getLocalizedFullName(member, locale);
  const firstNameLoc = getLocalizedFirstName(member, locale);
  const ageLabel = getMemberAgeLabel(member, {
    ageUnlisted: t.notListed,
    yearsShort: t.yearsShort,
    bornPrefix: t.bornPrefix,
    deceasedShort: t.deceasedBadge,
  });
  const location = getLocalizedLocation(member, locale);

  const handleCreateDimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDimName.trim()) return;
    onCreateDimensionFromMember(member.id, newDimName.trim());
    setShowNewDimForm(false);
  };

  return (
    <div
      className="kin-drawer-overlay fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40 backdrop-blur-[2px] sm:items-stretch sm:justify-end dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-drawer-title"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="kin-drawer-sheet flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-3xl border-t border-[#e5e7eb] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:h-full sm:max-h-full sm:rounded-none sm:border-t-0 sm:border-s dark:border-[#23302b] dark:bg-[#121916]"
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e5e7eb] bg-white/95 px-6 py-4 backdrop-blur-xs dark:border-[#23302b] dark:bg-[#121916]/95">
          <span className="text-xs font-semibold tracking-wider text-[#6b7280] uppercase dark:text-[#94a3b8]">
            {t.memberProfileLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEditMember(member)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#2c3c36] dark:bg-[#18221e] dark:text-[#f3f4f6] dark:hover:border-[#6ee7b7]"
            >
              <PencilSimple size={14} aria-hidden="true" />
              <span>{t.edit}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeProfileAria}
              className="rounded-full p-2 text-[#4b5563] transition-colors hover:bg-[#f5f6f7] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:text-[#94a3b8] dark:hover:bg-[#1c2823] dark:hover:text-white"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 p-6">
          {/* Identity Header */}
          <div className="flex items-start gap-4">
            <MemberAvatar
              member={member}
              locale={locale}
              size="xl"
              sharedTransitionName={`member-photo-${member.id}`}
              priority
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="member-drawer-title"
                  className="text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#f3f4f6]"
                >
                  {fullName}
                </h2>
                {member.isSelf ? (
                  <span className="rounded-full bg-[#14533c] px-2.5 py-0.5 text-xs font-semibold text-white dark:bg-[#1f7a58]">
                    {t.youBadge}
                  </span>
                ) : null}
                {member.isDeceased ? (
                  <span className="rounded-full bg-[#e5e7eb] px-2.5 py-0.5 text-xs font-semibold text-[#4b5563] dark:bg-[#23302b] dark:text-[#cbd5e1]">
                    {t.deceasedBadge}
                  </span>
                ) : null}
              </div>

              {relationToSelf && relationToSelf.found ? (
                <button
                  type="button"
                  onClick={() => onCompareOnTree(member.id)}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#ecf6f2] px-2.5 py-1 text-xs font-semibold text-[#14533c] transition-colors hover:bg-[#14533c] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
                >
                  <GitBranch size={13} weight="bold" aria-hidden="true" />
                  <span>{t.yourRelation(relationToSelf.title)}</span>
                </button>
              ) : null}

              <div className="mt-2">
                {member.isSelf ? (
                  <button
                    type="button"
                    onClick={() => onSetSelf(null)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6b7280] transition-colors hover:text-[#c81e1e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:text-[#94a3b8] dark:hover:text-[#f87171]"
                  >
                    <X size={13} aria-hidden="true" />
                    <span>{t.unmarkAsMe}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSetSelf(member.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6b7280] transition-colors hover:text-[#14533c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:text-[#94a3b8] dark:hover:text-[#6ee7b7]"
                  >
                    <UserCheck size={14} aria-hidden="true" />
                    <span>{t.markAsMe}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Core Info Facts Grid (No Email, No Notes) */}
          <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] p-4 sm:grid-cols-2 dark:border-[#23302b] dark:bg-[#0e1412]">
            <div className="flex items-start gap-2.5">
              <CalendarBlank
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#6b7280] dark:text-[#94a3b8]"
              />
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#6b7280] dark:text-[#94a3b8]">
                  {t.ageAndBirth}
                </dt>
                <dd className="tabular-nums mt-0.5 text-sm font-medium text-[#111827] dark:text-[#f3f4f6]">
                  {ageLabel}
                  {member.birthYear && !member.isDeceased
                    ? ` (${t.bornPrefix(member.birthYear)})`
                    : ""}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Briefcase
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#6b7280] dark:text-[#94a3b8]"
              />
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#6b7280] dark:text-[#94a3b8]">
                  {t.profession}
                </dt>
                <dd className="mt-0.5 break-words text-sm font-medium text-[#111827] dark:text-[#f3f4f6]">
                  {member.job || t.notListed}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#6b7280] dark:text-[#94a3b8]"
              />
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#6b7280] dark:text-[#94a3b8]">
                  {t.cityAndCountry}
                </dt>
                <dd className="mt-0.5 break-words text-sm font-medium text-[#111827] dark:text-[#f3f4f6]">
                  {location || t.notListed}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#6b7280] dark:text-[#94a3b8]"
              />
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#6b7280] dark:text-[#94a3b8]">
                  {t.phoneNumber}
                </dt>
                <dd
                  dir="ltr"
                  className="tabular-nums mt-0.5 truncate text-start text-sm font-medium text-[#111827] dark:text-[#f3f4f6]"
                >
                  {member.phone ? (
                    <a
                      href={`tel:${member.phone.replace(/\s+/g, "")}`}
                      className="text-[#14533c] underline-offset-2 hover:underline dark:text-[#6ee7b7]"
                    >
                      {member.phone}
                    </a>
                  ) : (
                    t.notListed
                  )}
                </dd>
              </div>
            </div>
          </dl>

          {/* Family Dimension Portals */}
          <div className="rounded-2xl border border-[#b3d9ca] bg-[#ecf6f2]/65 p-4 dark:border-[#285947] dark:bg-[#132a22]/75">
            <div className="flex items-center gap-2">
              <Sparkle
                size={16}
                weight="fill"
                aria-hidden="true"
                className="text-[#14533c] dark:text-[#6ee7b7]"
              />
              <h3 className="text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
                {t.familyDimensionsTitle}
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#374151] dark:text-[#cbd5e1]">
              {t.familyDimensionsDesc(firstNameLoc)}
            </p>

            {otherDimensions.length > 0 ? (
              <div className="mt-3 flex flex-col gap-2">
                {otherDimensions.map((dim) => {
                  const localized = getLocalizedDimension(dim, locale);
                  return (
                    <button
                      key={dim.id}
                      type="button"
                      onClick={() => {
                        onEnterDimension(dim.id, "forward");
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-[#14533c] px-4 py-2.5 text-start text-sm font-medium text-white transition-colors hover:bg-[#0e3d2c] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] focus-visible:ring-offset-2 dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
                    >
                      <span>{t.stepIntoDimension(localized.name)}</span>
                      <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            ) : null}

            {!showNewDimForm ? (
              <button
                type="button"
                onClick={() => setShowNewDimForm(true)}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#14533c]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#14533c] transition-colors hover:border-[#14533c] hover:bg-[#14533c] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#34d399]/35 dark:bg-[#141b18] dark:text-[#6ee7b7] dark:hover:bg-[#1f7a58] dark:hover:text-white"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
                <span>{t.startNewDimensionFrom(firstNameLoc)}</span>
              </button>
            ) : (
              <form
                onSubmit={handleCreateDimSubmit}
                className="mt-3 space-y-2.5 rounded-xl border border-[#d1d5db] bg-white p-3 dark:border-[#2c3c36] dark:bg-[#141b18]"
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="new-dimension-name"
                    className="text-xs font-medium text-[#111827] dark:text-[#f3f4f6]"
                  >
                    {t.newDimensionNameLabel}
                  </label>
                  <input
                    id="new-dimension-name"
                    name="dimensionName"
                    type="text"
                    required
                    value={newDimName}
                    onChange={(e) => setNewDimName(e.target.value)}
                    placeholder={t.newDimensionPlaceholder}
                    className="rounded-lg border border-[#d1d5db] bg-white px-3 py-2 text-base text-[#111827] focus:border-[#14533c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]/25 sm:py-1.5 sm:text-sm dark:border-[#32443d] dark:bg-[#101513] dark:text-[#f3f4f6] dark:focus:border-[#34d399]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-full bg-[#14533c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0e3d2c] dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
                  >
                    <Check size={13} weight="bold" aria-hidden="true" />
                    <span>{t.createAndEnter}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewDimForm(false)}
                    className="rounded-full px-3 py-1.5 text-xs font-medium text-[#4b5563] hover:bg-[#f5f6f7] dark:text-[#94a3b8] dark:hover:bg-[#1c2823]"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Add Relative Quick Buttons */}
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#6b7280] uppercase dark:text-[#94a3b8]">
              {t.addRelativeTo(firstNameLoc)}
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {(
                [
                  { role: "child", label: t.addChild },
                  { role: "spouse", label: t.addSpouse },
                  { role: "parent", label: t.addParent },
                  { role: "sibling", label: t.addSibling },
                ] as const
              ).map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => onAddRelative(member.id, item.role)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e5e7eb] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:border-[#14533c] hover:bg-[#ecf6f2] hover:text-[#14533c] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#2c3c36] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:bg-[#132a22] dark:hover:text-[#6ee7b7]"
                >
                  <Plus size={13} weight="bold" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Direct Relatives Links */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#6b7280] uppercase dark:text-[#94a3b8]">
              {t.immediateFamily}
            </h3>
            {(
              [
                { label: t.parents, list: relatives.parents },
                { label: t.spouse, list: relatives.spouses },
                { label: t.siblings, list: relatives.siblings },
                { label: t.children, list: relatives.children },
              ] as const
            ).map((group) =>
              group.list.length > 0 ? (
                <div key={group.label}>
                  <p className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
                    {group.label}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.list.map((rel) => {
                      const relFull = getLocalizedFullName(rel, locale);
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onSelectMember(rel.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f9fafb] py-1 pe-3 ps-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#14533c] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#2c3c36] dark:bg-[#101513] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:bg-[#18221e]"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ecf6f2] text-[10px] font-semibold text-[#14533c] dark:bg-[#132a22] dark:text-[#6ee7b7]">
                            {relFull.charAt(0)}
                          </span>
                          <span>{relFull}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null
            )}
          </div>

          {/* Focus & Relationship Check on Tree & Destructive Delete */}
          <div className="space-y-2.5 border-t border-[#e5e7eb] pt-4 dark:border-[#23302b]">
            <button
              type="button"
              onClick={() => {
                onFocusInTree(member.id);
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#14533c] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0e3d2c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
            >
              <CrosshairSimple size={16} weight="bold" aria-hidden="true" />
              <span>{t.focusOpenBranch}</span>
            </button>

            <button
              type="button"
              onClick={() => onCompareOnTree(member.id)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#d1d5db] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:border-[#111827] hover:bg-[#f5f6f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#32443d] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#6ee7b7] dark:hover:bg-[#1b2622]"
            >
              <GitBranch size={16} aria-hidden="true" />
              <span>{t.compareWithSomeone(firstNameLoc)}</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#6b7280] transition-colors hover:bg-[#fef2f2] hover:text-[#c81e1e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c81e1e] dark:text-[#94a3b8] dark:hover:bg-[#2a1215] dark:hover:text-[#f87171]"
              >
                <Trash size={14} aria-hidden="true" />
                <span>{t.removeMemberFromTree}</span>
              </button>
            ) : (
              <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 dark:border-[#7f1d1d] dark:bg-[#2a1215]">
                <p className="text-xs font-medium text-[#991b1b] dark:text-[#fca5a5]">
                  {t.confirmRemoveText(fullName)}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeleteMember(member.id)}
                    className="rounded-full bg-[#c81e1e] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#991b1b]"
                  >
                    {t.confirmRemoval}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#f3f4f6] dark:bg-[#18221e] dark:text-[#cbd5e1]"
                  >
                    {t.keepMember}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

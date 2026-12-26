"use client";

import { useEffect, useMemo, useState } from "react";
import { UploadSimple, X } from "@phosphor-icons/react";
import {
  formatPersonName,
  resolveInheritedFamilyName,
  type NewMemberPayload,
} from "@/lib/graph-utils";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getLocalizedFullName } from "@/lib/name-i18n";
import type {
  Gender,
  Member,
  RelationshipEdge,
  RelativeAttachmentRole,
} from "@/lib/types";

interface MemberFormModalProps {
  open: boolean;
  locale: Locale;
  mode: "add" | "edit";
  initialMember?: Member | null;
  currentParentId?: string;
  defaultAnchorId?: string;
  defaultRole?: RelativeAttachmentRole;
  activeDimensionId: string;
  activeDimensionName: string;
  availableAnchors: Member[];
  allMembers: Member[];
  edges: RelationshipEdge[];
  onClose: () => void;
  onSubmitAdd: (payload: NewMemberPayload) => void;
  onSubmitEdit: (
    memberId: string,
    updates: Partial<Omit<Member, "id" | "dimensionIds">>,
    newParentId?: string | null
  ) => void;
}

function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const size = 512;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const INPUT_CLASS =
  "rounded-xl border border-[#d1d5db] bg-white px-3.5 py-2.5 text-base text-[#111827] placeholder:text-[#6b7280] focus:border-[#14533c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c]/25 sm:py-2 sm:text-sm dark:border-[#32443d] dark:bg-[#101513] dark:text-[#f3f4f6] dark:placeholder:text-[#94a3b8] dark:focus:border-[#34d399]";

export function MemberFormModal({
  open,
  locale,
  mode,
  initialMember,
  currentParentId,
  defaultAnchorId,
  defaultRole,
  activeDimensionId,
  activeDimensionName,
  availableAnchors,
  allMembers,
  edges,
  onClose,
  onSubmitAdd,
  onSubmitEdit,
}: MemberFormModalProps) {
  const t = useMemo(() => getDictionary(locale), [locale]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [birthYear, setBirthYear] = useState("");
  const [isDeceased, setIsDeceased] = useState(false);
  const [deathYear, setDeathYear] = useState("");
  const [phone, setPhone] = useState("");
  const [job, setJob] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [anchorMemberId, setAnchorMemberId] = useState("");
  const [relationRole, setRelationRole] =
    useState<RelativeAttachmentRole>("child");
  const [lastNameManuallyEdited, setLastNameManuallyEdited] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Live helper: capitalize first character of each word while preserving trailing spaces as user types
  const capitalizeLiveInput = (val: string): string =>
    val.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());

  useEffect(() => {
    if (!open) return;
    setErrorMsg("");
    setLastNameManuallyEdited(false);
    if (mode === "edit" && initialMember) {
      setFirstName(initialMember.firstName);
      setLastName(initialMember.lastName);
      setGender(initialMember.gender);
      setBirthYear(initialMember.birthYear ? String(initialMember.birthYear) : "");
      setIsDeceased(Boolean(initialMember.isDeceased));
      setDeathYear(initialMember.deathYear ? String(initialMember.deathYear) : "");
      setPhone(initialMember.phone ?? "");
      setJob(initialMember.job ?? "");
      setCity(initialMember.city ?? "");
      setCountry(initialMember.country ?? "");
      setPhotoUrl(initialMember.photoUrl ?? "");
      setSelectedParentId(currentParentId ?? "");
    } else {
      const anchor =
        availableAnchors.find((m) => m.id === defaultAnchorId) ??
        availableAnchors[0];
      const initialRole = defaultRole ?? "child";
      const resolvedAnchorId = defaultAnchorId ?? anchor?.id ?? "";
      const inheritedLast = resolveInheritedFamilyName(
        { members: allMembers, edges },
        resolvedAnchorId || undefined,
        initialRole
      );
      setFirstName("");
      setLastName(inheritedLast);
      setGender("female");
      setBirthYear("");
      setIsDeceased(false);
      setDeathYear("");
      setPhone("");
      setJob("");
      setCity(anchor?.city ?? "");
      setCountry(anchor?.country ?? "");
      setPhotoUrl("");
      setAnchorMemberId(resolvedAnchorId);
      setRelationRole(initialRole);
    }
  }, [
    open,
    mode,
    initialMember,
    currentParentId,
    defaultAnchorId,
    defaultRole,
    availableAnchors,
    allMembers,
    edges,
  ]);

  // Automatically inherit family name (father's surname if adding child from mother!) whenever role or anchor changes
  useEffect(() => {
    if (!open || mode !== "add" || lastNameManuallyEdited) return;
    if (relationRole === "child" || relationRole === "sibling") {
      setLastName(
        resolveInheritedFamilyName(
          { members: allMembers, edges },
          anchorMemberId || undefined,
          relationRole
        )
      );
    } else if (relationRole === "spouse") {
      setLastName("");
    }
  }, [
    open,
    mode,
    relationRole,
    anchorMemberId,
    allMembers,
    edges,
    lastNameManuallyEdited,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setPhotoUrl(dataUrl);
      setErrorMsg("");
    } catch {
      setErrorMsg(t.errPhotoProcess);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setErrorMsg(t.errMissingFirstName);
      return;
    }

    const parsedBirth = birthYear.trim() ? Number(birthYear) : undefined;
    const parsedDeath =
      isDeceased && deathYear.trim() ? Number(deathYear) : undefined;

    if (
      parsedBirth !== undefined &&
      (Number.isNaN(parsedBirth) || parsedBirth < 1700 || parsedBirth > 2030)
    ) {
      setErrorMsg(t.errInvalidBirthYear);
      return;
    }

    const formattedFirst = formatPersonName(firstName);
    const formattedLast = formatPersonName(lastName);

    if (mode === "edit" && initialMember) {
      const parentChanged = selectedParentId !== (currentParentId ?? "");
      onSubmitEdit(
        initialMember.id,
        {
          firstName: formattedFirst,
          lastName: formattedLast,
          gender,
          birthYear: parsedBirth,
          isDeceased,
          deathYear: parsedDeath,
          phone: phone.trim() || undefined,
          job: job.trim() || undefined,
          city: city.trim() || undefined,
          country: country.trim() || undefined,
          photoUrl: photoUrl.trim() || undefined,
        },
        parentChanged ? selectedParentId || null : undefined
      );
    } else {
      onSubmitAdd({
        firstName: formattedFirst,
        lastName: formattedLast,
        gender,
        birthYear: parsedBirth,
        isDeceased,
        deathYear: parsedDeath,
        phone: phone.trim() || undefined,
        job: job.trim() || undefined,
        city: city.trim() || undefined,
        country: country.trim() || undefined,
        photoUrl: photoUrl.trim() || undefined,
        anchorMemberId: anchorMemberId || undefined,
        relationRole: anchorMemberId ? relationRole : undefined,
        dimensionId: activeDimensionId,
      });
    }
    onClose();
  };

  const parentCandidates =
    mode === "edit" && initialMember
      ? availableAnchors.filter((m) => m.id !== initialMember.id)
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-form-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#e5e7eb] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl sm:pb-0 dark:border-[#23302b] dark:bg-[#141b18]"
      >
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4 dark:border-[#23302b]">
          <div>
            <h2
              id="member-form-title"
              className="text-lg font-semibold text-[#111827] dark:text-[#f3f4f6]"
            >
              {mode === "edit" ? t.editMemberTitle : t.addMemberTitle}
            </h2>
            <p className="text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {mode === "edit"
                ? t.editMemberSubtitle
                : t.addMemberSubtitle(activeDimensionName)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="rounded-full p-2 text-[#4b5563] transition-colors hover:bg-[#f5f6f7] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:text-[#94a3b8] dark:hover:bg-[#1c2823] dark:hover:text-white"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-6"
        >
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#2a1215] dark:text-[#fca5a5]"
            >
              {errorMsg}
            </div>
          ) : null}

          {/* Add Mode: Attachment Relationship */}
          {mode === "add" && availableAnchors.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#b3d9ca] bg-[#ecf6f2]/60 p-4 sm:grid-cols-2 dark:border-[#285947] dark:bg-[#132a22]/60">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="form-relation-role"
                  className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
                >
                  {t.relationRoleLabel}
                </label>
                <select
                  id="form-relation-role"
                  name="relationRole"
                  value={relationRole}
                  onChange={(e) =>
                    setRelationRole(e.target.value as RelativeAttachmentRole)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="child">{t.roleChildOf}</option>
                  <option value="spouse">{t.roleSpouseOf}</option>
                  <option value="parent">{t.roleParentOf}</option>
                  <option value="sibling">{t.roleSiblingOf}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="form-anchor-member"
                  className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
                >
                  {t.connectedToLabel}
                </label>
                <select
                  id="form-anchor-member"
                  name="anchorMemberId"
                  value={anchorMemberId}
                  onChange={(e) => setAnchorMemberId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{t.standaloneOption}</option>
                  {availableAnchors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getLocalizedFullName(m, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          {/* Name */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-first-name"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.firstNameLabel}
              </label>
              <input
                id="form-first-name"
                name="firstName"
                type="text"
                autoCapitalize="words"
                autoComplete="off"
                required
                value={firstName}
                onChange={(e) => setFirstName(capitalizeLiveInput(e.target.value))}
                placeholder="…"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-last-name"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.lastNameLabel}
              </label>
              <input
                id="form-last-name"
                name="lastName"
                type="text"
                autoCapitalize="words"
                autoComplete="off"
                value={lastName}
                onChange={(e) => {
                  setLastNameManuallyEdited(true);
                  setLastName(capitalizeLiveInput(e.target.value));
                }}
                placeholder="…"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Gender, Birth Year, Deceased */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-gender"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.genderLabel}
              </label>
              <select
                id="form-gender"
                name="gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className={INPUT_CLASS}
              >
                <option value="female">{t.genderFemale}</option>
                <option value="male">{t.genderMale}</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-birth-year"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.birthYearLabel}
              </label>
              <input
                id="form-birth-year"
                name="birthYear"
                type="number"
                inputMode="numeric"
                min={1700}
                max={2030}
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="1985…"
                className={`tabular-nums ${INPUT_CLASS}`}
              />
            </div>

            <div className="flex flex-col justify-end gap-1.5">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#e5e7eb] px-3 py-2 text-xs font-medium text-[#111827] dark:border-[#32443d] dark:text-[#f3f4f6]">
                <input
                  type="checkbox"
                  checked={isDeceased}
                  onChange={(e) => setIsDeceased(e.target.checked)}
                  className="h-4 w-4 accent-[#14533c]"
                />
                <span>{t.lateDeceasedLabel}</span>
              </label>
            </div>
          </div>

          {isDeceased ? (
            <div className="flex flex-col gap-1.5 sm:w-1/2">
              <label
                htmlFor="form-death-year"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.passingYearLabel}
              </label>
              <input
                id="form-death-year"
                name="deathYear"
                type="number"
                inputMode="numeric"
                min={1700}
                max={2030}
                value={deathYear}
                onChange={(e) => setDeathYear(e.target.value)}
                placeholder="2018…"
                className={`tabular-nums ${INPUT_CLASS}`}
              />
            </div>
          ) : null}

          {/* Edit Mode: Reassign Parent (for easily placing any grandchild under the right uncle/aunt) */}
          {mode === "edit" && parentCandidates.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-parent-branch"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.parentBranchLabel}
              </label>
              <select
                id="form-parent-branch"
                name="parentId"
                value={selectedParentId}
                onChange={(e) => setSelectedParentId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{t.noParentOption}</option>
                {parentCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {getLocalizedFullName(m, locale)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* Job, Phone, City, Country */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-job"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.jobLabel}
              </label>
              <input
                id="form-job"
                name="job"
                type="text"
                autoComplete="off"
                value={job}
                onChange={(e) => setJob(e.target.value)}
                placeholder="…"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-phone"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.phoneLabel}
              </label>
              <input
                id="form-phone"
                name="phone"
                type="tel"
                dir="ltr"
                autoComplete="off"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+212 6…"
                className={`tabular-nums text-start ${INPUT_CLASS}`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-city"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.cityLabel}
              </label>
              <input
                id="form-city"
                name="city"
                type="text"
                autoComplete="off"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="…"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="form-country"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.countryLabel}
              </label>
              <input
                id="form-country"
                name="country"
                type="text"
                autoComplete="off"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="…"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Photo Upload or URL */}
          <div className="space-y-2 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 dark:border-[#23302b] dark:bg-[#0e1412]">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="form-photo-url"
                className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]"
              >
                {t.portraitPhotoLabel}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d1d5db] bg-white px-3 py-1 text-xs font-medium text-[#111827] transition-colors hover:border-[#14533c] hover:text-[#14533c] dark:border-[#32443d] dark:bg-[#141b18] dark:text-[#f3f4f6] dark:hover:border-[#34d399] dark:hover:text-[#6ee7b7]">
                <UploadSimple size={14} aria-hidden="true" />
                <span>{t.uploadPhoto}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Preview"
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#e5e7eb] object-cover dark:border-[#2c3c36]"
                />
              ) : null}
              <input
                id="form-photo-url"
                name="photoUrl"
                type="url"
                dir="ltr"
                spellCheck={false}
                autoComplete="off"
                value={photoUrl.startsWith("data:") ? "" : photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder={
                  photoUrl.startsWith("data:")
                    ? t.photoUploadedPlaceholder
                    : t.photoUrlPlaceholder
                }
                className={`w-full text-start ${INPUT_CLASS}`}
              />
              {photoUrl ? (
                <button
                  type="button"
                  onClick={() => setPhotoUrl("")}
                  className="shrink-0 text-xs font-medium text-[#6b7280] hover:text-[#c81e1e] dark:text-[#94a3b8] dark:hover:text-[#f87171]"
                >
                  {t.clearPhoto}
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#e5e7eb] pt-4 dark:border-[#23302b]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#d1d5db] bg-white px-5 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#f5f6f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] dark:border-[#32443d] dark:bg-[#141b18] dark:text-[#cbd5e1] dark:hover:bg-[#1c2823]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#14533c] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0e3d2c] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533c] focus-visible:ring-offset-2 dark:bg-[#1f7a58] dark:hover:bg-[#27946b]"
            >
              {mode === "edit" ? t.saveProfile : t.saveMember}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import { ViewTransition } from "react";
import type { Locale } from "@/lib/i18n";
import { getLocalizedFullName, getLocalizedInitials } from "@/lib/name-i18n";
import type { Member } from "@/lib/types";

interface MemberAvatarProps {
  member: Pick<Member, "id" | "firstName" | "lastName" | "photoUrl" | "gender">;
  locale?: Locale;
  size?: "sm" | "md" | "lg" | "xl";
  sharedTransitionName?: string;
  priority?: boolean;
}

const SIZE_MAP = {
  sm: { px: 36, cls: "h-9 w-9 text-xs rounded-xl" },
  md: { px: 48, cls: "h-12 w-12 text-sm rounded-xl" },
  lg: { px: 64, cls: "h-16 w-16 text-base rounded-2xl" },
  xl: { px: 88, cls: "h-[88px] w-[88px] text-xl rounded-2xl" },
} as const;

export function MemberAvatar({
  member,
  locale = "en",
  size = "md",
  sharedTransitionName,
  priority = false,
}: MemberAvatarProps) {
  const { px, cls } = SIZE_MAP[size];
  const fullName = getLocalizedFullName(member, locale);
  const initials = getLocalizedInitials(member, locale);

  const inner = member.photoUrl ? (
    <img
      src={member.photoUrl}
      alt={fullName}
      width={px}
      height={px}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      className={`${cls} shrink-0 border border-[#e5e7eb] bg-[#eef0f2] object-cover dark:border-[#24322d] dark:bg-[#192320]`}
    />
  ) : (
    <div
      aria-hidden="true"
      className={`${cls} flex shrink-0 items-center justify-center border border-[#d5e7df] bg-[#ecf6f2] font-semibold tracking-tight text-[#14533c] dark:border-[#285947] dark:bg-[#132a22] dark:text-[#6ee7b7]`}
    >
      {initials}
    </div>
  );

  if (sharedTransitionName) {
    return (
      <ViewTransition name={sharedTransitionName} share="member-morph" default="none">
        {inner}
      </ViewTransition>
    );
  }

  return inner;
}

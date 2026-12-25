import { GRAPH_SCHEMA_VERSION, SEED_FAMILY_GRAPH, STORAGE_KEY } from "./seed-data";
import type {
  FamilyDimension,
  FamilyGraphState,
  Gender,
  Member,
  RelationshipEdge,
  RelativeAttachmentRole,
} from "./types";

const CURRENT_YEAR = 2026;
export const SELF_STORAGE_KEY = "kinatlas_self_member_v2";

export function loadSelfMemberId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(SELF_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveSelfMemberId(memberId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (memberId) {
      window.localStorage.setItem(SELF_STORAGE_KEY, memberId);
    } else {
      window.localStorage.removeItem(SELF_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function applySelfMemberFlag(
  graph: FamilyGraphState,
  selfMemberId: string | null
): FamilyGraphState {
  const validSelf =
    selfMemberId && graph.members.some((m) => m.id === selfMemberId)
      ? selfMemberId
      : null;
  return {
    ...graph,
    members: graph.members.map((m) => ({
      ...m,
      isSelf: validSelf !== null && m.id === validSelf,
    })),
  };
}

export function formatPersonName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .map((word) =>
      word
        .split("-")
        .map((part) =>
          part ? part.charAt(0).toUpperCase() + part.slice(1) : ""
        )
        .join("-")
    )
    .join(" ");
}

export function getMemberFullName(
  member: Pick<Member, "firstName" | "lastName">
): string {
  return `${member.firstName} ${member.lastName}`.trim();
}

export function getMemberInitials(
  member: Pick<Member, "firstName" | "lastName">
): string {
  const parts = getMemberFullName(member).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const second = parts[parts.length - 1];
  // If second part is a number like "Uncle 7" or "Grandchild 14", show "U7" / "G14"
  if (/^\d+$/.test(second)) {
    return `${parts[0].charAt(0).toUpperCase()}${second}`;
  }
  return `${parts[0].charAt(0).toUpperCase()}${second.charAt(0).toUpperCase()}`;
}

export function getMemberAgeLabel(
  member: Pick<Member, "birthYear" | "deathYear" | "isDeceased">,
  opts?: {
    ageUnlisted?: string;
    yearsShort?: (n: number) => string;
    bornPrefix?: (y: number) => string;
    deceasedShort?: string;
  }
): string {
  const unlisted = opts?.ageUnlisted ?? "Age unlisted";
  const fmtYears = opts?.yearsShort ?? ((n: number) => `${n} yrs`);
  const fmtBorn = opts?.bornPrefix ?? ((y: number) => `b. ${y}`);

  if (!member.birthYear) {
    return member.isDeceased ? (opts?.deceasedShort ?? "Deceased") : unlisted;
  }
  if (member.isDeceased) {
    if (member.deathYear) {
      const lived = Math.max(0, member.deathYear - member.birthYear);
      return `${member.birthYear}–${member.deathYear} (${fmtYears(lived)})`;
    }
    return fmtBorn(member.birthYear);
  }
  const age = Math.max(0, CURRENT_YEAR - member.birthYear);
  return fmtYears(age);
}

export function getMemberLocation(
  member: Pick<Member, "city" | "country">
): string {
  const parts = [member.city?.trim(), member.country?.trim()].filter(Boolean);
  return parts.join(", ");
}

export function loadGraphFromStorage(): FamilyGraphState {
  if (typeof window === "undefined") return SEED_FAMILY_GRAPH;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_FAMILY_GRAPH;
    const parsed = JSON.parse(raw) as FamilyGraphState;
    if (
      !parsed ||
      parsed.version !== GRAPH_SCHEMA_VERSION ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.edges) ||
      !Array.isArray(parsed.dimensions) ||
      parsed.dimensions.length === 0
    ) {
      return SEED_FAMILY_GRAPH;
    }
    return parsed;
  } catch {
    return SEED_FAMILY_GRAPH;
  }
}

export function saveGraphToStorage(state: FamilyGraphState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export interface NewMemberPayload {
  firstName: string;
  lastName: string;
  gender: Gender;
  birthYear?: number;
  deathYear?: number;
  isDeceased?: boolean;
  phone?: string;
  job?: string;
  city?: string;
  country?: string;
  photoUrl?: string;
  anchorMemberId?: string;
  relationRole?: RelativeAttachmentRole;
  dimensionId: string;
}

/**
 * Resolves the inherited family name for a child or sibling of `anchorMemberId`.
 * Rule:
 * - For a child added from the mother (`gender === "female"`), inherit the father's
 *   (her spouse's) family name when a spouse with a last name is linked.
 * - Otherwise inherit the anchor member's family name.
 */
export function resolveInheritedFamilyName(
  state: Pick<FamilyGraphState, "members" | "edges">,
  anchorMemberId: string | undefined,
  role: RelativeAttachmentRole | undefined
): string {
  if (!anchorMemberId || (role !== "child" && role !== "sibling")) return "";
  const anchor = state.members.find((m) => m.id === anchorMemberId);
  if (!anchor) return "";

  if (role === "child" && anchor.gender === "female") {
    const spouseIds = state.edges
      .filter(
        (e) =>
          e.type === "spouse" &&
          (e.from === anchorMemberId || e.to === anchorMemberId)
      )
      .map((e) => (e.from === anchorMemberId ? e.to : e.from));

    const spouses = spouseIds
      .map((id) => state.members.find((m) => m.id === id))
      .filter((m): m is Member => Boolean(m));

    // Prefer male spouse (father) with a non-empty last name
    const father =
      spouses.find((s) => s.gender === "male" && s.lastName.trim()) ??
      spouses.find((s) => s.lastName.trim());

    if (father?.lastName.trim()) {
      return formatPersonName(father.lastName);
    }
  }

  return formatPersonName(anchor.lastName ?? "");
}

export function addMemberToGraph(
  state: FamilyGraphState,
  payload: NewMemberPayload
): { nextState: FamilyGraphState; createdMember: Member } {
  const newId = generateId("m");
  const inheritedLastName =
    (payload.relationRole === "child" || payload.relationRole === "sibling") &&
    !payload.lastName.trim()
      ? resolveInheritedFamilyName(
          state,
          payload.anchorMemberId,
          payload.relationRole
        )
      : "";

  const resolvedLastName = inheritedLastName || payload.lastName;

  const newMember: Member = {
    id: newId,
    firstName: formatPersonName(payload.firstName),
    lastName: formatPersonName(resolvedLastName),
    gender: payload.gender,
    birthYear: payload.birthYear,
    deathYear: payload.isDeceased ? payload.deathYear : undefined,
    isDeceased: Boolean(payload.isDeceased),
    phone: payload.phone?.trim() || undefined,
    job: payload.job?.trim() || undefined,
    city: payload.city?.trim() || undefined,
    country: payload.country?.trim() || undefined,
    photoUrl: payload.photoUrl?.trim() || undefined,
    dimensionIds: [payload.dimensionId],
  };

  const nextEdges: RelationshipEdge[] = [...state.edges];
  let nextDimensions: FamilyDimension[] = [...state.dimensions];
  const anchorId = payload.anchorMemberId;
  const role = payload.relationRole;

  if (anchorId && role) {
    if (role === "child") {
      nextEdges.push({
        id: generateId("e"),
        type: "parent-child",
        from: anchorId,
        to: newId,
      });
      const spouseEdge = state.edges.find(
        (e) => e.type === "spouse" && (e.from === anchorId || e.to === anchorId)
      );
      if (spouseEdge) {
        const spouseId =
          spouseEdge.from === anchorId ? spouseEdge.to : spouseEdge.from;
        const spouseMember = state.members.find((m) => m.id === spouseId);
        if (spouseMember?.dimensionIds.includes(payload.dimensionId)) {
          nextEdges.push({
            id: generateId("e"),
            type: "parent-child",
            from: spouseId,
            to: newId,
          });
        }
      }
    } else if (role === "spouse") {
      nextEdges.push({
        id: generateId("e"),
        type: "spouse",
        from: anchorId,
        to: newId,
      });
      nextDimensions = nextDimensions.map((dim) => {
        if (
          dim.id === payload.dimensionId &&
          dim.rootMemberIds.includes(anchorId) &&
          !dim.rootMemberIds.includes(newId)
        ) {
          return {
            ...dim,
            rootMemberIds: [...dim.rootMemberIds, newId],
          };
        }
        return dim;
      });
    } else if (role === "parent") {
      nextEdges.push({
        id: generateId("e"),
        type: "parent-child",
        from: newId,
        to: anchorId,
      });
      const existingParents = state.edges
        .filter((e) => e.type === "parent-child" && e.to === anchorId)
        .map((e) => e.from);
      if (existingParents.length === 1) {
        const otherParentId = existingParents[0];
        const alreadySpouses = state.edges.some(
          (e) =>
            e.type === "spouse" &&
            ((e.from === otherParentId && e.to === newId) ||
              (e.to === otherParentId && e.from === newId))
        );
        if (!alreadySpouses) {
          nextEdges.push({
            id: generateId("e"),
            type: "spouse",
            from: otherParentId,
            to: newId,
          });
        }
      }
      nextDimensions = nextDimensions.map((dim) => {
        if (
          dim.id === payload.dimensionId &&
          dim.rootMemberIds.includes(anchorId)
        ) {
          const withoutAnchor = dim.rootMemberIds.filter(
            (id) => id !== anchorId
          );
          return {
            ...dim,
            rootMemberIds: [
              newId,
              ...withoutAnchor.filter((id) => existingParents.includes(id)),
            ],
          };
        }
        return dim;
      });
    } else if (role === "sibling") {
      const parentEdges = state.edges.filter(
        (e) => e.type === "parent-child" && e.to === anchorId
      );
      if (parentEdges.length > 0) {
        for (const pe of parentEdges) {
          nextEdges.push({
            id: generateId("e"),
            type: "parent-child",
            from: pe.from,
            to: newId,
          });
        }
      } else {
        nextDimensions = nextDimensions.map((dim) =>
          dim.id === payload.dimensionId
            ? { ...dim, rootMemberIds: [...dim.rootMemberIds, newId] }
            : dim
        );
      }
    }
  } else {
    nextDimensions = nextDimensions.map((dim) =>
      dim.id === payload.dimensionId
        ? { ...dim, rootMemberIds: [...dim.rootMemberIds, newId] }
        : dim
    );
  }

  return {
    createdMember: newMember,
    nextState: {
      ...state,
      members: [...state.members, newMember],
      edges: nextEdges,
      dimensions: nextDimensions,
    },
  };
}

export function updateMemberInGraph(
  state: FamilyGraphState,
  memberId: string,
  updates: Partial<Omit<Member, "id" | "dimensionIds">>,
  newParentId?: string | null
): FamilyGraphState {
  let nextEdges = state.edges;

  // Optional parent reassignment (super helpful for assigning grandchildren to the right uncle/aunt)
  if (newParentId !== undefined) {
    const withoutOldParents = state.edges.filter(
      (e) => !(e.type === "parent-child" && e.to === memberId)
    );
    if (newParentId && newParentId !== memberId) {
      const added: RelationshipEdge[] = [
        {
          id: generateId("e"),
          type: "parent-child",
          from: newParentId,
          to: memberId,
        },
      ];
      // Also attach new parent's spouse if they share the same dimension
      const spouseEdge = withoutOldParents.find(
        (e) =>
          e.type === "spouse" &&
          (e.from === newParentId || e.to === newParentId)
      );
      if (spouseEdge) {
        const spouseId =
          spouseEdge.from === newParentId ? spouseEdge.to : spouseEdge.from;
        added.push({
          id: generateId("e"),
          type: "parent-child",
          from: spouseId,
          to: memberId,
        });
      }
      nextEdges = [...withoutOldParents, ...added];
    } else {
      nextEdges = withoutOldParents;
    }
  }

  const normalizedUpdates: Partial<Omit<Member, "id" | "dimensionIds">> = {
    ...updates,
    ...(updates.firstName !== undefined
      ? { firstName: formatPersonName(updates.firstName) }
      : {}),
    ...(updates.lastName !== undefined
      ? { lastName: formatPersonName(updates.lastName) }
      : {}),
  };

  return {
    ...state,
    edges: nextEdges,
    members: state.members.map((m) =>
      m.id === memberId ? { ...m, ...normalizedUpdates } : m
    ),
  };
}

export function deleteMemberFromGraph(
  state: FamilyGraphState,
  memberId: string
): FamilyGraphState {
  const remainingMembers = state.members.filter((m) => m.id !== memberId);
  const remainingEdges = state.edges.filter(
    (e) => e.from !== memberId && e.to !== memberId
  );
  const updatedDimensions = state.dimensions.map((d) => ({
    ...d,
    rootMemberIds: d.rootMemberIds.filter((id) => id !== memberId),
  }));

  return {
    ...state,
    members: remainingMembers,
    edges: remainingEdges,
    dimensions: updatedDimensions,
  };
}

export function createDimensionFromMember(
  state: FamilyGraphState,
  bridgeMemberId: string,
  dimensionName: string,
  subtitle?: string
): { nextState: FamilyGraphState; dimension: FamilyDimension } {
  const bridgeMember = state.members.find((m) => m.id === bridgeMemberId);
  const newDimId = generateId("dim");

  const parentIds = state.edges
    .filter((e) => e.type === "parent-child" && e.to === bridgeMemberId)
    .map((e) => e.from);

  const rootIds = parentIds.length > 0 ? parentIds : [bridgeMemberId];
  const involvedIds = new Set<string>([bridgeMemberId, ...parentIds]);

  const newDimension: FamilyDimension = {
    id: newDimId,
    name:
      dimensionName.trim() ||
      `${bridgeMember?.lastName || bridgeMember?.firstName || "New"} Family`,
    subtitle:
      subtitle?.trim() ||
      `Entered through ${bridgeMember ? getMemberFullName(bridgeMember) : "family bridge"}`,
    rootMemberIds: rootIds,
    bridgeMemberId,
    parentDimensionId: state.activeDimensionId,
  };

  const nextMembers = state.members.map((m) =>
    involvedIds.has(m.id) && !m.dimensionIds.includes(newDimId)
      ? { ...m, dimensionIds: [...m.dimensionIds, newDimId] }
      : m
  );

  return {
    dimension: newDimension,
    nextState: {
      ...state,
      members: nextMembers,
      dimensions: [...state.dimensions, newDimension],
      activeDimensionId: newDimId,
    },
  };
}

export function setMemberAsSelf(
  state: FamilyGraphState,
  memberId: string
): FamilyGraphState {
  return {
    ...state,
    members: state.members.map((m) => ({
      ...m,
      isSelf: m.id === memberId,
    })),
  };
}

export function getDirectRelatives(
  state: FamilyGraphState,
  memberId: string
): {
  parents: Member[];
  spouses: Member[];
  children: Member[];
  siblings: Member[];
} {
  const memberMap = new Map<string, Member>();
  for (const m of state.members) memberMap.set(m.id, m);

  const parentIds = new Set<string>();
  const spouseIds = new Set<string>();
  const childIds = new Set<string>();

  for (const e of state.edges) {
    if (e.type === "parent-child") {
      if (e.to === memberId) parentIds.add(e.from);
      if (e.from === memberId) childIds.add(e.to);
    } else if (e.type === "spouse") {
      if (e.from === memberId) spouseIds.add(e.to);
      if (e.to === memberId) spouseIds.add(e.from);
    }
  }

  const siblingIds = new Set<string>();
  for (const pId of parentIds) {
    for (const e of state.edges) {
      if (e.type === "parent-child" && e.from === pId && e.to !== memberId) {
        siblingIds.add(e.to);
      }
    }
  }

  const resolve = (ids: Set<string>) =>
    Array.from(ids)
      .map((id) => memberMap.get(id))
      .filter((m): m is Member => Boolean(m));

  return {
    parents: resolve(parentIds),
    spouses: resolve(spouseIds),
    children: resolve(childIds),
    siblings: resolve(siblingIds),
  };
}

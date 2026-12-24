export type Gender = "male" | "female" | "other";

export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  photoUrl?: string;
  birthYear?: number;
  deathYear?: number;
  isDeceased?: boolean;
  phone?: string;
  job?: string;
  city?: string;
  country?: string;
  isSelf?: boolean;
  dimensionIds: string[];
}

export type EdgeType = "parent-child" | "spouse";

export interface RelationshipEdge {
  id: string;
  type: EdgeType;
  from: string; // parent ID (for parent-child) or partner A (for spouse)
  to: string; // child ID (for parent-child) or partner B (for spouse)
}

export interface FamilyDimension {
  id: string;
  name: string;
  subtitle: string;
  rootMemberIds: string[];
  bridgeMemberId?: string;
  parentDimensionId?: string;
}

export interface FamilyGraphState {
  version: number;
  members: Member[];
  edges: RelationshipEdge[];
  dimensions: FamilyDimension[];
  activeDimensionId: string;
}

export type RelativeAttachmentRole = "child" | "parent" | "spouse" | "sibling";

export interface KinshipHop {
  fromId: string;
  toId: string;
  stepType: "up" | "down" | "spouse";
  label: string;
}

export interface KinshipResult {
  found: boolean;
  fromId: string;
  toId: string;
  title: string;
  explanation: string;
  shortChain: string;
  degreeLabel: string;
  isBloodRelation: boolean;
  crossesDimensions: boolean;
  pathMemberIds: string[];
  hops: KinshipHop[];
}

import type { FamilyGraphState, Member, RelationshipEdge } from "./types";

export const STORAGE_KEY = "kinatlas_family_graph_v2";
export const GRAPH_SCHEMA_VERSION = 2;

function buildUserFamilySeed(): FamilyGraphState {
  const dimId = "dim-family";
  const members: Member[] = [
    // Generation 1: Grandparents (2)
    {
      id: "m-gp-1",
      firstName: "Grandfather",
      lastName: "",
      gender: "male",
      dimensionIds: [dimId],
    },
    {
      id: "m-gp-2",
      firstName: "Grandmother",
      lastName: "",
      gender: "female",
      dimensionIds: [dimId],
    },
  ];

  const edges: RelationshipEdge[] = [
    { id: "e-gp-spouse", type: "spouse", from: "m-gp-1", to: "m-gp-2" },
  ];

  // Generation 2: 8 Uncles (2 deceased: Uncle 7, Uncle 8) + 2 Aunts (1 deceased: Aunt 2)
  const gen2Spec: Array<{
    id: string;
    firstName: string;
    gender: "male" | "female";
    isDeceased: boolean;
    childCount: number;
  }> = [
    { id: "m-u-1", firstName: "Uncle 1", gender: "male", isDeceased: false, childCount: 3 },
    { id: "m-u-2", firstName: "Uncle 2", gender: "male", isDeceased: false, childCount: 3 },
    { id: "m-u-3", firstName: "Uncle 3", gender: "male", isDeceased: false, childCount: 2 },
    { id: "m-u-4", firstName: "Uncle 4", gender: "male", isDeceased: false, childCount: 2 },
    { id: "m-u-5", firstName: "Uncle 5", gender: "male", isDeceased: false, childCount: 2 },
    { id: "m-u-6", firstName: "Uncle 6", gender: "male", isDeceased: false, childCount: 2 },
    { id: "m-u-7", firstName: "Uncle 7", gender: "male", isDeceased: true, childCount: 2 },
    { id: "m-u-8", firstName: "Uncle 8", gender: "male", isDeceased: true, childCount: 2 },
    { id: "m-a-1", firstName: "Aunt 1", gender: "female", isDeceased: false, childCount: 2 },
    { id: "m-a-2", firstName: "Aunt 2", gender: "female", isDeceased: true, childCount: 2 },
  ];

  let grandchildIdx = 1;
  for (const parent of gen2Spec) {
    members.push({
      id: parent.id,
      firstName: parent.firstName,
      lastName: "",
      gender: parent.gender,
      isDeceased: parent.isDeceased,
      dimensionIds: [dimId],
    });
    edges.push(
      { id: `e-gp1-${parent.id}`, type: "parent-child", from: "m-gp-1", to: parent.id },
      { id: `e-gp2-${parent.id}`, type: "parent-child", from: "m-gp-2", to: parent.id }
    );

    // Generation 3: 22 Grandchildren distributed across the 10 uncles & aunts (3+3+2*8 = 22)
    for (let c = 0; c < parent.childCount; c++) {
      const gcId = `m-gc-${grandchildIdx}`;
      members.push({
        id: gcId,
        firstName: `Grandchild ${grandchildIdx}`,
        lastName: "",
        gender: grandchildIdx % 2 === 1 ? "male" : "female",
        isSelf: grandchildIdx === 1,
        dimensionIds: [dimId],
      });
      edges.push({
        id: `e-${parent.id}-${gcId}`,
        type: "parent-child",
        from: parent.id,
        to: gcId,
      });
      grandchildIdx += 1;
    }
  }

  return {
    version: GRAPH_SCHEMA_VERSION,
    activeDimensionId: dimId,
    dimensions: [
      {
        id: dimId,
        name: "My Family",
        subtitle: "Grandparents, 8 Uncles, 2 Aunts & 22 Grandchildren",
        rootMemberIds: ["m-gp-1", "m-gp-2"],
      },
    ],
    members,
    edges,
  };
}

export const SEED_FAMILY_GRAPH: FamilyGraphState = buildUserFamilySeed();

export function createBlankFamilyGraph(founderName?: string): FamilyGraphState {
  const parts = (founderName?.trim() || "Grandfather").split(/\s+/);
  const firstName = parts[0] || "Grandfather";
  const lastName = parts.slice(1).join(" ");
  const rootId = "m-root-1";
  return {
    version: GRAPH_SCHEMA_VERSION,
    activeDimensionId: "dim-main",
    dimensions: [
      {
        id: "dim-main",
        name: lastName ? `${lastName} Family` : "My Family",
        subtitle: "Generation 1",
        rootMemberIds: [rootId],
      },
    ],
    members: [
      {
        id: rootId,
        firstName,
        lastName,
        gender: "male",
        isSelf: true,
        dimensionIds: ["dim-main"],
      },
    ],
    edges: [],
  };
}

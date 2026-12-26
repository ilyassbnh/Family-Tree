import type {
  FamilyDimension,
  FamilyGraphState,
  Member,
} from "./types";

export const NODE_WIDTH = 228;
export const NODE_HEIGHT = 112;
export const SPOUSE_GAP = 28;
export const SIBLING_GAP = 28;
export const LEVEL_GAP = 100;
export const CANVAS_PAD_X = 80;
export const CANVAS_PAD_Y = 56;

export interface PositionedNode {
  member: Member;
  x: number;
  y: number;
  width: number;
  height: number;
  generationIndex: number;
  isBridgeOut: boolean;
  linkedDimensions: FamilyDimension[];
  childCount: number;
  isCollapsed: boolean;
}

export interface SpouseConnector {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  isCrossUnit?: boolean;
  pathD?: string;
}

export interface ParentChildConnector {
  id: string;
  parentIds: string[];
  childId: string;
  pathD: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface GenerationBand {
  generationIndex: number;
  label: string;
  y: number;
  memberCount: number;
}

export interface TreeLayoutResult {
  nodes: PositionedNode[];
  spouseConnectors: SpouseConnector[];
  parentChildConnectors: ParentChildConnector[];
  generations: GenerationBand[];
  width: number;
  height: number;
}

interface InternalUnit {
  id: string;
  members: Member[];
  children: InternalUnit[];
  totalDirectChildren: number;
  isCollapsed: boolean;
  ownWidth: number;
  subtreeWidth: number;
  generationIndex: number;
  x: number;
  y: number;
}

function buildRoundedConnectorPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const midY = Math.round((y1 + y2) / 2);
  if (Math.abs(x1 - x2) < 2) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const dx = x2 - x1;
  const r = Math.min(
    14,
    Math.abs(dx) / 2,
    Math.abs(midY - y1),
    Math.abs(y2 - midY)
  );
  const dir = dx > 0 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${midY - r}`,
    `Q ${x1} ${midY} ${x1 + dir * r} ${midY}`,
    `L ${x2 - dir * r} ${midY}`,
    `Q ${x2} ${midY} ${x2} ${midY + r}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

export function computeDimensionTreeLayout(
  state: FamilyGraphState,
  dimensionId: string,
  collapsedIds: Set<string> = new Set()
): TreeLayoutResult {
  const dimension =
    state.dimensions.find((d) => d.id === dimensionId) ?? state.dimensions[0];

  if (!dimension) {
    return {
      nodes: [],
      spouseConnectors: [],
      parentChildConnectors: [],
      generations: [],
      width: 800,
      height: 500,
    };
  }

  const dimMembers = state.members.filter((m) =>
    m.dimensionIds.includes(dimension.id)
  );
  const dimMemberSet = new Set(dimMembers.map((m) => m.id));
  const memberMap = new Map<string, Member>();
  const memberOrderMap = new Map<string, number>();
  dimMembers.forEach((m, index) => {
    memberMap.set(m.id, m);
    memberOrderMap.set(m.id, index);
  });

  const spousesMap = new Map<string, string[]>();
  const childrenMap = new Map<string, string[]>();
  const parentsMap = new Map<string, string[]>();

  const pushUnique = (map: Map<string, string[]>, key: string, val: string) => {
    const arr = map.get(key);
    if (!arr) {
      map.set(key, [val]);
    } else if (!arr.includes(val)) {
      arr.push(val);
    }
  };

  for (const edge of state.edges) {
    if (!dimMemberSet.has(edge.from) || !dimMemberSet.has(edge.to)) continue;
    if (edge.type === "spouse") {
      pushUnique(spousesMap, edge.from, edge.to);
      pushUnique(spousesMap, edge.to, edge.from);
    } else {
      pushUnique(childrenMap, edge.from, edge.to);
      pushUnique(parentsMap, edge.to, edge.from);
    }
  }

  const placed = new Set<string>();

  // Helper to mark all descendants of a collapsed unit as skipped so they don't show up as orphans
  function markSubtreeHidden(rootId: string) {
    const stack = [rootId];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (placed.has(curr)) continue;
      placed.add(curr);
      for (const spId of spousesMap.get(curr) ?? []) {
        if (!placed.has(spId)) {
          placed.add(spId);
        }
      }
      for (const cId of childrenMap.get(curr) ?? []) {
        if (!placed.has(cId)) stack.push(cId);
      }
    }
  }

  function buildUnit(primaryId: string, depth: number): InternalUnit | null {
    if (placed.has(primaryId)) return null;
    const primary = memberMap.get(primaryId);
    if (!primary) return null;

    placed.add(primaryId);
    const unitMembers: Member[] = [primary];

    // ALWAYS keep spouses side-by-side in the same couple unit, even if the spouse
    // also has their own parents recorded in this dimension!
    const spouseIds = spousesMap.get(primaryId) ?? [];
    for (const spId of spouseIds) {
      if (!placed.has(spId)) {
        const sp = memberMap.get(spId);
        if (sp) {
          placed.add(spId);
          unitMembers.push(sp);
        }
      }
    }

    const childIdSet = new Set<string>();
    for (const m of unitMembers) {
      for (const cId of childrenMap.get(m.id) ?? []) {
        if (!placed.has(cId)) {
          childIdSet.add(cId);
        }
      }
    }

    const sortedChildIds = Array.from(childIdSet).sort((a, b) => {
      const ma = memberMap.get(a);
      const mb = memberMap.get(b);
      if (ma?.birthYear && mb?.birthYear && ma.birthYear !== mb.birthYear) {
        return ma.birthYear - mb.birthYear;
      }
      return (memberOrderMap.get(a) ?? 0) - (memberOrderMap.get(b) ?? 0);
    });

    const isUnitCollapsed =
      sortedChildIds.length > 0 &&
      unitMembers.some((m) => collapsedIds.has(m.id));

    const childUnits: InternalUnit[] = [];
    if (isUnitCollapsed) {
      for (const cId of sortedChildIds) {
        markSubtreeHidden(cId);
      }
    } else {
      for (const cId of sortedChildIds) {
        const cu = buildUnit(cId, depth + 1);
        if (cu) childUnits.push(cu);
      }
    }

    const ownWidth =
      unitMembers.length * NODE_WIDTH +
      Math.max(0, unitMembers.length - 1) * SPOUSE_GAP;

    const childrenTotalWidth =
      childUnits.length > 0
        ? childUnits.reduce((sum, c) => sum + c.subtreeWidth, 0) +
          (childUnits.length - 1) * SIBLING_GAP
        : 0;

    return {
      id: unitMembers.map((m) => m.id).join("+"),
      members: unitMembers,
      children: childUnits,
      totalDirectChildren: sortedChildIds.length,
      isCollapsed: isUnitCollapsed,
      ownWidth,
      subtreeWidth: Math.max(ownWidth, childrenTotalWidth),
      generationIndex: depth,
      x: 0,
      y: 0,
    };
  }

  // Primary root units come from dimension.rootMemberIds first (or first unparented member)
  const primaryRootUnits: InternalUnit[] = [];
  for (const rId of dimension.rootMemberIds) {
    const unit = buildUnit(rId, 0);
    if (unit) primaryRootUnits.push(unit);
  }
  if (primaryRootUnits.length === 0) {
    const firstRoot =
      dimMembers.find((m) => (parentsMap.get(m.id) ?? []).length === 0) ??
      dimMembers[0];
    if (firstRoot) {
      const unit = buildUnit(firstRoot.id, 0);
      if (unit) primaryRootUnits.push(unit);
    }
  }

  const nodes: PositionedNode[] = [];
  const nodePosMap = new Map<string, PositionedNode>();
  const spouseConnectors: SpouseConnector[] = [];
  const parentChildConnectors: ParentChildConnector[] = [];
  const emittedParentChildPairs = new Set<string>();

  const otherDimensionsByMember = new Map<string, FamilyDimension[]>();
  for (const m of dimMembers) {
    const others = state.dimensions.filter(
      (d) => d.id !== dimension.id && m.dimensionIds.includes(d.id)
    );
    otherDimensionsByMember.set(m.id, others);
  }

  // Track horizontal intervals occupied per generation row so married-in parents
  // can tuck cleanly directly above their spouse without overlapping any card.
  const occupiedByGen = new Map<number, Array<{ left: number; right: number }>>();

  const markIntervalOccupied = (gen: number, left: number, right: number) => {
    const list = occupiedByGen.get(gen) ?? [];
    list.push({ left, right });
    occupiedByGen.set(gen, list);
  };

  const intervalOverlaps = (gen: number, left: number, right: number): boolean => {
    const list = occupiedByGen.get(gen);
    if (!list) return false;
    for (const span of list) {
      if (left < span.right + SIBLING_GAP && right > span.left - SIBLING_GAP) {
        return true;
      }
    }
    return false;
  };

  // Find the closest collision-free X position on a generation row to `desiredX`
  const findNearestFreeX = (
    gen: number,
    width: number,
    desiredX: number
  ): number => {
    if (!intervalOverlaps(gen, desiredX, desiredX + width)) {
      return Math.round(desiredX);
    }
    const list = occupiedByGen.get(gen) ?? [];
    const candidates: number[] = [];
    for (const span of list) {
      candidates.push(span.right + SIBLING_GAP);
      candidates.push(span.left - SIBLING_GAP - width);
    }
    candidates.sort(
      (a, b) => Math.abs(a - desiredX) - Math.abs(b - desiredX)
    );
    for (const cand of candidates) {
      if (!intervalOverlaps(gen, cand, cand + width)) {
        return Math.round(cand);
      }
    }
    const maxRight = list.reduce((m, s) => Math.max(m, s.right), CANVAS_PAD_X);
    return Math.round(maxRight + SIBLING_GAP);
  };

  function emitUnitNodesAndSpouses(
    unit: InternalUnit,
    unitStartX: number,
    genIndex: number
  ) {
    const unitY = CANVAS_PAD_Y + genIndex * (NODE_HEIGHT + LEVEL_GAP);
    unit.x = unitStartX;
    unit.y = unitY;
    unit.generationIndex = genIndex;

    unit.members.forEach((member, idx) => {
      const nx = unitStartX + idx * (NODE_WIDTH + SPOUSE_GAP);
      const linked = otherDimensionsByMember.get(member.id) ?? [];
      const pos: PositionedNode = {
        member,
        x: nx,
        y: unitY,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        generationIndex: genIndex,
        isBridgeOut: linked.length > 0,
        linkedDimensions: linked,
        childCount: idx === 0 ? unit.totalDirectChildren : 0,
        isCollapsed: idx === 0 ? unit.isCollapsed : false,
      };
      nodes.push(pos);
      nodePosMap.set(member.id, pos);
      markIntervalOccupied(genIndex, nx, nx + NODE_WIDTH);
    });

    for (let i = 0; i < unit.members.length - 1; i++) {
      const leftMember = unit.members[i];
      const rightMember = unit.members[i + 1];
      const leftPos = nodePosMap.get(leftMember.id)!;
      const rightPos = nodePosMap.get(rightMember.id)!;
      const x1 = leftPos.x + leftPos.width;
      const y1 = Math.round(leftPos.y + leftPos.height / 2);
      const x2 = rightPos.x;
      const y2 = y1;
      spouseConnectors.push({
        id: `sp-${leftMember.id}-${rightMember.id}`,
        fromId: leftMember.id,
        toId: rightMember.id,
        x1,
        y1,
        x2,
        y2,
        midX: Math.round((x1 + x2) / 2),
        midY: y1,
      });
    }
  }

  function assignPositions(unit: InternalUnit, leftX: number) {
    const unitCenterX = leftX + unit.subtreeWidth / 2;
    const unitStartX = Math.round(unitCenterX - unit.ownWidth / 2);

    emitUnitNodesAndSpouses(unit, unitStartX, unit.generationIndex);

    if (unit.children.length > 0) {
      const childrenTotalWidth =
        unit.children.reduce((sum, c) => sum + c.subtreeWidth, 0) +
        (unit.children.length - 1) * SIBLING_GAP;
      let cursorX = unitCenterX - childrenTotalWidth / 2;

      const parentAnchorX =
        unit.members.length >= 2
          ? Math.round(unitStartX + NODE_WIDTH + SPOUSE_GAP / 2)
          : Math.round(unitStartX + NODE_WIDTH / 2);
      const parentAnchorY =
        unit.members.length >= 2
          ? Math.round(unit.y + NODE_HEIGHT / 2)
          : unit.y + NODE_HEIGHT;

      for (const childUnit of unit.children) {
        assignPositions(childUnit, cursorX);
        const primaryChild = childUnit.members[0];
        const childPos = nodePosMap.get(primaryChild.id);
        if (childPos) {
          const childAnchorX = Math.round(childPos.x + childPos.width / 2);
          const childAnchorY = childPos.y;
          parentChildConnectors.push({
            id: `pc-${unit.id}-${primaryChild.id}`,
            parentIds: unit.members.map((m) => m.id),
            childId: primaryChild.id,
            fromX: parentAnchorX,
            fromY: parentAnchorY,
            toX: childAnchorX,
            toY: childAnchorY,
            pathD: buildRoundedConnectorPath(
              parentAnchorX,
              parentAnchorY,
              childAnchorX,
              childAnchorY
            ),
          });
          for (const pm of unit.members) {
            emittedParentChildPairs.add(`${pm.id}::${primaryChild.id}`);
          }
        }
        cursorX += childUnit.subtreeWidth + SIBLING_GAP;
      }
    }
  }

  let rootCursorX = CANVAS_PAD_X;
  for (const rUnit of primaryRootUnits) {
    assignPositions(rUnit, rootCursorX);
    rootCursorX += rUnit.subtreeWidth + SIBLING_GAP * 2;
  }

  // Helper to shift all placed nodes down by +1 generation if an ancestor needs row -1
  function shiftAllDownOneGeneration() {
    occupiedByGen.clear();
    for (const n of nodes) {
      n.generationIndex += 1;
      n.y += NODE_HEIGHT + LEVEL_GAP;
      markIntervalOccupied(n.generationIndex, n.x, n.x + n.width);
    }
    for (const sp of spouseConnectors) {
      sp.y1 += NODE_HEIGHT + LEVEL_GAP;
      sp.y2 += NODE_HEIGHT + LEVEL_GAP;
      sp.midY += NODE_HEIGHT + LEVEL_GAP;
    }
    for (const pc of parentChildConnectors) {
      pc.fromY += NODE_HEIGHT + LEVEL_GAP;
      pc.toY += NODE_HEIGHT + LEVEL_GAP;
      pc.pathD = buildRoundedConnectorPath(
        pc.fromX,
        pc.fromY,
        pc.toX,
        pc.toY
      );
    }
  }

  // Place married-in parents / ancestors (e.g., El Mehdi Arbaoui above Lekbira Arbaoui!)
  // iteratively so multi-generation in-law chains anchor cleanly above their already-placed child.
  let progress = true;
  let guard = 0;
  while (progress && guard < 16) {
    progress = false;
    guard += 1;

    for (const m of dimMembers) {
      if (placed.has(m.id)) continue;

      // Check if this member (or their spouse) has an already-placed child in the tree
      const ownChildren = childrenMap.get(m.id) ?? [];
      const spouseIds = spousesMap.get(m.id) ?? [];
      const spouseChildren = spouseIds.flatMap(
        (spId) => childrenMap.get(spId) ?? []
      );
      const allKnownChildren = Array.from(
        new Set([...ownChildren, ...spouseChildren])
      );
      const placedChildNodes = allKnownChildren
        .map((cId) => nodePosMap.get(cId))
        .filter((n): n is PositionedNode => Boolean(n));

      if (placedChildNodes.length === 0) continue;

      // Build this parent's unit (includes spouse + any unplaced sibling subtrees)
      let targetGen =
        Math.min(...placedChildNodes.map((c) => c.generationIndex)) - 1;
      if (targetGen < 0) {
        shiftAllDownOneGeneration();
        targetGen = 0;
      }

      const unit = buildUnit(m.id, targetGen);
      if (!unit) continue;

      // Desired X: directly centered over their already-placed married child(ren)!
      const avgChildCenterX =
        placedChildNodes.reduce((sum, c) => sum + c.x + c.width / 2, 0) /
        placedChildNodes.length;
      const desiredX = avgChildCenterX - unit.ownWidth / 2;
      const chosenX = findNearestFreeX(targetGen, unit.ownWidth, desiredX);

      emitUnitNodesAndSpouses(unit, chosenX, targetGen);

      const parentAnchorX =
        unit.members.length >= 2
          ? Math.round(chosenX + NODE_WIDTH + SPOUSE_GAP / 2)
          : Math.round(chosenX + NODE_WIDTH / 2);
      const parentAnchorY =
        unit.members.length >= 2
          ? Math.round(unit.y + NODE_HEIGHT / 2)
          : unit.y + NODE_HEIGHT;

      // Connect this married-in parent directly down to their already-placed child(ren)
      for (const childPos of placedChildNodes) {
        const childAnchorX = Math.round(childPos.x + childPos.width / 2);
        const childAnchorY = childPos.y;
        parentChildConnectors.push({
          id: `pc-inlaw-${unit.id}-${childPos.member.id}`,
          parentIds: unit.members.map((pm) => pm.id),
          childId: childPos.member.id,
          fromX: parentAnchorX,
          fromY: parentAnchorY,
          toX: childAnchorX,
          toY: childAnchorY,
          pathD: buildRoundedConnectorPath(
            parentAnchorX,
            parentAnchorY,
            childAnchorX,
            childAnchorY
          ),
        });
        for (const pm of unit.members) {
          emittedParentChildPairs.add(`${pm.id}::${childPos.member.id}`);
        }
      }

      // Place any additional unplaced children (siblings of the married-in spouse) cleanly nearby
      for (const childUnit of unit.children) {
        const desiredChildX = findNearestFreeX(
          targetGen + 1,
          childUnit.subtreeWidth,
          chosenX + unit.ownWidth + SIBLING_GAP
        );
        childUnit.generationIndex = targetGen + 1;
        assignPositions(childUnit, desiredChildX);
        const primaryChild = childUnit.members[0];
        const childPos = nodePosMap.get(primaryChild.id);
        if (childPos) {
          const childAnchorX = Math.round(childPos.x + childPos.width / 2);
          const childAnchorY = childPos.y;
          parentChildConnectors.push({
            id: `pc-${unit.id}-${primaryChild.id}`,
            parentIds: unit.members.map((pm) => pm.id),
            childId: primaryChild.id,
            fromX: parentAnchorX,
            fromY: parentAnchorY,
            toX: childAnchorX,
            toY: childAnchorY,
            pathD: buildRoundedConnectorPath(
              parentAnchorX,
              parentAnchorY,
              childAnchorX,
              childAnchorY
            ),
          });
          for (const pm of unit.members) {
            emittedParentChildPairs.add(`${pm.id}::${primaryChild.id}`);
          }
        }
      }

      progress = true;
    }
  }

  // Place any genuinely disconnected / standalone members that aren't linked to anyone yet
  const extraUnits: InternalUnit[] = [];
  for (const m of dimMembers) {
    if (!placed.has(m.id) && (parentsMap.get(m.id) ?? []).length === 0) {
      const unit = buildUnit(m.id, 0);
      if (unit) extraUnits.push(unit);
    }
  }
  for (const m of dimMembers) {
    if (!placed.has(m.id)) {
      const unit = buildUnit(m.id, 0);
      if (unit) extraUnits.push(unit);
    }
  }
  for (const eUnit of extraUnits) {
    const startX = findNearestFreeX(0, eUnit.subtreeWidth, rootCursorX);
    assignPositions(eUnit, startX);
    rootCursorX = Math.max(rootCursorX, startX + eUnit.subtreeWidth + SIBLING_GAP * 2);
  }

  // Final safety pass: ensure EVERY parent-child edge in the dimension has a connector
  for (const edge of state.edges) {
    if (edge.type !== "parent-child") continue;
    if (!dimMemberSet.has(edge.from) || !dimMemberSet.has(edge.to)) continue;
    if (emittedParentChildPairs.has(`${edge.from}::${edge.to}`)) continue;

    const parentPos = nodePosMap.get(edge.from);
    const childPos = nodePosMap.get(edge.to);
    if (!parentPos || !childPos) continue;

    // Avoid duplicating a second connector when the other parent already drew a couple connector
    const parentSpouses = spousesMap.get(edge.from) ?? [];
    const spouseAlreadyConnected = parentSpouses.some((spId) =>
      emittedParentChildPairs.has(`${spId}::${edge.to}`)
    );
    if (spouseAlreadyConnected) continue;

    const fromX = Math.round(parentPos.x + parentPos.width / 2);
    const fromY = parentPos.y + parentPos.height;
    const toX = Math.round(childPos.x + childPos.width / 2);
    const toY = childPos.y;

    parentChildConnectors.push({
      id: `pc-extra-${edge.from}-${edge.to}`,
      parentIds: [edge.from],
      childId: edge.to,
      fromX,
      fromY,
      toX,
      toY,
      pathD: buildRoundedConnectorPath(fromX, fromY, toX, toY),
    });
    emittedParentChildPairs.add(`${edge.from}::${edge.to}`);
  }

  // Emit cross-unit spouse connectors only if any spouse pair still ended up in separate units
  const connectedSpousePairs = new Set<string>();
  for (const sp of spouseConnectors) {
    connectedSpousePairs.add(`${sp.fromId}::${sp.toId}`);
    connectedSpousePairs.add(`${sp.toId}::${sp.fromId}`);
  }

  let crossBridgeIndex = 0;
  for (const edge of state.edges) {
    if (edge.type !== "spouse") continue;
    if (!dimMemberSet.has(edge.from) || !dimMemberSet.has(edge.to)) continue;
    const key = `${edge.from}::${edge.to}`;
    if (connectedSpousePairs.has(key)) continue;

    const posA = nodePosMap.get(edge.from);
    const posB = nodePosMap.get(edge.to);
    if (!posA || !posB) continue;

    connectedSpousePairs.add(key);
    connectedSpousePairs.add(`${edge.to}::${edge.from}`);

    const leftPos = posA.x <= posB.x ? posA : posB;
    const rightPos = posA.x <= posB.x ? posB : posA;

    const x1 = leftPos.x + leftPos.width;
    const y1 = Math.round(leftPos.y + leftPos.height / 2);
    const x2 = rightPos.x;
    const y2 = Math.round(rightPos.y + rightPos.height / 2);

    const sameRow = Math.abs(y1 - y2) < 8;
    const distance = Math.abs(x2 - x1);
    let pathD: string;
    let midX: number;
    let midY: number;

    if (sameRow && distance <= SPOUSE_GAP * 3) {
      pathD = `M ${x1} ${y1} L ${x2} ${y2}`;
      midX = Math.round((x1 + x2) / 2);
      midY = y1;
    } else if (sameRow) {
      const archLift =
        Math.min(54, Math.max(24, Math.round(distance * 0.06))) +
        crossBridgeIndex * 10;
      const ctrlY = y1 - archLift;
      midX = Math.round((x1 + x2) / 2);
      midY = Math.round((y1 + ctrlY) / 2);
      pathD = `M ${x1} ${y1} Q ${midX} ${ctrlY} ${x2} ${y2}`;
      crossBridgeIndex += 1;
    } else {
      const cX = Math.round((x1 + x2) / 2);
      pathD = `M ${x1} ${y1} C ${cX} ${y1}, ${cX} ${y2}, ${x2} ${y2}`;
      midX = cX;
      midY = Math.round((y1 + y2) / 2);
    }

    spouseConnectors.push({
      id: `sp-cross-${leftPos.member.id}-${rightPos.member.id}`,
      fromId: leftPos.member.id,
      toId: rightPos.member.id,
      x1,
      y1,
      x2,
      y2,
      midX,
      midY,
      isCrossUnit: true,
      pathD,
    });
  }

  // Normalize X if any parent/sibling tucked to the left of CANVAS_PAD_X
  const minX = nodes.reduce((m, n) => Math.min(m, n.x), CANVAS_PAD_X);
  if (minX < CANVAS_PAD_X) {
    const shiftX = CANVAS_PAD_X - minX;
    for (const n of nodes) n.x += shiftX;
    for (const sp of spouseConnectors) {
      sp.x1 += shiftX;
      sp.x2 += shiftX;
      sp.midX += shiftX;
      if (sp.pathD) {
        // Recompute shifted line/curve cleanly
        if (Math.abs(sp.y1 - sp.y2) < 8 && Math.abs(sp.x2 - sp.x1) <= SPOUSE_GAP * 3) {
          sp.pathD = `M ${sp.x1} ${sp.y1} L ${sp.x2} ${sp.y2}`;
        } else if (Math.abs(sp.y1 - sp.y2) < 8) {
          const ctrlY = 2 * sp.midY - sp.y1;
          sp.pathD = `M ${sp.x1} ${sp.y1} Q ${sp.midX} ${ctrlY} ${sp.x2} ${sp.y2}`;
        } else {
          sp.pathD = `M ${sp.x1} ${sp.y1} C ${sp.midX} ${sp.y1}, ${sp.midX} ${sp.y2}, ${sp.x2} ${sp.y2}`;
        }
      }
    }
    for (const pc of parentChildConnectors) {
      pc.fromX += shiftX;
      pc.toX += shiftX;
      pc.pathD = buildRoundedConnectorPath(pc.fromX, pc.fromY, pc.toX, pc.toY);
    }
  }

  let maxX = 960;
  let maxY = 480;
  const genCounts = new Map<number, number>();

  for (const n of nodes) {
    maxX = Math.max(maxX, n.x + n.width + CANVAS_PAD_X);
    maxY = Math.max(maxY, n.y + n.height + CANVAS_PAD_Y + 28);
    genCounts.set(
      n.generationIndex,
      (genCounts.get(n.generationIndex) ?? 0) + 1
    );
  }

  const generations: GenerationBand[] = Array.from(genCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([genIdx, count]) => ({
      generationIndex: genIdx,
      label: `Generation ${genIdx + 1}`,
      y: CANVAS_PAD_Y + genIdx * (NODE_HEIGHT + LEVEL_GAP),
      memberCount: count,
    }));

  return {
    nodes,
    spouseConnectors,
    parentChildConnectors,
    generations,
    width: Math.round(maxX),
    height: Math.round(maxY),
  };
}

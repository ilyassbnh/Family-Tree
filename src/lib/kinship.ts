import type { Locale } from "./i18n";
import { getLocalizedFirstName, getLocalizedFullName } from "./name-i18n";
import type {
  FamilyGraphState,
  Gender,
  KinshipHop,
  KinshipResult,
  Member,
  RelationshipEdge,
} from "./types";

interface AdjacencyStep {
  nextId: string;
  stepType: "up" | "down" | "spouse";
}

function buildAdjacencyMap(
  edges: RelationshipEdge[]
): Map<string, AdjacencyStep[]> {
  const adj = new Map<string, AdjacencyStep[]>();
  const add = (from: string, step: AdjacencyStep) => {
    const list = adj.get(from);
    if (list) {
      list.push(step);
    } else {
      adj.set(from, [step]);
    }
  };

  for (const edge of edges) {
    if (edge.type === "parent-child") {
      add(edge.to, { nextId: edge.from, stepType: "up" });
      add(edge.from, { nextId: edge.to, stepType: "down" });
    } else if (edge.type === "spouse") {
      add(edge.from, { nextId: edge.to, stepType: "spouse" });
      add(edge.to, { nextId: edge.from, stepType: "spouse" });
    }
  }
  return adj;
}

function gendered(
  gender: Gender,
  male: string,
  female: string,
  neutral: string
): string {
  if (gender === "male") return male;
  if (gender === "female") return female;
  return neutral;
}

function ordinalEn(n: number): string {
  const words: Record<number, string> = {
    1: "First",
    2: "Second",
    3: "Third",
    4: "Fourth",
    5: "Fifth",
    6: "Sixth",
  };
  if (words[n]) return words[n];
  return `${n}th`;
}

function removedPhraseEn(r: number): string {
  if (r <= 0) return "";
  if (r === 1) return "Once Removed";
  if (r === 2) return "Twice Removed";
  if (r === 3) return "Three Times Removed";
  return `${r} Times Removed`;
}

function greatPrefixEn(count: number): string {
  if (count <= 0) return "";
  return Array.from({ length: count }, () => "Great-").join("");
}

function describeSingleStep(
  stepType: "up" | "down" | "spouse",
  target: Member,
  locale: Locale
): string {
  if (locale === "fr") {
    if (stepType === "up") return gendered(target.gender, "Père", "Mère", "Parent");
    if (stepType === "down") return gendered(target.gender, "Fils", "Fille", "Enfant");
    return gendered(target.gender, "Mari", "Épouse", "Conjoint(e)");
  }
  if (locale === "ar") {
    if (stepType === "up") return gendered(target.gender, "الأب", "الأم", "الوالد");
    if (stepType === "down") return gendered(target.gender, "الابن", "الابنة", "الابن/الابنة");
    return gendered(target.gender, "الزوج", "الزوجة", "الشريك");
  }
  if (stepType === "up") return gendered(target.gender, "Father", "Mother", "Parent");
  if (stepType === "down") return gendered(target.gender, "Son", "Daughter", "Child");
  return gendered(target.gender, "Husband", "Wife", "Spouse");
}

function resolveBloodEn(
  upCount: number,
  downCount: number,
  targetGender: Gender,
  nodes: Member[]
): { title: string; alternate?: string } {
  if (upCount === 0 && downCount === 0) return { title: "Same Person" };

  if (downCount === 0) {
    if (upCount === 1) return { title: gendered(targetGender, "Father", "Mother", "Parent") };
    if (upCount === 2) return { title: gendered(targetGender, "Grandfather", "Grandmother", "Grandparent") };
    return {
      title: `${greatPrefixEn(upCount - 2)}${gendered(targetGender, "Grandfather", "Grandmother", "Grandparent")}`,
    };
  }

  if (upCount === 0) {
    if (downCount === 1) return { title: gendered(targetGender, "Son", "Daughter", "Child") };
    if (downCount === 2) return { title: gendered(targetGender, "Grandson", "Granddaughter", "Grandchild") };
    return {
      title: `${greatPrefixEn(downCount - 2)}${gendered(targetGender, "Grandson", "Granddaughter", "Grandchild")}`,
    };
  }

  if (upCount === 1 && downCount === 1) {
    return { title: gendered(targetGender, "Brother", "Sister", "Sibling") };
  }

  if (downCount === 1 && upCount >= 2) {
    if (upCount === 2) return { title: gendered(targetGender, "Uncle", "Aunt", "Parent's Sibling") };
    if (upCount === 3) {
      const gp = nodes[2];
      const gpLabel = gp ? gendered(gp.gender, "Grandfather", "Grandmother", "Grandparent") : "Grandparent";
      const sib = gendered(targetGender, "Brother", "Sister", "Sibling");
      return {
        title: gendered(targetGender, "Great-Uncle", "Great-Aunt", "Great-Aunt or Uncle"),
        alternate: `${gpLabel}'s ${sib}`,
      };
    }
    if (upCount === 4) {
      const gp = nodes[2];
      const gpLabel = gp ? gendered(gp.gender, "Grandfather", "Grandmother", "Grandparent") : "Grandparent";
      const au = gendered(targetGender, "Uncle", "Aunt", "Aunt or Uncle");
      return {
        title: `${gpLabel}'s ${au}`,
        alternate: `Great-Great-${au}`,
      };
    }
    return {
      title: `${greatPrefixEn(upCount - 2)}${gendered(targetGender, "Uncle", "Aunt", "Aunt or Uncle")}`,
    };
  }

  if (upCount === 1 && downCount >= 2) {
    if (downCount === 2) return { title: gendered(targetGender, "Nephew", "Niece", "Sibling's Child") };
    return {
      title: `${greatPrefixEn(downCount - 2)}${gendered(targetGender, "Nephew", "Niece", "Sibling's Descendant")}`,
    };
  }

  const degree = Math.min(upCount, downCount) - 1;
  const removed = Math.abs(upCount - downCount);
  const base = `${ordinalEn(degree)} Cousin`;
  return { title: removed === 0 ? base : `${base} ${removedPhraseEn(removed)}` };
}

function resolveBloodFr(
  upCount: number,
  downCount: number,
  targetGender: Gender,
  nodes: Member[]
): { title: string; alternate?: string } {
  if (upCount === 0 && downCount === 0) return { title: "Même personne" };

  if (downCount === 0) {
    if (upCount === 1) return { title: gendered(targetGender, "Père", "Mère", "Parent") };
    if (upCount === 2) return { title: gendered(targetGender, "Grand-père", "Grand-mère", "Grand-parent") };
    if (upCount === 3) return { title: gendered(targetGender, "Arrière-grand-père", "Arrière-grand-mère", "Arrière-grand-parent") };
    const prefix = Array.from({ length: upCount - 2 }, () => "Arrière-").join("");
    return { title: `${prefix}${gendered(targetGender, "grand-père", "grand-mère", "grand-parent")}` };
  }

  if (upCount === 0) {
    if (downCount === 1) return { title: gendered(targetGender, "Fils", "Fille", "Enfant") };
    if (downCount === 2) return { title: gendered(targetGender, "Petit-fils", "Petite-fille", "Petit-enfant") };
    const prefix = Array.from({ length: downCount - 2 }, () => "Arrière-").join("");
    return { title: `${prefix}${gendered(targetGender, "petit-fils", "petite-fille", "petit-enfant")}` };
  }

  if (upCount === 1 && downCount === 1) {
    return { title: gendered(targetGender, "Frère", "Sœur", "Frère / Sœur") };
  }

  if (downCount === 1 && upCount >= 2) {
    if (upCount === 2) return { title: gendered(targetGender, "Oncle", "Tante", "Oncle / Tante") };
    if (upCount === 3) {
      const gp = nodes[2];
      const gpLabel = gp ? gendered(gp.gender, "du grand-père", "de la grand-mère", "du grand-parent") : "du grand-parent";
      return {
        title: gendered(targetGender, "Grand-oncle", "Grand-tante", "Grand-oncle / Grand-tante"),
        alternate: `${gendered(targetGender, "Frère", "Sœur", "Frère/Sœur")} ${gpLabel}`,
      };
    }
    if (upCount === 4) {
      const gp = nodes[2];
      const gpLabel = gp ? gendered(gp.gender, "du grand-père", "de la grand-mère", "du grand-parent") : "du grand-parent";
      const au = gendered(targetGender, "Oncle", "Tante", "Oncle / Tante");
      return {
        title: `${au} ${gpLabel}`,
        alternate: gendered(targetGender, "Arrière-grand-oncle", "Arrière-grand-tante", "Arrière-grand-oncle/tante"),
      };
    }
    return {
      title: gendered(targetGender, "Arrière-grand-oncle", "Arrière-grand-tante", "Ancêtre collatéral"),
    };
  }

  if (upCount === 1 && downCount >= 2) {
    if (downCount === 2) return { title: gendered(targetGender, "Neveu", "Nièce", "Neveu / Nièce") };
    return { title: gendered(targetGender, "Petit-neveu", "Petite-nièce", "Petit-neveu / Petite-nièce") };
  }

  const degree = Math.min(upCount, downCount) - 1;
  const removed = Math.abs(upCount - downCount);
  if (degree === 1 && removed === 0) {
    return { title: gendered(targetGender, "Cousin germain", "Cousine germaine", "Cousin(e) germain(e)") };
  }
  if (degree === 1 && removed === 1 && downCount > upCount) {
    const parentNode = nodes[nodes.length - 2];
    const cous = parentNode ? gendered(parentNode.gender, "du cousin germain", "de la cousine germaine", "du cousin germain") : "du cousin germain";
    return { title: `${gendered(targetGender, "Fils", "Fille", "Enfant")} ${cous}` };
  }
  if (degree === 1 && removed === 1 && upCount > downCount) {
    return { title: gendered(targetGender, "Cousin issu de germain", "Cousine issue de germaine", "Cousin(e) au 1er degré éloigné") };
  }
  return {
    title: gendered(targetGender, `Cousin au ${degree}e degré`, `Cousine au ${degree}e degré`, `Cousin(e) au ${degree}e degré`),
  };
}

function resolveBloodAr(
  upCount: number,
  downCount: number,
  targetGender: Gender,
  nodes: Member[]
): { title: string; alternate?: string } {
  if (upCount === 0 && downCount === 0) return { title: "نفس الشخص" };

  if (downCount === 0) {
    if (upCount === 1) return { title: gendered(targetGender, "الأب", "الأم", "الوالد") };
    if (upCount === 2) return { title: gendered(targetGender, "الجد", "الجدة", "الجد/الجدة") };
    if (upCount === 3) return { title: gendered(targetGender, "أبو الجد", "أم الجد", "الجد الأكبر") };
    return { title: gendered(targetGender, "الجد الأكبر", "الجدة الكبرى", "الجد الأكبر") };
  }

  if (upCount === 0) {
    if (downCount === 1) return { title: gendered(targetGender, "الابن", "الابنة", "الابن/الابنة") };
    if (downCount === 2) return { title: gendered(targetGender, "الحفيد", "الحفيدة", "الحفيد") };
    return { title: gendered(targetGender, "ابن الحفيد", "ابنة الحفيد", "حفيد من الجيل التالي") };
  }

  if (upCount === 1 && downCount === 1) {
    return { title: gendered(targetGender, "الأخ", "الأخت", "الأخ/الأخت") };
  }

  if (downCount === 1 && upCount >= 2) {
    // Check maternal vs paternal via the parent node (nodes[1]) or grandparent's parent (nodes[3])
    if (upCount === 2) {
      const parent = nodes[1];
      const isMaternal = parent?.gender === "female";
      return {
        title: isMaternal
          ? gendered(targetGender, "الخال", "الخالة", "الخال/الخالة")
          : gendered(targetGender, "العم", "العمّة", "العم/العمّة"),
      };
    }
    if (upCount === 3) {
      const gp = nodes[2];
      const gpLabel = gp ? gendered(gp.gender, "الجد", "الجدة", "الجد") : "الجد";
      return {
        title: `${gendered(targetGender, "أخو", "أخت", "شقيق")} ${gpLabel}`,
      };
    }
    if (upCount === 4) {
      const gp = nodes[2];
      const gpParent = nodes[3];
      const gpLabel = gp ? gendered(gp.gender, "الجد", "الجدة", "الجد") : "الجد";
      const isMaternal = gpParent?.gender === "female";
      const au = isMaternal
        ? gendered(targetGender, "خال", "خالة", "خال/خالة")
        : gendered(targetGender, "عم", "عمّة", "عم/عمّة");
      return {
        title: `${au} ${gpLabel}`,
      };
    }
    return { title: gendered(targetGender, "عم الجد الأكبر", "عمّة الجد الأكبر", "قريب من الأجداد") };
  }

  if (upCount === 1 && downCount >= 2) {
    const sib = nodes[2];
    const sibLabel = sib ? gendered(sib.gender, "الأخ", "الأخت", "الأخ/الأخت") : "الأخ";
    if (downCount === 2) {
      return { title: `${gendered(targetGender, "ابن", "ابنة", "ابن/ابنة")} ${sibLabel}` };
    }
    return { title: `${gendered(targetGender, "حفيد", "حفيدة", "حفيد")} ${sibLabel}` };
  }

  // Cousins in Arabic
  if (upCount === 2 && downCount === 2) {
    const parent = nodes[1];
    const uncleAunt = nodes[3];
    const isMaternal = parent?.gender === "female";
    const rel = isMaternal
      ? gendered(uncleAunt?.gender ?? "male", "الخال", "الخالة", "الخال")
      : gendered(uncleAunt?.gender ?? "male", "العم", "العمّة", "العم");
    return { title: `${gendered(targetGender, "ابن", "ابنة", "ابن/ابنة")} ${rel}` };
  }

  if (upCount === 2 && downCount === 3) {
    const cousin = nodes[4];
    const parent = nodes[1];
    const uncleAunt = nodes[3];
    const isMaternal = parent?.gender === "female";
    const rel = isMaternal
      ? gendered(uncleAunt?.gender ?? "male", "الخال", "الخالة", "الخال")
      : gendered(uncleAunt?.gender ?? "male", "العم", "العمّة", "العم");
    const cousinWord = gendered(cousin?.gender ?? "male", "ابن", "ابنة", "ابن");
    return {
      title: `${gendered(targetGender, "ابن", "ابنة", "ابن/ابنة")} ${cousinWord} ${rel}`,
    };
  }

  return { title: gendered(targetGender, "قريب من العائلة", "قريبة من العائلة", "قريب من العائلة") };
}

function resolveBloodRelation(
  upCount: number,
  downCount: number,
  targetGender: Gender,
  nodes: Member[],
  locale: Locale
): { title: string; alternate?: string } {
  if (locale === "fr") return resolveBloodFr(upCount, downCount, targetGender, nodes);
  if (locale === "ar") return resolveBloodAr(upCount, downCount, targetGender, nodes);
  return resolveBloodEn(upCount, downCount, targetGender, nodes);
}

function stripArabicDefinite(word: string): string {
  return word.startsWith("ال") ? word.slice(2) : word;
}

function joinPossessive(parts: string[], locale: Locale): string {
  if (parts.length === 0) {
    return locale === "ar" ? "قريب" : locale === "fr" ? "Proche" : "Relative";
  }
  if (parts.length === 1) return parts[0];

  if (locale === "fr") {
    // Reverse order for French: ["Oncle", "Épouse", "Père"] -> "Père de l'épouse de l'oncle"
    const reversed = [...parts].reverse();
    return reversed
      .map((part, idx) => {
        if (idx === 0) return part;
        const lower = part.toLowerCase();
        const startsVowel = /^[aeiouhâêîôûéèëïü]/i.test(lower);
        if (startsVowel) return `de l'${lower}`;
        const feminine =
          lower.startsWith("mère") ||
          lower.startsWith("sœur") ||
          lower.startsWith("fille") ||
          lower.startsWith("tante") ||
          lower.startsWith("femme") ||
          lower.startsWith("grand-mère") ||
          lower.startsWith("nièce") ||
          lower.startsWith("cousine");
        return feminine ? `de la ${lower}` : `du ${lower}`;
      })
      .join(" ");
  }

  if (locale === "ar") {
    // Reverse order for Arabic idafa: ["العم", "الزوجة", "الأب"] -> "والد زوجة العم"
    const reversed = [...parts].reverse();
    return reversed
      .map((part, idx) => {
        if (idx === reversed.length - 1) return part;
        const clean = stripArabicDefinite(part);
        if (clean === "أب") return "والد";
        if (clean === "أخ") return "أخو";
        return clean;
      })
      .join(" ");
  }

  // English possessive chain
  return parts
    .map((p, i) => {
      if (i === parts.length - 1) return p;
      return p.endsWith("s") ? `${p}'` : `${p}'s`;
    })
    .join(" ");
}

function collapseBloodSegment(
  steps: Array<{ stepType: "up" | "down"; toId: string }>,
  startId: string,
  memberMap: Map<string, Member>,
  locale: Locale
): string {
  let seenDown = false;
  let upCount = 0;
  let downCount = 0;
  let monotonic = true;

  for (const s of steps) {
    if (s.stepType === "up") {
      if (seenDown) {
        monotonic = false;
        break;
      }
      upCount += 1;
    } else {
      seenDown = true;
      downCount += 1;
    }
  }

  const lastMember = memberMap.get(steps[steps.length - 1].toId);
  if (!lastMember) return locale === "ar" ? "قريب" : "Relative";

  if (monotonic) {
    const nodes: Member[] = [];
    const startMember = memberMap.get(startId);
    if (startMember) nodes.push(startMember);
    for (const s of steps) {
      const m = memberMap.get(s.toId);
      if (m) nodes.push(m);
    }
    return resolveBloodRelation(upCount, downCount, lastMember.gender, nodes, locale).title;
  }

  const parts: string[] = [];
  let cursor = startId;
  let idx = 0;
  while (idx < steps.length) {
    const chunk: Array<{ stepType: "up" | "down"; toId: string }> = [];
    let chunkDown = false;
    while (idx < steps.length) {
      const st = steps[idx];
      if (st.stepType === "up" && chunkDown) break;
      if (st.stepType === "down") chunkDown = true;
      chunk.push(st);
      idx += 1;
    }
    parts.push(collapseBloodSegment(chunk, cursor, memberMap, locale));
    cursor = chunk[chunk.length - 1].toId;
  }
  return joinPossessive(parts, locale);
}

function formatDegreeLabel(stepCount: number, locale: Locale): string {
  if (locale === "fr") {
    return `${stepCount} ${stepCount === 1 ? "étape" : "étapes"}`;
  }
  if (locale === "ar") {
    if (stepCount === 1) return "خطوة واحدة";
    if (stepCount === 2) return "خطوتان";
    return `${stepCount} خطوات`;
  }
  return `${stepCount} ${stepCount === 1 ? "step" : "steps"}`;
}

export function findKinship(
  state: Pick<FamilyGraphState, "members" | "edges">,
  fromId: string,
  toId: string,
  locale: Locale = "en"
): KinshipResult {
  const memberMap = new Map<string, Member>();
  for (const m of state.members) {
    memberMap.set(m.id, m);
  }

  const fromMember = memberMap.get(fromId);
  const toMember = memberMap.get(toId);

  if (!fromMember || !toMember) {
    return {
      found: false,
      fromId,
      toId,
      title:
        locale === "ar"
          ? "الفرد غير موجود"
          : locale === "fr"
            ? "Membre introuvable"
            : "Member Not Found",
      explanation:
        locale === "ar"
          ? "اختر فردين من العائلة لمعرفة صلة القرابة بينهما."
          : locale === "fr"
            ? "Sélectionnez deux membres de la famille pour calculer leur lien."
            : "Select two valid family members to calculate their relationship.",
      shortChain: "",
      degreeLabel: "",
      isBloodRelation: false,
      crossesDimensions: false,
      pathMemberIds: [],
      hops: [],
    };
  }

  if (fromId === toId) {
    const fromFull = getLocalizedFullName(fromMember, locale);
    return {
      found: true,
      fromId,
      toId,
      title:
        locale === "ar"
          ? "نفس الشخص"
          : locale === "fr"
            ? "Même personne"
            : "Same Person",
      explanation:
        locale === "ar"
          ? `${fromFull} هو نفس الشخص.`
          : locale === "fr"
            ? `${fromFull} est la même personne.`
            : `${fromFull} is the same person.`,
      shortChain: getLocalizedFirstName(fromMember, locale),
      degreeLabel: formatDegreeLabel(0, locale),
      isBloodRelation: true,
      crossesDimensions: false,
      pathMemberIds: [fromId],
      hops: [],
    };
  }

  const adj = buildAdjacencyMap(state.edges);

  interface QueueNode {
    id: string;
    path: Array<{ fromId: string; toId: string; stepType: "up" | "down" | "spouse" }>;
  }

  const visited = new Set<string>([fromId]);
  const queue: QueueNode[] = [{ id: fromId, path: [] }];
  let foundPath: QueueNode["path"] | null = null;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adj.get(current.id) ?? [];

    const ordered = [...neighbors].sort((a, b) => {
      const score = (t: AdjacencyStep["stepType"]) => (t === "spouse" ? 1 : 0);
      return score(a.stepType) - score(b.stepType);
    });

    for (const step of ordered) {
      if (visited.has(step.nextId)) continue;
      const nextPath = [
        ...current.path,
        { fromId: current.id, toId: step.nextId, stepType: step.stepType },
      ];
      if (step.nextId === toId) {
        foundPath = nextPath;
        break;
      }
      visited.add(step.nextId);
      queue.push({ id: step.nextId, path: nextPath });
    }
    if (foundPath) break;
  }

  if (!foundPath) {
    const fromFirst = getLocalizedFirstName(fromMember, locale);
    const toFirst = getLocalizedFirstName(toMember, locale);
    return {
      found: false,
      fromId,
      toId,
      title:
        locale === "ar"
          ? "لا يوجد رابط مسجل"
          : locale === "fr"
            ? "Aucun lien enregistré"
            : "No Recorded Connection",
      explanation:
        locale === "ar"
          ? `لا يوجد مسار يربط ${fromFirst} و${toFirst} حالياً. أضف علاقة أبوة أو زواج للربط بينهما.`
          : locale === "fr"
            ? `Aucun lien ne relie actuellement ${fromFirst} et ${toFirst}. Ajoutez un lien parent, enfant ou conjoint.`
            : `No lineage path currently connects ${fromFirst} and ${toFirst}. Add a parent, child, or spouse link to bridge them.`,
      shortChain: "",
      degreeLabel:
        locale === "ar"
          ? "غير مرتبط"
          : locale === "fr"
            ? "Non relié"
            : "Unconnected",
      isBloodRelation: false,
      crossesDimensions: true,
      pathMemberIds: [],
      hops: [],
    };
  }

  const pathMemberIds = [fromId, ...foundPath.map((h) => h.toId)];
  const hops: KinshipHop[] = foundPath.map((h) => {
    const target = memberMap.get(h.toId)!;
    return {
      fromId: h.fromId,
      toId: h.toId,
      stepType: h.stepType,
      label: describeSingleStep(h.stepType, target, locale),
    };
  });

  const spouseCount = foundPath.filter((h) => h.stepType === "spouse").length;
  const isBloodRelation = spouseCount === 0;

  const fromDims = new Set(fromMember.dimensionIds);
  const crossesDimensions = !toMember.dimensionIds.some((d) => fromDims.has(d));

  let title = "";
  let explanation = "";

  const formatExplanation = (t: string, alt?: string) => {
    const toFull = getLocalizedFullName(toMember, locale);
    const fromFirst = getLocalizedFirstName(fromMember, locale);
    if (locale === "ar") {
      return `${toFull} هو/هي ${t} بالنسبة لـ ${fromFirst}.`;
    }
    if (locale === "fr") {
      return alt
        ? `${toFull} est ${t.toLowerCase()} de ${fromFirst} (${alt.toLowerCase()}).`
        : `${toFull} est ${t.toLowerCase()} de ${fromFirst}.`;
    }
    return alt
      ? `${toFull} is ${fromFirst}'s ${t.toLowerCase()} (${alt.toLowerCase()}).`
      : `${toFull} is ${fromFirst}'s ${t.toLowerCase()}.`;
  };

  if (isBloodRelation) {
    let seenDown = false;
    let monotonic = true;
    let upCount = 0;
    let downCount = 0;
    for (const h of foundPath) {
      if (h.stepType === "up") {
        if (seenDown) {
          monotonic = false;
          break;
        }
        upCount += 1;
      } else if (h.stepType === "down") {
        seenDown = true;
        downCount += 1;
      }
    }

    if (monotonic) {
      const nodes = pathMemberIds
        .map((id) => memberMap.get(id))
        .filter((m): m is Member => Boolean(m));
      const resolved = resolveBloodRelation(
        upCount,
        downCount,
        toMember.gender,
        nodes,
        locale
      );
      title = resolved.title;
      explanation = formatExplanation(resolved.title, resolved.alternate);
    } else {
      const bloodSteps = foundPath as Array<{
        fromId: string;
        toId: string;
        stepType: "up" | "down";
      }>;
      title = collapseBloodSegment(bloodSteps, fromId, memberMap, locale);
      explanation = formatExplanation(title);
    }
  } else {
    const phraseParts: string[] = [];
    let segmentStartId = fromId;
    let bloodBuffer: Array<{ stepType: "up" | "down"; toId: string }> = [];

    const flushBlood = () => {
      if (bloodBuffer.length > 0) {
        phraseParts.push(
          collapseBloodSegment(bloodBuffer, segmentStartId, memberMap, locale)
        );
        segmentStartId = bloodBuffer[bloodBuffer.length - 1].toId;
        bloodBuffer = [];
      }
    };

    for (const h of foundPath) {
      if (h.stepType === "spouse") {
        flushBlood();
        const spouseTarget = memberMap.get(h.toId)!;
        phraseParts.push(describeSingleStep("spouse", spouseTarget, locale));
        segmentStartId = h.toId;
      } else {
        bloodBuffer.push({ stepType: h.stepType, toId: h.toId });
      }
    }
    flushBlood();

    const joined = joinPossessive(phraseParts, locale);
    if (locale === "en" && phraseParts.length === 2) {
      const [p0, p1] = phraseParts;
      if (p0 === "Husband" || p0 === "Wife" || p0 === "Spouse") {
        if (p1 === "Father") title = "Father-in-law";
        else if (p1 === "Mother") title = "Mother-in-law";
        else if (p1 === "Brother") title = "Brother-in-law";
        else if (p1 === "Sister") title = "Sister-in-law";
        else title = joined;
      } else if (
        (p0 === "Brother" || p0 === "Sister") &&
        (p1 === "Wife" || p1 === "Husband" || p1 === "Spouse")
      ) {
        title = gendered(toMember.gender, "Brother-in-law", "Sister-in-law", "Sibling-in-law");
      } else if (
        (p0 === "Son" || p0 === "Daughter") &&
        (p1 === "Wife" || p1 === "Husband" || p1 === "Spouse")
      ) {
        title = gendered(toMember.gender, "Son-in-law", "Daughter-in-law", "Child-in-law");
      } else {
        title = joined;
      }
    } else if (locale === "fr" && phraseParts.length === 2) {
      const [p0, p1] = phraseParts;
      if (p0 === "Mari" || p0 === "Épouse" || p0 === "Conjoint(e)") {
        if (p1 === "Père") title = "Beau-père";
        else if (p1 === "Mère") title = "Belle-mère";
        else if (p1 === "Frère") title = "Beau-frère";
        else if (p1 === "Sœur") title = "Belle-sœur";
        else title = joined;
      } else if (
        (p0 === "Frère" || p0 === "Sœur") &&
        (p1 === "Mari" || p1 === "Épouse" || p1 === "Conjoint(e)")
      ) {
        title = gendered(toMember.gender, "Beau-frère", "Belle-sœur", "Beau-frère / Belle-sœur");
      } else {
        title = joined;
      }
    } else {
      title = joined;
    }

    explanation = formatExplanation(
      title,
      title !== joined ? joined : undefined
    );
  }

  const arrow = locale === "ar" ? " ← " : " → ";
  const shortChain = pathMemberIds
    .map((id) => {
      const m = memberMap.get(id);
      return m ? getLocalizedFirstName(m, locale) : "";
    })
    .filter(Boolean)
    .join(arrow);

  return {
    found: true,
    fromId,
    toId,
    title,
    explanation,
    shortChain,
    degreeLabel: formatDegreeLabel(foundPath.length, locale),
    isBloodRelation,
    crossesDimensions,
    pathMemberIds,
    hops,
  };
}

/**
 * Single-pass BFS from `anchorId` to compute a concise localized kinship label
 * for every reachable family member in O(V + E). Used to render subtle
 * relationship badges directly on family cards without O(N^2) overhead.
 */
export function buildKinshipLabelsMap(
  state: Pick<FamilyGraphState, "members" | "edges">,
  anchorId: string | null | undefined,
  locale: Locale = "en"
): Map<string, string> {
  const result = new Map<string, string>();
  if (!anchorId) return result;

  const memberMap = new Map<string, Member>();
  for (const m of state.members) memberMap.set(m.id, m);
  if (!memberMap.has(anchorId)) return result;

  const adj = buildAdjacencyMap(state.edges);

  interface BfsEntry {
    id: string;
    path: Array<{ fromId: string; toId: string; stepType: "up" | "down" | "spouse" }>;
  }

  const visited = new Set<string>([anchorId]);
  const queue: BfsEntry[] = [{ id: anchorId, path: [] }];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];

    if (current.path.length > 0) {
      const target = memberMap.get(current.id);
      if (target) {
        const label = computeShortTitleFromPath(
          anchorId,
          current.path,
          target,
          memberMap,
          locale
        );
        if (label) result.set(current.id, label);
      }
    }

    const neighbors = adj.get(current.id);
    if (!neighbors) continue;

    const ordered =
      neighbors.length > 1
        ? [...neighbors].sort(
            (a, b) =>
              (a.stepType === "spouse" ? 1 : 0) -
              (b.stepType === "spouse" ? 1 : 0)
          )
        : neighbors;

    for (const step of ordered) {
      if (visited.has(step.nextId)) continue;
      visited.add(step.nextId);
      queue.push({
        id: step.nextId,
        path: [
          ...current.path,
          { fromId: current.id, toId: step.nextId, stepType: step.stepType },
        ],
      });
    }
  }

  return result;
}

function computeShortTitleFromPath(
  fromId: string,
  foundPath: Array<{ fromId: string; toId: string; stepType: "up" | "down" | "spouse" }>,
  toMember: Member,
  memberMap: Map<string, Member>,
  locale: Locale
): string {
  const spouseCount = foundPath.filter((h) => h.stepType === "spouse").length;

  if (spouseCount === 0) {
    let seenDown = false;
    let monotonic = true;
    let upCount = 0;
    let downCount = 0;
    for (const h of foundPath) {
      if (h.stepType === "up") {
        if (seenDown) {
          monotonic = false;
          break;
        }
        upCount += 1;
      } else if (h.stepType === "down") {
        seenDown = true;
        downCount += 1;
      }
    }

    if (monotonic) {
      const nodes: Member[] = [];
      const start = memberMap.get(fromId);
      if (start) nodes.push(start);
      for (const h of foundPath) {
        const m = memberMap.get(h.toId);
        if (m) nodes.push(m);
      }
      return resolveBloodRelation(
        upCount,
        downCount,
        toMember.gender,
        nodes,
        locale
      ).title;
    }

    return collapseBloodSegment(
      foundPath as Array<{ fromId: string; toId: string; stepType: "up" | "down" }>,
      fromId,
      memberMap,
      locale
    );
  }

  const phraseParts: string[] = [];
  let segmentStartId = fromId;
  let bloodBuffer: Array<{ stepType: "up" | "down"; toId: string }> = [];

  const flushBlood = () => {
    if (bloodBuffer.length > 0) {
      phraseParts.push(
        collapseBloodSegment(bloodBuffer, segmentStartId, memberMap, locale)
      );
      segmentStartId = bloodBuffer[bloodBuffer.length - 1].toId;
      bloodBuffer = [];
    }
  };

  for (const h of foundPath) {
    if (h.stepType === "spouse") {
      flushBlood();
      const spouseTarget = memberMap.get(h.toId);
      if (spouseTarget) {
        phraseParts.push(describeSingleStep("spouse", spouseTarget, locale));
      }
      segmentStartId = h.toId;
    } else {
      bloodBuffer.push({ stepType: h.stepType, toId: h.toId });
    }
  }
  flushBlood();

  const joined = joinPossessive(phraseParts, locale);
  if (locale === "en" && phraseParts.length === 2) {
    const [p0, p1] = phraseParts;
    if (p0 === "Husband" || p0 === "Wife" || p0 === "Spouse") {
      if (p1 === "Father") return "Father-in-law";
      if (p1 === "Mother") return "Mother-in-law";
      if (p1 === "Brother") return "Brother-in-law";
      if (p1 === "Sister") return "Sister-in-law";
    } else if (
      (p0 === "Brother" || p0 === "Sister") &&
      (p1 === "Wife" || p1 === "Husband" || p1 === "Spouse")
    ) {
      return gendered(
        toMember.gender,
        "Brother-in-law",
        "Sister-in-law",
        "Sibling-in-law"
      );
    } else if (
      (p0 === "Son" || p0 === "Daughter") &&
      (p1 === "Wife" || p1 === "Husband" || p1 === "Spouse")
    ) {
      return gendered(
        toMember.gender,
        "Son-in-law",
        "Daughter-in-law",
        "Child-in-law"
      );
    }
  } else if (locale === "fr" && phraseParts.length === 2) {
    const [p0, p1] = phraseParts;
    if (p0 === "Mari" || p0 === "Épouse" || p0 === "Conjoint(e)") {
      if (p1 === "Père") return "Beau-père";
      if (p1 === "Mère") return "Belle-mère";
      if (p1 === "Frère") return "Beau-frère";
      if (p1 === "Sœur") return "Belle-sœur";
    } else if (
      (p0 === "Frère" || p0 === "Sœur") &&
      (p1 === "Mari" || p1 === "Épouse" || p1 === "Conjoint(e)")
    ) {
      return gendered(
        toMember.gender,
        "Beau-frère",
        "Belle-sœur",
        "Beau-frère / Belle-sœur"
      );
    }
  }

  return joined;
}

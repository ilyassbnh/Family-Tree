import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import {
  addMemberToGraph,
  createDimensionFromMember,
  deleteMemberFromGraph,
  updateMemberInGraph,
  type NewMemberPayload,
} from "@/lib/graph-utils";
import {
  readSharedFamilyRecord,
  writeSharedFamilyRecord,
} from "@/lib/server-store";
import type { FamilyGraphState, Member } from "@/lib/types";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

type MutationBody =
  | {
      action: "add-member";
      payload: NewMemberPayload;
    }
  | {
      action: "update-member";
      memberId: string;
      updates: Partial<Omit<Member, "id" | "dimensionIds">>;
      newParentId?: string | null;
    }
  | {
      action: "delete-member";
      memberId: string;
    }
  | {
      action: "create-dimension";
      bridgeMemberId: string;
      dimensionName: string;
      subtitle?: string;
    }
  | {
      action: "replace-graph";
      graph: FamilyGraphState;
    };

export async function GET() {
  const startedAt = performance.now();
  try {
    const { record, seeded, storage } = await readSharedFamilyRecord();
    metric("family.sync.read", 1, {
      outcome: seeded ? "seeded" : "success",
      storage,
    });
    return NextResponse.json(
      {
        ok: true,
        revision: record.revision,
        updatedAt: record.updatedAt,
        graph: record.graph,
        storage,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    metric("family.sync.read", 1, { outcome: "error" });
    console.error("GET /api/family error:", error);
    return NextResponse.json(
      { ok: false, error: "Could not load shared family tree." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  } finally {
    metric("family.sync.read_ms", performance.now() - startedAt);
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  let actionName = "unknown";

  try {
    const body = (await request.json()) as Partial<MutationBody>;
    if (!body || typeof body.action !== "string") {
      return NextResponse.json(
        { ok: false, error: "Missing mutation action." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    actionName = body.action;

    // Always read the latest shared state before applying the mutation so concurrent relatives never overwrite each other
    const { record: current } = await readSharedFamilyRecord();
    let nextGraph: FamilyGraphState = current.graph;
    let createdMemberId: string | undefined;
    let createdDimensionId: string | undefined;

    if (body.action === "add-member") {
      if (!body.payload || !body.payload.firstName?.trim()) {
        return NextResponse.json(
          { ok: false, error: "First name is required." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const { nextState, createdMember } = addMemberToGraph(
        current.graph,
        body.payload
      );
      nextGraph = nextState;
      createdMemberId = createdMember.id;
    } else if (body.action === "update-member") {
      if (!body.memberId || !body.updates) {
        return NextResponse.json(
          { ok: false, error: "Member ID and updates are required." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextGraph = updateMemberInGraph(
        current.graph,
        body.memberId,
        body.updates,
        body.newParentId
      );
    } else if (body.action === "delete-member") {
      if (!body.memberId) {
        return NextResponse.json(
          { ok: false, error: "Member ID is required." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextGraph = deleteMemberFromGraph(current.graph, body.memberId);
    } else if (body.action === "create-dimension") {
      if (!body.bridgeMemberId || !body.dimensionName?.trim()) {
        return NextResponse.json(
          { ok: false, error: "Bridge member and dimension name are required." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const { nextState, dimension } = createDimensionFromMember(
        current.graph,
        body.bridgeMemberId,
        body.dimensionName,
        body.subtitle
      );
      nextGraph = nextState;
      createdDimensionId = dimension.id;
    } else if (body.action === "replace-graph") {
      if (
        !body.graph ||
        !Array.isArray(body.graph.members) ||
        !Array.isArray(body.graph.edges) ||
        !Array.isArray(body.graph.dimensions) ||
        body.graph.dimensions.length === 0
      ) {
        return NextResponse.json(
          { ok: false, error: "Invalid family graph payload." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextGraph = body.graph;
    } else {
      return NextResponse.json(
        { ok: false, error: "Unsupported action." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const saved = await writeSharedFamilyRecord({
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
      graph: nextGraph,
    });

    metric("family.sync.write", 1, { action: actionName, outcome: "success" });

    return NextResponse.json(
      {
        ok: true,
        revision: saved.revision,
        updatedAt: saved.updatedAt,
        graph: saved.graph,
        createdMemberId,
        createdDimensionId,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    metric("family.sync.write", 1, { action: actionName, outcome: "error" });
    console.error("POST /api/family error:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save changes to shared family tree." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  } finally {
    metric("family.sync.write_ms", performance.now() - startedAt, {
      action: actionName,
    });
  }
}

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Mandatory Hackathon Health Endpoint: GET /health
 * Reads real values from environment variables only — never fabricates a commit hash.
 */
export async function GET() {
  const rollNo =
    process.env.STUDENT_ROLL_NUMBER?.trim() || "CONFIGURE_STUDENT_ROLL_NUMBER";

  const rawCommit =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    process.env.APP_COMMIT_SHA?.trim() ||
    process.env.GIT_COMMIT_SHA?.trim() ||
    "";

  const commit = rawCommit ? rawCommit.slice(0, 7) : "unavailable";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: 2,
      commit,
    },
    { status: 200 }
  );
}

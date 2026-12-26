import { NextRequest, NextResponse } from "next/server";
import { getVerifiedRequestUser } from "@/lib/firebaseAuthServer";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const fbUser = await getVerifiedRequestUser(req);
  if (fbUser) {
    return NextResponse.json(
      {
        user: {
          id: fbUser.uid,
          email: fbUser.email,
          emailVerified: fbUser.emailVerified,
          full_name: fbUser.name,
          phone: "",
          picture: fbUser.picture,
          role: fbUser.role,
          authSource: fbUser.authSource,
          created_at: new Date().toISOString(),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // Temporary read-only bridge for any still-valid legacy session cookie
  const legacyUser = await getCurrentUser();
  return NextResponse.json(
    { user: legacyUser },
    { headers: { "Cache-Control": "no-store" } }
  );
}

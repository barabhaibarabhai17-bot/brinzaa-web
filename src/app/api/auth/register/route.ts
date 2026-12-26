import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registerLocalUser } from "@/lib/db";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required").max(120),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().max(25).optional().default(""),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details." },
        { status: 400 }
      );
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            data: {
              full_name: parsed.data.full_name,
              phone: parsed.data.phone,
            },
          },
        });
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        return NextResponse.json(
          {
            user: data.user
              ? {
                  id: data.user.id,
                  email: data.user.email,
                  full_name: parsed.data.full_name,
                  role: "customer",
                }
              : null,
            message:
              "Account created. If email confirmation is enabled, check your inbox.",
          },
          { status: 201 }
        );
      }
    }

    const user = await registerLocalUser(parsed.data);
    const token = createSessionToken({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      role: user.role,
    });

    const isHttps =
      req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" ||
      req.url.startsWith("https://");
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isHttps ? "none" : "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 400 }
    );
  }
}

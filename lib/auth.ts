import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserById } from "@/config/users";

const COOKIE_NAME = "skill-user";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const userId = cookieStore.get(COOKIE_NAME)?.value;

  return userId ? getUserById(userId) : null;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function login(formData: FormData) {
  "use server";

  const userId = formData.get("userId");
  const user = typeof userId === "string" ? getUserById(userId) : null;

  if (!user) {
    redirect("/login?error=choose-user");
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  redirect("/organisasjon");
}

export async function logout() {
  "use server";

  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);

  redirect("/login");
}
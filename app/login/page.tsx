import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, login } from "@/lib/auth";
import { users } from "@/config/users";
import { departmentName } from "@/config/organization";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const currentUser = await getCurrentUser();

  if (currentUser) {
    redirect("/organisasjon");
  }

  const { error } = await searchParams;

  return (
    <main className="login-page">
      <header className="login-header">
        <Link href="/" className="brand" aria-label="TM Skills Portal">
          <span className="brand-mark" aria-hidden="true">TM</span>
          <span className="brand-name">Skills Portal</span>
        </Link>
      </header>

      <section className="login-content" aria-labelledby="login-title">
        <p className="eyebrow">TM SKILLS / INNLOGGING</p>
        <h1 id="login-title">Velkommen tilbake.</h1>
        <p className="login-intro">
          Velg profilen din for å åpne Skills Portal.
        </p>

        <form action={login} className="login-form">
          <label htmlFor="userId">Bruker</label>
          <select id="userId" name="userId" defaultValue="" required>
            <option value="" disabled>Velg bruker</option>
            {Array.from(new Set(users.map((user) => user.role))).map((role) => (
              <optgroup key={role} label={departmentName(role)}>
                {users
                  .filter((user) => user.role === role)
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}, {user.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button className="primary-link login-submit" type="submit">
            Logg inn <span aria-hidden="true">→</span>
          </button>
          {error === "choose-user" && (
            <p className="login-error" role="alert">
              Velg en bruker fra listen for å logge inn.
            </p>
          )}
        </form>

        <p className="login-note">Demoinnlogging for TM Skills Portal.</p>
      </section>
    </main>
  );
}
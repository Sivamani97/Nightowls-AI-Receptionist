import { env } from "../src/config/environment.js";
import { supabase } from "../src/config/supabase.js";

async function listAllAuthUsers() {
  const users = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error(`Failed to list Supabase Auth users: ${error.message}`);
    }

    const batch = data?.users || [];
    users.push(...batch);

    if (batch.length < perPage) {
      break;
    }
    page += 1;
  }

  return users;
}

async function main() {
  if (!env.adminEmails.length) {
    console.error(
      "No emails found in ADMIN_EMAILS. Set ADMIN_EMAILS in backend/.env before running bootstrapAdmin."
    );
    process.exit(1);
  }

  const targetEmails = new Set(env.adminEmails);
  const authUsers = await listAllAuthUsers();
  const byEmail = new Map();

  for (const authUser of authUsers) {
    if (typeof authUser.email === "string") {
      byEmail.set(authUser.email.trim().toLowerCase(), authUser);
    }
  }

  let upsertedCount = 0;
  const missingEmails = [];

  for (const email of targetEmails) {
    const matched = byEmail.get(email);
    if (!matched) {
      missingEmails.push(email);
      continue;
    }

    const { error } = await supabase.from("admin_users").upsert(
      {
        user_id: matched.id,
        email,
        role: "admin",
        is_active: true,
      },
      { onConflict: "user_id" }
    );

    if (error) {
      throw new Error(`Failed to upsert admin_users for ${email}: ${error.message}`);
    }

    upsertedCount += 1;
    console.log(`Bootstrapped active admin: ${email} (${matched.id})`);
  }

  if (missingEmails.length > 0) {
    console.warn(
      `No Supabase Auth user found for: ${missingEmails.join(", ")}. Create them in Supabase Authentication -> Users first, then re-run.`
    );
  }

  console.log(`Done. Bootstrapped ${upsertedCount} admin user(s).`);
}

main().catch((err) => {
  console.error("Bootstrap failed:", err.message || err);
  process.exit(1);
});

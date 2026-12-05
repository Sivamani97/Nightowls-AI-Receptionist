import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Moon, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ErrorMessage } from "../components/ui/ErrorMessage";
import { Input } from "../components/ui/Input";
import { Spinner } from "../components/ui/Spinner";

export function LoginPage() {
  const { session, isAdmin, loading, authError, clearAuthError, signIn } =
    useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base p-4">
        <Spinner size="lg" />
      </div>
    );
  }

  if (session && isAdmin) {
    return <Navigate to="/" replace />;
  }

  const displayedError = formError || authError;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    clearAuthError();

    if (!email.trim() || !password) {
      setFormError("Please enter your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setFormError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-base px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="mx-auto mt-16 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-brand/30 bg-brand-subtle text-brand shadow-sm">
            <Moon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">
            Nightowls
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            AI Receptionist · Administrator Sign In
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {displayedError && <ErrorMessage message={displayedError} />}

            <Input
              label="Admin email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="admin@nightowls.ai"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />

            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </Card>

        <div className="flex items-center justify-center gap-1.5 text-xs text-ink-dim">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>Private administrator console · Authorised access only</span>
        </div>
      </div>
    </div>
  );
}

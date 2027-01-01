import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, X } from "lucide-react";
import "./auth.css";

type Learner = { id: string; email: string; displayName: string; createdAt: string };
type Props = {
  apiBase: string;
  mode: "login" | "register";
  onModeChange: (mode: "login" | "register") => void;
  onClose: () => void;
  onAuthenticated: (learner: Learner) => void;
};

export function AuthPanel({ apiBase, mode, onModeChange, onClose, onAuthenticated }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${apiBase}/api/v1/auth/${mode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...(mode === "register" ? { displayName } : {}) }),
      });
      const data = await response.json() as { learner?: Learner; error?: { message?: string } };
      if (!response.ok || !data.learner) throw new Error(data.error?.message ?? "We couldn't complete that request.");
      onAuthenticated(data.learner);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The service could not be reached. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="auth-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
      <div className="auth-mark">t<span>.</span></div>
      <div className="kicker">YOUR TOEFL JOURNEY</div>
      <h2 id="auth-title">{mode === "register" ? "Create your learning space." : "Welcome back."}</h2>
      <p>{mode === "register" ? "Save your progress and keep your preparation moving." : "Sign in to continue where you left off."}</p>
      <form onSubmit={submit}>
        {mode === "register" && <label>Display name<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={60} required autoComplete="name" placeholder="How should we call you?"/></label>}
        <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required autoComplete="email" placeholder="you@example.com"/></label>
        <label>Password<span className="auth-password"><input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === "register" ? 12 : 1} maxLength={128} required autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={mode === "register" ? "At least 12 characters" : "Your password"}/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="button primary auth-submit" disabled={busy || !apiBase}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"} <ArrowRight size={16}/></button>
      </form>
      <div className="auth-switch">{mode === "register" ? "Already have an account?" : "New to Testora?"} <button onClick={() => { setError(""); onModeChange(mode === "register" ? "login" : "register"); }}>{mode === "register" ? "Sign in" : "Create account"}</button></div>
      <small className="auth-privacy">Your password is securely hashed. Your account data is used to save your learning progress.</small>
    </section>
  </div>;
}

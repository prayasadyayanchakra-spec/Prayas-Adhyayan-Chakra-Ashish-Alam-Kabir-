import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return <main className="auth-page"><div className="auth-card"><a href="/" className="auth-back">← Back to PACB</a><p className="eyebrow">Secure access</p><h1>Sign in to your <em>portal.</em></h1><p>Students, teachers, school administrators and superadmins use the same secure sign-in.</p><LoginForm /></div></main>;
}

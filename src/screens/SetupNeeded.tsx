import { envProblems } from '../lib/env';

/** Shown until .env.local has the Supabase URL and anon key. */
export default function SetupNeeded() {
  return (
    <main className="auth">
      <h2>Almost ready</h2>
      <p className="lead">The app isn’t connected to Supabase yet.</p>
      <div className="notice error">
        {envProblems().map((p) => (
          <div key={p}>{p}</div>
        ))}
      </div>
      <ol className="hint" style={{ lineHeight: 1.6, paddingLeft: 20 }}>
        <li>Copy <code>.env.example</code> to <code>.env.local</code> in the project folder.</li>
        <li>Paste your Project URL and anon (publishable) key from Supabase → Project Settings → API.</li>
        <li>Restart <code>npm run dev</code> (or rebuild).</li>
      </ol>
    </main>
  );
}

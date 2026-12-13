import { useState } from 'react';
import { useProfile } from '../../auth/AuthProvider';
import { sendSuggestion } from '../../lib/data/suggestions';
import { Sheet, TopBar } from '../../components/Sheet';
import { Notice } from '../../components/ui';

/** "💡 Suggest": anyone can send an idea or problem to the account owners. */
export function SuggestSheet({ onClose }: { onClose: () => void }) {
  const me = useProfile();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function send() {
    setError('');
    try {
      await sendSuggestion(me.id, text);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (sent) {
    return (
      <Sheet label="Suggestion sent" onClose={onClose}>
        <div className="center">
          <h2>Thank you!</h2>
          <p className="hint">
            Your suggestion {navigator.onLine ? 'was sent' : 'will be sent when you’re back online'} to the account owners.
          </p>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet label="Suggestion" onClose={onClose}>
      <TopBar
        left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>}
        title="Suggestion"
        right={<button type="button" className="linkbtn strong" disabled={!text.trim()} onClick={() => void send()}>Send</button>}
      />
      <div className="field">
        <label htmlFor="sug">What would you like to suggest?</label>
        <textarea id="sug" className="input" rows={8} autoFocus maxLength={5000} placeholder="An idea, a problem, a work type to add…" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <p className="hint">Only the account owners see suggestions.</p>
      <Notice kind="error">{error}</Notice>
    </Sheet>
  );
}

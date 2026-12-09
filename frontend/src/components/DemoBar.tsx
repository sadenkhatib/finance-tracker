/** Full-width strip shown above the app in demo mode. */
export function DemoBar({ onSignUp, onExit }: { onSignUp: () => void; onExit: () => void }) {
  return (
    <div className="demo-bar" role="status">
      <span>
        <strong>You're viewing a demo</strong><span className="demo-extra"> with sample data. Nothing you change is saved.</span>
      </span>
      <span style={{ display: 'inline-flex', gap: 8 }}>
        <button type="button" className="btn btn-primary btn-sm demo-extra" onClick={onSignUp}>
          Create an account
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onExit}>
          Leave demo
        </button>
      </span>
    </div>
  );
}

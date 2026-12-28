export function RecordingNotice({ solo = false }: { solo?: boolean }) {
  return (
    <div className="recording">
      <p className="h3">What a {solo ? 'run' : 'duel'} records</p>
      <ul>
        {solo ? (
          <li>Your editor, every few seconds, for the replay. Anyone with an account can watch it once the run is over.</li>
        ) : (
          <>
            <li>Your editor, every few seconds. Your opponent never sees it live. After the duel anyone with an account can watch the replay.</li>
            <li>The size of pastes of 40 characters or more. Never the text, and not when you move your own code.</li>
            <li>How long this tab was in the background, and whether the duel is open in more than one tab.</li>
          </>
        )}
        <li>If you solve the problem, someone may race your recording later. They see your name, the date and when your tests passed, and your code only after their run. You can turn this off under Settings, Your data.</li>
      </ul>
      {!solo && <p>Pastes and time away are signals for a person to look at. They never decide a result.</p>}
    </div>
  );
}

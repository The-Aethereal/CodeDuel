export function RecordingNotice() {
  return (
    <div className="recording">
      <p className="h3">What a duel records</p>
      <ul>
        <li>Your editor, every few seconds, so both of you can watch the replay afterwards. Your opponent never sees it live.</li>
        <li>The size of pastes of 40 characters or more. Never the text, and not when you move your own code.</li>
        <li>How long this tab was in the background, and whether the duel is open in more than one tab.</li>
      </ul>
      <p>These are signals for a person to look at. They never decide a result.</p>
    </div>
  );
}

export function RecordingNotice() {
  return (
    <div className="max-w-[62ch] text-xs leading-5 text-muted">
      <p className="font-medium text-fg">What a duel records</p>
      <ul className="mt-1 list-[square] space-y-0.5 pl-4 marker:text-faint">
        <li>Your editor, every few seconds, so both of you can watch the replay afterwards. Your opponent never sees it live.</li>
        <li>The size of pastes of 40 characters or more. Never the text, and not when you move your own code.</li>
        <li>How long this tab was in the background, and whether the duel is open in more than one tab.</li>
      </ul>
      <p className="mt-1">These are signals for a person to look at. They never decide a result.</p>
    </div>
  );
}

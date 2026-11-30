const money = (n: number) => `$${n.toLocaleString('en-US')}`

/** The fundraising bar on the home and Donate pages, with how much is left to raise. */
export function CampaignProgress({ raised, goal, heading }: { raised: number; goal: number; heading?: string }) {
  if (goal <= 0) return null
  const shown = Math.min(raised, goal)
  const pct = Math.round((shown / goal) * 100)
  const left = goal - raised
  return (
    <div className="progress" aria-label={`${money(shown)} raised of ${money(goal)} goal`}>
      {heading && <p className="eyebrow">{heading}</p>}
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="progress-label">
        <strong>{money(shown)}</strong> raised of {money(goal)}
        {left > 0 ? (
          <span className="progress-left">Only {money(left)} to go!</span>
        ) : (
          <span className="progress-left">Goal reached. Thank you!</span>
        )}
      </p>
    </div>
  )
}

import { Bell, CalendarClock, CheckCircle2, MessageSquare, Target, TrendingUp } from 'lucide-react'
import { calculateLeadScore } from '../utils/leadScoring'
import { getFollowUpSchedule } from '../utils/followUpSequence'

type Lead = {
  id: string | number
  company?: string | null
  status?: string | null
  next_follow_up?: string | null
  email?: string | null
  instagram?: string | null
  phone?: string | null
  website?: string | null
  niche?: string | null
  deal_value?: number | string | null
  score?: number | null
  score_tier?: string | null
  initial_outreach?: { sent_at?: string | null; status?: string | null } | null
  follow_ups?: Array<{ sequence_number: number; scheduled_for: string | null; sent_at: string | null; status: string; channel: string | null; message_text: string | null }>
  sequence_status?: string | null
}

type Metrics = {
  active?: number
  pipeline?: number
  won?: number
  due?: number
}

type FollowUps = {
  overdue?: Lead[]
  today?: Lead[]
  upcoming?: Lead[]
}

type ActionCenterProps = {
  onReviewFollowUp?: (lead: Lead) => void
  leads: Lead[]
  metrics?: Metrics
  followUps?: FollowUps
  openActivity: (lead: Lead) => void
  openOutreach: (lead: Lead) => void
  setForm: (value: Record<string, unknown>) => void
  setModal: (value: boolean) => void
  empty: Record<string, unknown>
  money: (value: number) => string
}

const STAGE_PRIORITY: Record<string, number> = {
  'Proposal Sent': 5,
  Interested: 4,
  Replied: 3,
  Contacted: 2,
  'New Lead': 1,
}

function followUpPriority(lead: Lead) {
  const status = getFollowUpSchedule(lead)[0]?.status
  if (status === 'overdue') return 3
  if (status === 'due') return 2
  if (status === 'upcoming') return 1
  return 0
}

export function ActionCenter({ leads, metrics, followUps, openActivity, onReviewFollowUp = () => {}, openOutreach, setForm, setModal, empty, money }: ActionCenterProps) {
  const overdue: Lead[] = followUps?.overdue || []
  const today: Lead[] = followUps?.today || []
  const activeNeedingAction = leads
    .filter(lead => !['Won', 'Lost'].includes(lead.status || 'New Lead'))
    .filter(lead => ['New Lead', 'Contacted', 'Replied', 'Interested', 'Proposal Sent'].includes(lead.status || 'New Lead'))
    .map(lead => ({ lead, score: lead.score ?? calculateLeadScore(lead).score, tier: lead.score_tier || calculateLeadScore(lead).scoreTier }))
    // Buyer intent and an active promised next step outrank an unqualified high-fit score.
    .sort((a, b) =>
      (STAGE_PRIORITY[b.lead.status || 'New Lead'] || 0) - (STAGE_PRIORITY[a.lead.status || 'New Lead'] || 0) ||
      followUpPriority(b.lead) - followUpPriority(a.lead) ||
      b.score - a.score ||
      Number(b.lead.deal_value || 0) - Number(a.lead.deal_value || 0)
    )
    .slice(0, 3)

  const priority = activeNeedingAction.map(({ lead, score, tier }) => ({
    lead,
    score,
    tier,
    label: (()=>{const schedule=getFollowUpSchedule(lead);const next=schedule[0];return next ? (next.status==='overdue'?'Follow-up overdue':next.status==='due'?'Follow-up due':'Follow-up scheduled') : lead.status === 'Proposal Sent' ? 'Proposal follow-up' : lead.status === 'Interested' ? 'Interested lead' : 'Outreach needed'})(),
    tone: tier === 'Hot' ? 'danger' : tier === 'Warm' ? 'warning' : 'neutral'
  }))

  const actionCount = overdue.length + today.length
  const pipelineValue = Number(metrics?.pipeline || 0)

  return (
    <section className="panel actionCenter">
      <div className="panelHead panelHeadStack">
        <div>
          <div className="eyebrow">TODAY'S FOCUS</div>
          <h2>Next best actions</h2>
          <p>Prioritize buyer intent and active next steps before cold lead scores.</p>
        </div>
        <span className="panelBadge"><Target /> {priority.length ? `Top ${priority.length} priorities` : 'All clear'}</span>
      </div>

      <div className="actionStats">
        <div><span><Bell /> Follow-ups</span><strong>{actionCount}</strong><small>{overdue.length ? `${overdue.length} overdue` : 'Nothing overdue'}</small></div>
        <div><span><TrendingUp /> Open pipeline</span><strong>{money(pipelineValue)}</strong><small>{metrics?.active || 0} active leads</small></div>
        <div><span><CheckCircle2 /> Closed revenue</span><strong>{money(metrics?.won || 0)}</strong><small>Won deals</small></div>
      </div>

      <div className="actionBody">
        <div className="actionList">
          {priority.length ? priority.map(({ lead, label, tone, score, tier }) => (
            <div className={`actionItem action-${tone}`} key={lead.id}>
              <div className="actionScore"><span className={`scoreBadge score-${tier.toLowerCase()}`}>{tier==='Hot'?'🔥':tier==='Warm'?'⚡':'❄️'} <b>{score}</b></span></div><div className="actionIcon">{label.includes('follow-up') || label.includes('Due') ? <CalendarClock /> : <MessageSquare />}</div>
              <div className="actionMain">
                <strong>{(lead.company || 'Unnamed lead').replace(/\\s*[—-]\\s*Website\\s*$/i, '')}</strong>
                <small>{label}{getFollowUpSchedule(lead)[0]?.scheduled_for ? ` · ${new Date(getFollowUpSchedule(lead)[0].scheduled_for).toLocaleDateString('en-NG')}` : ''} · Score {score}</small>
              </div>
              <div className="actionButtons">
                <button className="secondary" onClick={() => openActivity(lead)}>Activity</button>{getFollowUpSchedule(lead).length ? <button className="primary" onClick={() => onReviewFollowUp(lead)}>Review follow-up</button> : null}
                {lead.email || lead.instagram || lead.phone ? <button className="primary" onClick={() => openOutreach(lead)}>Outreach</button> : null}
              </div>
            </div>
          )) : (
            <div className="actionEmpty">
              <CheckCircle2 />
              <strong>No urgent actions right now</strong>
              <span>Add a lead or review the pipeline when you're ready.</span>
              <button className="primary" onClick={() => { setForm({ ...empty }); setModal(true) }}>Add a lead</button>
            </div>
          )}
        </div>

        <div className="actionFooter">
          <span>{followUps?.upcoming?.length || 0} upcoming follow-ups scheduled</span>
          <button className="secondary" onClick={() => document.getElementById('leads')?.scrollIntoView({ behavior: 'smooth' })}>Review pipeline</button>
        </div>
      </div>
    </section>
  )
}

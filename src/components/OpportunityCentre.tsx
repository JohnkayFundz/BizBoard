import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import './OpportunityCentre.css'
import { BriefcaseBusiness, CalendarDays, Download, Plus, RefreshCw, Search, X } from 'lucide-react'

const CATEGORIES = [
  ['paying_client', 'Paying clients'],
  ['job_contract', 'Jobs & contracts'],
  ['collaborator', 'Collaborators'],
  ['sponsor_partner', 'Sponsors & strategic partners'],
  ['grant_programme', 'Grants & programmes'],
  ['loan_financing', 'Loans & financing'],
] as const

const STATUSES = [
  ['saved', 'Saved'], ['researching', 'Researching'], ['qualified', 'Qualified'],
  ['preparing', 'Preparing'], ['applied', 'Applied'], ['in_discussion', 'In discussion'],
  ['offer_received', 'Offer received'], ['won', 'Won'], ['declined', 'Declined'],
  ['not_eligible', 'Not eligible'], ['on_hold', 'On hold'], ['closed', 'Closed'],
] as const

type Opportunity = {
  id: number
  owner_id: string
  category: string
  title: string
  organisation: string | null
  status: string
  estimated_value: number | null
  currency: string
  deadline: string | null
  next_action: string | null
  next_action_at: string | null
  linked_lead_id: number | null
  source_url: string | null
  details: Record<string, unknown>
  notes: string
  created_at: string
  updated_at: string
}

type Lead = { id: number | string; company?: string | null }

type Draft = {
  category: string; title: string; organisation: string; status: string
  estimated_value: string; currency: string; deadline: string; next_action: string
  next_action_at: string; linked_lead_id: string; source_url: string; notes: string
}

const emptyDraft: Draft = {
  category: 'paying_client', title: '', organisation: '', status: 'saved',
  estimated_value: '', currency: 'NGN', deadline: '', next_action: '',
  next_action_at: '', linked_lead_id: '', source_url: '', notes: '',
}

const categoryLabel = (value: string) => CATEGORIES.find(([key]) => key === value)?.[1] || value
const statusLabel = (value: string) => STATUSES.find(([key]) => key === value)?.[1] || value
const money = (value: number | null, currency: string) => value == null ? '—' : new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
const dateLabel = (value: string | null) => value ? new Date(value + 'T00:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No deadline'

export function OpportunityCentre({ supabase, ownerId, leads = [] }: { supabase: any; ownerId: string; leads?: Lead[] }) {
  const [items, setItems] = useState<Opportunity[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)

  async function load() {
    setLoading(true)
    setError('')
    const { data, error: loadError } = await supabase.from('crm_opportunities').select('*').order('updated_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setItems((data || []) as Opportunity[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [ownerId])

  const filtered = useMemo(() => items.filter(item => {
    const haystack = [item.title, item.organisation, item.notes, item.next_action].filter(Boolean).join(' ').toLowerCase()
    return (category === 'all' || item.category === category)
      && (status === 'all' || item.status === status)
      && (!query.trim() || haystack.includes(query.trim().toLowerCase()))
  }), [items, category, status, query])

  const totals = useMemo(() => ({
    total: items.length,
    active: items.filter(item => !['won', 'declined', 'not_eligible', 'closed'].includes(item.status)).length,
    due: items.filter(item => item.deadline && item.deadline < new Date().toISOString().slice(0, 10) && !['won', 'declined', 'not_eligible', 'closed'].includes(item.status)).length,
    value: items.filter(item => item.currency === 'NGN').reduce((sum, item) => sum + Number(item.estimated_value || 0), 0),
  }), [items])

  function startNew() {
    setEditing(null); setDraft(emptyDraft); setError(''); setShowForm(true)
  }

  function startEdit(item: Opportunity) {
    setEditing(item.id)
    setDraft({
      category: item.category, title: item.title, organisation: item.organisation || '',
      status: item.status, estimated_value: item.estimated_value == null ? '' : String(item.estimated_value),
      currency: item.currency || 'NGN', deadline: item.deadline || '', next_action: item.next_action || '',
      next_action_at: item.next_action_at ? item.next_action_at.slice(0, 16) : '',
      linked_lead_id: item.linked_lead_id == null ? '' : String(item.linked_lead_id),
      source_url: item.source_url || '', notes: item.notes || '',
    })
    setError(''); setShowForm(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.title.trim()) return
    setSaving(true); setError(''); setNotice('')
    const payload = {
      category: draft.category, title: draft.title.trim(), organisation: draft.organisation.trim() || null,
      status: draft.status, estimated_value: draft.estimated_value === '' ? null : Number(draft.estimated_value),
      currency: draft.currency.toUpperCase(), deadline: draft.deadline || null,
      next_action: draft.next_action.trim() || null,
      next_action_at: draft.next_action_at ? new Date(draft.next_action_at).toISOString() : null,
      linked_lead_id: draft.linked_lead_id ? Number(draft.linked_lead_id) : null,
      source_url: draft.source_url.trim() || null, notes: draft.notes.trim(),
      updated_at: new Date().toISOString(),
    }
    const request = editing
      ? supabase.from('crm_opportunities').update(payload).eq('id', editing).eq('owner_id', ownerId)
      : supabase.from('crm_opportunities').insert({ ...payload, owner_id: ownerId })
    const { error: saveError } = await request
    if (saveError) setError(saveError.message)
    else { setNotice(editing ? 'Opportunity updated.' : 'Opportunity saved.'); setShowForm(false); setDraft(emptyDraft); setEditing(null); await load() }
    setSaving(false)
  }

  async function remove(item: Opportunity) {
    if (!window.confirm('Delete this opportunity? This cannot be undone.')) return
    const { error: deleteError } = await supabase.from('crm_opportunities').delete().eq('id', item.id).eq('owner_id', ownerId)
    if (deleteError) setError(deleteError.message)
    else { setNotice('Opportunity deleted.'); await load() }
  }

  function exportCsv() {
    const columns = ['title','category','organisation','status','estimated_value','currency','deadline','next_action','next_action_at','source_url','notes']
    const escape = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
    const rows = [columns.join(','), ...filtered.map(item => columns.map(key => escape((item as any)[key])).join(','))]
    const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'johnkay-opportunities.csv'; anchor.click(); URL.revokeObjectURL(url)
  }

  return (
    <section className="opportunity-centre panel" id="opportunities">
      <div className="panelHead opportunity-head">
        <div><span className="eyebrow">PRIVATE WORKSPACE</span><h2><BriefcaseBusiness size={22}/> Opportunity Centre</h2><p>Manage clients, work, partnerships, programmes and financing in one place.</p></div>
        <div className="opportunity-actions"><button type="button" className="secondary" onClick={exportCsv} disabled={!filtered.length}><Download size={16}/> Export</button><button type="button" className="primary" onClick={startNew}><Plus size={16}/> Add opportunity</button></div>
      </div>

      <div className="opportunity-stats">
        <div><small>Total opportunities</small><strong>{totals.total}</strong></div>
        <div><small>Active</small><strong>{totals.active}</strong></div>
        <div><small>Past deadlines</small><strong>{totals.due}</strong></div>
        <div><small>Estimated value (NGN)</small><strong>{money(totals.value, 'NGN')}</strong></div>
      </div>

      {notice && <div className="opportunity-notice" role="status">{notice}</div>}
      {error && <div className="opportunity-error" role="alert">{error}</div>}

      {showForm && <form className="opportunity-form" onSubmit={save}>
        <div className="opportunity-form-head"><h3>{editing ? 'Edit opportunity' : 'New opportunity'}</h3><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><X size={18}/></button></div>
        <div className="opportunity-form-grid">
          <label>Category<select value={draft.category} onChange={e=>setDraft(x=>({...x,category:e.target.value}))}>{CATEGORIES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label>Status<select value={draft.status} onChange={e=>setDraft(x=>({...x,status:e.target.value}))}>{STATUSES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label className="wide-field">Title *<input required maxLength={240} value={draft.title} onChange={e=>setDraft(x=>({...x,title:e.target.value}))} placeholder="e.g. Website audit contract"/></label>
          <label>Organisation<input maxLength={240} value={draft.organisation} onChange={e=>setDraft(x=>({...x,organisation:e.target.value}))} placeholder="Company or programme"/></label>
          <label>Estimated value<input type="number" min="0" step="0.01" value={draft.estimated_value} onChange={e=>setDraft(x=>({...x,estimated_value:e.target.value}))} placeholder="Optional"/></label>
          <label>Currency<input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" value={draft.currency} onChange={e=>setDraft(x=>({...x,currency:e.target.value.toUpperCase()}))}/></label>
          <label>Deadline<input type="date" value={draft.deadline} onChange={e=>setDraft(x=>({...x,deadline:e.target.value}))}/></label>
          <label>Next action<input maxLength={500} value={draft.next_action} onChange={e=>setDraft(x=>({...x,next_action:e.target.value}))} placeholder="What needs to happen next?"/></label>
          <label>Next action date<input type="datetime-local" value={draft.next_action_at} onChange={e=>setDraft(x=>({...x,next_action_at:e.target.value}))}/></label>
          <label>Link to existing lead<select value={draft.linked_lead_id} onChange={e=>setDraft(x=>({...x,linked_lead_id:e.target.value}))}><option value="">No linked lead</option>{leads.map(lead=><option key={lead.id} value={lead.id}>{lead.company || 'Untitled lead'} · #{lead.id}</option>)}</select></label>
          <label className="wide-field">Source URL<input type="url" maxLength={2048} value={draft.source_url} onChange={e=>setDraft(x=>({...x,source_url:e.target.value}))} placeholder="https://…"/></label>
          <label className="wide-field">Notes<textarea rows={3} value={draft.notes} onChange={e=>setDraft(x=>({...x,notes:e.target.value}))} placeholder="Eligibility, requirements, terms, contacts, research and context…"/></label>
        </div>
        <div className="opportunity-form-actions"><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button><button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save opportunity'}</button></div>
      </form>}

      <div className="opportunity-filters">
        <label className="opportunity-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search opportunities…"/></label>
        <select aria-label="Filter by category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
        <select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{STATUSES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      </div>

      {loading ? <div className="opportunity-empty"><RefreshCw className="spin"/> Loading opportunities…</div> : !filtered.length ? <div className="opportunity-empty"><CalendarDays/><strong>No opportunities yet</strong><span>Add an opportunity to start building your 2027 pipeline.</span><button type="button" className="primary" onClick={startNew}><Plus size={16}/> Add first opportunity</button></div> : (
        <div className="opportunity-list">{filtered.map(item=><article className="opportunity-item" key={item.id}>
          <div className="opportunity-item-main"><div className="opportunity-item-top"><span className="opportunity-category">{categoryLabel(item.category)}</span><span className={'opportunity-status status-'+item.status}>{statusLabel(item.status)}</span></div><h3>{item.title}</h3><p>{item.organisation || 'Independent opportunity'}{item.linked_lead_id ? ' · Linked to CRM lead' : ''}</p>
            <div className="opportunity-meta"><span><CalendarDays size={14}/> {dateLabel(item.deadline)}</span><span>{money(item.estimated_value, item.currency)}</span>{item.next_action && <span>Next: {item.next_action}{item.next_action_at ? ' · '+new Date(item.next_action_at).toLocaleString('en-NG') : ''}</span>}</div>
          </div><div className="opportunity-item-actions"><button type="button" className="secondary" onClick={()=>startEdit(item)}>Edit</button><button type="button" className="text-danger" onClick={()=>remove(item)}>Delete</button></div>
        </article>)}</div>
      )}
    </section>
  )
}

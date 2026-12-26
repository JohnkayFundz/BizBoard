import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { ActionCenter } from '../components/ActionCenter'

describe('Action Center prioritization', () => {
  it('ranks buyer intent ahead of a higher cold-fit score', () => {
    const { container } = render(
      <ActionCenter
        leads={[
          { id: 1, company: 'High-fit cold lead', status: 'Contacted', score: 95, score_tier: 'Hot', sequence_status: 'paused' },
          { id: 2, company: 'Interested prospect', status: 'Interested', score: 45, score_tier: 'Warm', sequence_status: 'paused' },
          { id: 3, company: 'Proposal waiting', status: 'Proposal Sent', score: 40, score_tier: 'Warm', sequence_status: 'paused' },
        ]}
        metrics={{ active: 3, pipeline: 300000, won: 0, due: 0 }}
        followUps={{ overdue: [], today: [], upcoming: [] }}
        openActivity={vi.fn()}
        openOutreach={vi.fn()}
        setForm={vi.fn()}
        setModal={vi.fn()}
        empty={{}}
        money={value => `₦${value.toLocaleString('en-NG')}`}
      />
    )

    const names = Array.from(container.querySelectorAll('.actionMain strong')).map(node => node.textContent)
    expect(names).toEqual(['Proposal waiting', 'Interested prospect', 'High-fit cold lead'])
  })
})

import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FollowUpQueue } from '../components/FollowUpQueue'

describe('Follow-up Queue', () => {
  it('keeps paused historical dates out of the active queue and offers review instead', async () => {
    const user = userEvent.setup()
    const onSelectLead = vi.fn()
    const { container } = render(
      <FollowUpQueue
        leads={[
          {
            id: 1,
            company: 'Active Prospect',
            status: 'Contacted',
            sequence_status: 'active',
            next_follow_up: '2026-12-20',
            email: 'active@example.com',
          },
          {
            id: 2,
            company: 'Paused Prospect',
            status: 'Contacted',
            sequence_status: 'paused',
            next_followup_date: '2026-10-05T08:00:00.000Z',
            email: 'paused@example.com',
          },
        ]}
        onSelectLead={onSelectLead}
        money={value => `₦${Number(value || 0).toLocaleString('en-NG')}`}
      />
    )

    const activeSection = container.querySelector('#follow-up-queue')
    expect(activeSection).toBeTruthy()
    expect(within(activeSection as HTMLElement).getByText('1 active')).toBeInTheDocument()
    expect(within(activeSection as HTMLElement).getByText('Active Prospect')).toBeInTheDocument()
    expect(within(activeSection as HTMLElement).getByText('Paused follow-ups')).toBeInTheDocument()
    expect(within(activeSection as HTMLElement).getByText('Paused Prospect')).toBeInTheDocument()
    expect(within(activeSection as HTMLElement).getByText(/not active tasks/i)).toBeInTheDocument()

    await user.click(within(activeSection as HTMLElement).getByRole('button', { name: 'Review lead' }))
    expect(onSelectLead).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
  })
})

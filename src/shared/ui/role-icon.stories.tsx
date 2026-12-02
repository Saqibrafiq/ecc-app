import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { PLAYING_ROLES, RoleIcon } from './role-icon'

const meta = {
  title: 'Shared/RoleIcon',
  component: RoleIcon,
  args: { kind: 'batter', label: 'Batter' },
  argTypes: { kind: { control: 'inline-radio', options: PLAYING_ROLES } },
} satisfies Meta<typeof RoleIcon>

export default meta

type Story = StoryObj<typeof meta>

export const Batter: Story = {}

/** Every role, at list size and larger. */
export const All: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      {(['size-5', 'size-8'] as const).map((size) => (
        <div key={size} className="flex items-center gap-4 text-text-default">
          {PLAYING_ROLES.map((role) => (
            <span key={role} className="flex flex-col items-center gap-1 text-xs">
              <RoleIcon kind={role} label={role} className={size} />
              {role}
            </span>
          ))}
        </div>
      ))}
    </div>
  ),
}

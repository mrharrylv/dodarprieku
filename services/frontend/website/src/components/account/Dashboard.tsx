import { useTranslation } from 'react-i18next'

import type { AccountView, Me } from '@shared/contracts'

import { Button } from '@/components/ui/Button'
import { ListRequestPanel } from './ListRequestPanel'
import { PledgeList } from './PledgeList'
import { ProfileEditor } from './ProfileEditor'
import { StatsPanel } from './StatsPanel'
import { StatusBanner } from './StatusBanner'

/** The signed-in charity's page: status, numbers, pledges, the editor, the list request, sign-out. */
export const Dashboard = ({
  me,
  account,
  onSaved,
  onSignOut,
  signingOut,
}: {
  me: Me
  account: AccountView
  onSaved: (account: AccountView) => void
  onSignOut: () => void
  signingOut: boolean
}) => {
  const { t } = useTranslation('account')

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-(length:--text-sm) text-(--text-muted)">{t('signedInAs', { email: me.email })}</p>
          <h2 className="font-display text-(length:--text-3xl) text-(--text-primary)">{account.profile.organization.name}</h2>
        </div>
        <Button variant="secondary" loading={signingOut} loadingLabel={t('loggingOut')} onClick={onSignOut}>
          {t('logout')}
        </Button>
      </div>
      <StatusBanner account={account} />
      <StatsPanel account={account} />
      <PledgeList profile={account.profile} />
      <ProfileEditor account={account} onSaved={onSaved} />
      <ListRequestPanel lastRequestAt={account.lastListRequestAt} subscribers={account.stats.subscribers} />
    </div>
  )
}

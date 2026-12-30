import { DashboardTab } from '@/modules/settings/components/dashboard-tab'
import { ProfileTab } from '@/modules/settings/components/profile-tab'
import { SettingsTabs } from '@/modules/settings/components/settings-tabs'
import { PageTitle } from '@/components/ui/page-title'

type Props = { initialTab?: string }

export function SettingsView({ initialTab }: Props) {
    return (
        <div className="space-y-6">
            <PageTitle>Settings</PageTitle>
            <SettingsTabs
                profile={<ProfileTab />}
                dashboard={<DashboardTab />}
                initialTab={initialTab}
            />
        </div>
    )
}

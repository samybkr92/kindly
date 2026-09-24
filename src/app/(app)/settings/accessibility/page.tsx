import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { AccessibilitySettings } from './AccessibilitySettings';

export const metadata = { title: 'Accessibility' };

export default function AccessibilityPage() {
  return (
    <SettingsScreen title={getT()('settings.accessibility')}>
      <AccessibilitySettings />
    </SettingsScreen>
  );
}

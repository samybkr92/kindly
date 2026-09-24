import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { SoundSettings } from './SoundSettings';

export const metadata = { title: 'Sound and vibration' };

export default function SoundPage() {
  return (
    <SettingsScreen title={getT()('settings.sound')}>
      <SoundSettings />
    </SettingsScreen>
  );
}

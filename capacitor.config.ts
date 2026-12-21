import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.omeryasironal.hoppala',
  appName: 'Hoppala',
  webDir: 'dist',
  backgroundColor: '#46b2e2', // the menu's sky: what shows between the launch screen and the first frame
  plugins: {
    SystemBars: { style: 'DARK' }, // light clock and icons, over the sky (iOS) and the ink bars (Android)
  },
};

export default config;

// android:screenOrientation="portrait" неявно требует android.hardware.screen.portrait,
// из-за чего Google Play скрывает приложение на части планшетов, ПК и Android XR.
// Помечаем функцию как необязательную: на этих устройствах приложение тоже ставится.
const { withAndroidManifest } = require('@expo/config-plugins');

const FEATURE = 'android.hardware.screen.portrait';

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    m['uses-feature'] = (m['uses-feature'] || []).filter((f) => f.$['android:name'] !== FEATURE);
    m['uses-feature'].push({ $: { 'android:name': FEATURE, 'android:required': 'false' } });
    return c;
  });

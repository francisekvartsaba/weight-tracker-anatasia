// Релизная подпись своим ключом загрузки (upload key) для Google Play.
// Путь к ключу и пароли НЕ хранятся в проекте: Gradle берёт их из ~/.gradle/gradle.properties (WT_UPLOAD_*).
// Если этих свойств нет, релиз подписывается отладочным ключом, как раньше (сборка не ломается).
// Плагин встраивается в android/app/build.gradle при каждом `npx expo prebuild`, поэтому настройка не слетает.
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARK = 'WT_UPLOAD_STORE_FILE';
const RELEASE_SIGNING = `
        release {
            // Ключ загрузки: путь и пароли — в ~/.gradle/gradle.properties (WT_UPLOAD_*), в репозитории их нет
            if (project.hasProperty('WT_UPLOAD_STORE_FILE')) {
                storeFile file(WT_UPLOAD_STORE_FILE)
                storePassword WT_UPLOAD_STORE_PASSWORD
                keyAlias WT_UPLOAD_KEY_ALIAS
                keyPassword WT_UPLOAD_KEY_PASSWORD
            }
        }`;

function applySigning(src) {
  if (src.includes(MARK)) return src;
  // 1) добавить signingConfigs.release сразу после блока debug
  const withCfg = src.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1${RELEASE_SIGNING}`);
  // 2) в buildTypes.release использовать его, если ключ настроен
  const out = withCfg.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    `$1signingConfig project.hasProperty('${MARK}') ? signingConfigs.release : signingConfigs.debug`,
  );
  if (out === src || !out.includes(`project.hasProperty('${MARK}') ?`)) {
    throw new Error('withReleaseSigning: не удалось встроить подпись в android/app/build.gradle — проверьте шаблон');
  }
  return out;
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (c) => {
    c.modResults.contents = applySigning(c.modResults.contents);
    return c;
  });

module.exports = withReleaseSigning;
module.exports.applySigning = applySigning;

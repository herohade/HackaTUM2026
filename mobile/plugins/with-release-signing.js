// Config plugin: sign Android release builds with our upload key instead of the debug key.
//
// `expo prebuild` generates android/ (never committed). Its release build type uses the
// debug keystore. This plugin appends a block to android/app/build.gradle that, only when
// MEETBALL_UPLOAD_STORE_FILE is set, adds a `release` signingConfig and uses it for release.
// Without it nothing changes, so local dev, `expo run:android` and Expo Go are unaffected.
//
// Each value is read as a Gradle property (-PNAME=... or ~/.gradle/gradle.properties) or
// else as an environment variable of the same name:
//   MEETBALL_UPLOAD_STORE_FILE      absolute path to the .jks keystore
//   MEETBALL_UPLOAD_STORE_PASSWORD
//   MEETBALL_UPLOAD_KEY_ALIAS
//   MEETBALL_UPLOAD_KEY_PASSWORD
// .github/workflows/android-release.yml sets them from repository secrets.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// meetball-release-signing';

const GRADLE = `
${MARKER} (added by mobile/plugins/with-release-signing.js)
def meetballSigning = { String name -> findProperty(name) ?: System.getenv(name) }
if (meetballSigning('MEETBALL_UPLOAD_STORE_FILE')) {
    android.signingConfigs.create('release') {
        storeFile file(meetballSigning('MEETBALL_UPLOAD_STORE_FILE'))
        storePassword meetballSigning('MEETBALL_UPLOAD_STORE_PASSWORD')
        keyAlias meetballSigning('MEETBALL_UPLOAD_KEY_ALIAS')
        keyPassword meetballSigning('MEETBALL_UPLOAD_KEY_PASSWORD')
    }
    android.buildTypes.release.signingConfig android.signingConfigs.release
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('with-release-signing: expected a Groovy android/app/build.gradle');
    }
    if (!mod.modResults.contents.includes(MARKER)) {
      mod.modResults.contents += GRADLE;
    }
    return mod;
  });
};

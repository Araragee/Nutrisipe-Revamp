const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// three's CJS entry calls process.emitWarning (missing in React Native) and crashes on load.
// Point every `three` import (ours and @react-three/fiber's require) at the ESM build — also keeps one instance.
// (path, not require.resolve: three's "exports" map hides ./build/*)
const threeModule = require('path').resolve(__dirname, 'node_modules/three/build/three.module.js');
config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'three'
    ? { type: 'sourceFile', filePath: threeModule }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;

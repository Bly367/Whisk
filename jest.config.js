process.env.TZ = 'America/Los_Angeles';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/.expo/'],
  moduleNameMapper: {
    '^@/modules/whisk-audio$': '<rootDir>/__mocks__/whisk-audio.ts',
    '^@/(.*)$': '<rootDir>/$1',
    '^@react-native-async-storage/async-storage$':
      '@react-native-async-storage/async-storage/jest/async-storage-mock',
    '^expo-secure-store$': '<rootDir>/__mocks__/expo-secure-store.ts',
    '^whisper\\.rn$': '<rootDir>/__mocks__/whisper.rn.ts',
    '\\.(wav|mp3|m4a)$': '<rootDir>/__mocks__/fileMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@react-native-async-storage/async-storage|expo-secure-store|fast-check|pure-rand)',
  ],
  collectCoverageFrom: [
    'app/**/*.{ts,tsx}',
    'components/**/*.{ts,tsx}',
    'data/**/*.{ts,tsx}',
    'features/**/*.{ts,tsx}',
    'import/**/*.{ts,tsx}',
    'lib/**/*.{ts,tsx}',
    'extension/**/*.{js,ts,tsx}',
    '!**/*.d.ts',
  ],
  clearMocks: true,
  setupFiles: ['<rootDir>/jest.setup.js'],
};

/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// FCM displays the notification payload. Background work never reads account data.
import { getApps } from '@react-native-firebase/app';
if (getApps().some(app => app.name === '[DEFAULT]')) {
  const { getMessaging, setBackgroundMessageHandler } = require('@react-native-firebase/messaging');
  setBackgroundMessageHandler(getMessaging(), async () => {});
}

AppRegistry.registerComponent(appName, () => App);

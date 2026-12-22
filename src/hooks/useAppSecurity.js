import { useEffect } from 'react';
import { useSecurityCheck } from '../utils/deviceSecurityCheck';
import { useScreenSecurity } from './useScreenSecurity';
import { SCREENSHOT_PROTECTION_ENABLED } from '../utils/screenshotProtection';
import { setSecureWindow } from '../utils/windowSecurity';

// Single entry point for all app-level security. Call it once in App.jsx and
// never comment it out: debug builds relax protections automatically via __DEV__.
export const useAppSecurity = () => {
  useSecurityCheck(); // threat detection (root/jailbreak, hooks, debugger, etc.)
  useScreenSecurity(SCREENSHOT_PROTECTION_ENABLED && !__DEV__); // screen-capture blocking (see flag)

  useEffect(() => {
    // MainActivity starts with FLAG_SECURE on, so switching the protection off
    // has to clear it here too.
    if (!SCREENSHOT_PROTECTION_ENABLED) {
      setSecureWindow(false);
    }
  }, []);
};

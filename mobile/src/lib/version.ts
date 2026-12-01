/**
 * App version
 *
 * The version from app.json (shown in Settings and sent with feedback).
 *
 * Exports: APP_VERSION
 */
import Constants from "expo-constants";

export const APP_VERSION = Constants.expoConfig?.version ?? "2.0.0";

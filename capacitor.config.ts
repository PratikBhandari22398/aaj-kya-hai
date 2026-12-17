import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aajkyahai.app",
  appName: "Aaj Kya Hai?",
  webDir: "dist/client",
  server: {
    androidScheme: "https",
  },
};

export default config;

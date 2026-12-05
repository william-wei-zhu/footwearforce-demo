import type { Metadata } from "next";
import copy from "@/content/copy.json";
import { SettingsView } from "@/components/settings-view";

export const metadata: Metadata = { title: copy.settings.heading };

export default function Settings() {
  return <SettingsView />;
}

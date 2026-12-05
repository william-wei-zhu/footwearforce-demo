import type { Metadata } from "next";
import copy from "@/content/copy.json";
import { AccountView } from "@/components/account-view";

export const metadata: Metadata = { title: copy.account.heading };

export default function Account() {
  return <AccountView />;
}

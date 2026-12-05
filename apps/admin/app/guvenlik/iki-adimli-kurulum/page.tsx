import { guardSetupPage } from "@/lib/guard";
import { AdminTotpSetupForm } from "./form";

export default async function Page() {
  await guardSetupPage();
  return <AdminTotpSetupForm />;
}
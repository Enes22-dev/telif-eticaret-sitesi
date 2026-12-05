import { redirectIfAuthenticated } from "@/lib/guard";
import { AdminLoginForm } from "./form";

export default async function Page() {
  await redirectIfAuthenticated();
  return <AdminLoginForm />;
}
import { getLocale } from "@/lib/locale";
import AssignationClient from "@/components/manager/AssignationClient";

// Page d'affectation des tickets (manager/admin) — wrapper serveur pour le locale.
export const instant = false;

export default async function ManagerAssignationPage() {
  const locale = await getLocale();
  return <AssignationClient locale={locale} />;
}

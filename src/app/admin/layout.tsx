import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect("/portal");
  }

  return <AdminShell adminName={user.name}>{children}</AdminShell>;
}

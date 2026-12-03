import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { CustomerShell } from "@/components/customer/CustomerShell";

export default async function CustomerPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "CUSTOMER") {
    redirect("/admin");
  }

  return <CustomerShell userName={user.name}>{children}</CustomerShell>;
}

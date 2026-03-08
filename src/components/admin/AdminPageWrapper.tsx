import { AdminLayout } from "@/components/admin/AdminLayout";

/** Wraps pages that don't include AdminLayout internally */
export function AdminPageWrapper({ children }: { children: React.ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}

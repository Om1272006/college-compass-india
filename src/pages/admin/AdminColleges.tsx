import { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Edit, Trash2, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const PAGE_SIZE = 20;

export default function AdminColleges() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { hasRole } = useAuth();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-colleges", search, page],
    queryFn: async () => {
      let query = supabase
        .from("colleges")
        .select("id, name, city, state, category, type, rating, is_featured, slug", { count: "exact" })
        .order("name")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (search) query = query.ilike("name", `%${search}%`);
      const { data, count, error } = await query;
      if (error) throw error;
      return { colleges: data || [], total: count || 0 };
    },
  });

  const totalPages = Math.ceil((data?.total || 0) / PAGE_SIZE);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("colleges").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Deleted", description: `${name} has been removed.` });
      refetch();
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">College Management</h1>
            <p className="text-sm text-muted-foreground">{data?.total || 0} colleges total</p>
          </div>
          <Button onClick={() => navigate("/admin/colleges/new")}>
            <Plus className="h-4 w-4 mr-1" /> Add College
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search colleges..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="max-w-sm"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Featured</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
                ) : data?.colleges.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No colleges found</TableCell></TableRow>
                ) : (
                  data?.colleges.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium max-w-[250px] truncate">{c.name}</TableCell>
                      <TableCell className="text-muted-foreground">{c.city}, {c.state}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">{c.type || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>
                        {c.rating ? (
                          <span className="flex items-center gap-1 text-sm">
                            <Star className="h-3 w-3 fill-accent text-accent" /> {Number(c.rating).toFixed(1)}
                          </span>
                        ) : "—"}
                      </TableCell>
                      <TableCell>
                        {c.is_featured ? <Badge className="bg-primary text-primary-foreground text-xs">Featured</Badge> : "—"}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => navigate(`/admin/colleges/${c.id}`)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        {hasRole("super_admin") && (
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id, c.name)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  Page {page + 1} of {totalPages}
                </p>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

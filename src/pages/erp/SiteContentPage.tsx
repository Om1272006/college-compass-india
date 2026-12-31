import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
  SITE_CONTENT_FIELDS,
  SITE_CONTENT_DEFAULTS,
  SITE_CONTENT_STYLES_KEY,
  type FieldStyle,
  type SiteContentKey,
} from "@/lib/siteContent";
import { useSiteContent, useUpdateSiteContent } from "@/hooks/useSiteContent";
import { RichText } from "@/components/common/RichText";
import { Loader2, RotateCcw, Save, Eye, Palette } from "lucide-react";

export default function SiteContentPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const { data, isLoading, get, getStyle } = useSiteContent();
  const update = useUpdateSiteContent();

  const canEdit =
    hasRole("super_admin") ||
    hasRole("super_admin") ||
    hasRole("content_manager") ||
    hasRole("editor");

  const [form, setForm] = useState<Record<string, string>>({});
  const [formStyles, setFormStyles] = useState<Record<string, FieldStyle>>({});

  // Initialise form once data loads, but keep user-typed edits afterwards.
  useEffect(() => {
    if (!isLoading) {
      const initial: Record<string, string> = {};
      const initialStyles: Record<string, FieldStyle> = {};
      SITE_CONTENT_FIELDS.forEach((f) => {
        initial[f.key] = get(f.key);
        initialStyles[f.key] = { ...getStyle(f.key) };
      });
      setForm(initial);
      setFormStyles(initialStyles);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, data]);

  const sections = useMemo(() => {
    const map = new Map<string, typeof SITE_CONTENT_FIELDS>();
    SITE_CONTENT_FIELDS.forEach((f) => {
      if (!map.has(f.section)) map.set(f.section, []);
      map.get(f.section)!.push(f);
    });
    return Array.from(map.entries());
  }, []);

  const handleSave = async () => {
    // Strip empty strings -> use default by omitting them.
    const next: Record<string, any> = {};
    Object.entries(form).forEach(([k, v]) => {
      const trimmed = (v ?? "").trim();
      if (trimmed.length > 0) next[k] = trimmed;
    });
    // Clean styles — drop empty entries so we don't bloat the row.
    const cleanStyles: Record<string, FieldStyle> = {};
    Object.entries(formStyles).forEach(([k, s]) => {
      const entry: FieldStyle = {};
      if (s?.color) entry.color = s.color;
      if (s?.highlightColor) entry.highlightColor = s.highlightColor;
      if (s?.size && Number(s.size) > 0) entry.size = Number(s.size);
      if (Object.keys(entry).length > 0) cleanStyles[k] = entry;
    });
    if (Object.keys(cleanStyles).length > 0) {
      next[SITE_CONTENT_STYLES_KEY] = cleanStyles;
    }
    try {
      await update.mutateAsync(next);
      toast({ title: "Saved", description: "Website content updated successfully." });
    } catch (e: any) {
      toast({
        title: "Save failed",
        description: e?.message ?? "Unable to update content.",
        variant: "destructive",
      });
    }
  };

  const handleResetField = (key: SiteContentKey) => {
    setForm((prev) => ({ ...prev, [key]: SITE_CONTENT_DEFAULTS[key] }));
    setFormStyles((prev) => ({ ...prev, [key]: {} }));
  };

  const updateStyle = (key: SiteContentKey, patch: Partial<FieldStyle>) => {
    setFormStyles((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), ...patch } }));
  };

  return (
    <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Website Content</h1>
            <p className="text-sm text-muted-foreground">
              Edit the titles &amp; descriptions shown on the public homepage. Wrap a word
              with <code className="px-1 bg-muted rounded">**word**</code> to highlight it in the
              brand colour. Font sizes are fixed — only the words are editable.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <a href="/" target="_blank" rel="noreferrer">
                <Eye className="w-4 h-4 mr-2" /> Preview Site
              </a>
            </Button>
            <Button
              onClick={handleSave}
              disabled={!canEdit || update.isPending || isLoading}
            >
              {update.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Changes
            </Button>
          </div>
        </div>

        {!canEdit && (
          <Card className="p-4 border-destructive/40 bg-destructive/5 text-sm text-destructive">
            You don't have permission to edit website content. Contact a super admin to grant
            you the <strong>content_manager</strong> or <strong>editor</strong> role.
          </Card>
        )}

        {isLoading ? (
          <Card className="p-10 flex items-center justify-center text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading content…
          </Card>
        ) : (
          sections.map(([sectionName, fields]) => (
            <Card key={sectionName} className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-lg">{sectionName}</h2>
                <Badge variant="secondary">{fields.length} field{fields.length > 1 ? "s" : ""}</Badge>
              </div>

              <div className="space-y-5">
                {fields.map((f) => {
                  const value = form[f.key] ?? "";
                  const style = formStyles[f.key] ?? {};
                  const hasStyle = !!(style.color || style.highlightColor || style.size);
                  const isDefault =
                    value.trim() === SITE_CONTENT_DEFAULTS[f.key].trim() && !hasStyle;
                  return (
                    <div key={f.key} className="space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <Label htmlFor={f.key} className="font-medium">
                          {f.label}
                          {f.supportsHighlight && (
                            <span className="ml-2 text-xs text-muted-foreground font-normal">
                              (supports <code>**highlight**</code>)
                            </span>
                          )}
                        </Label>
                        {!isDefault && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleResetField(f.key)}
                            disabled={!canEdit}
                          >
                            <RotateCcw className="w-3 h-3 mr-1" /> Reset
                          </Button>
                        )}
                      </div>

                      {f.multiline ? (
                        <Textarea
                          id={f.key}
                          value={value}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, [f.key]: e.target.value }))
                          }
                          rows={3}
                          maxLength={500}
                          disabled={!canEdit}
                        />
                      ) : (
                        <Input
                          id={f.key}
                          value={value}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, [f.key]: e.target.value }))
                          }
                          maxLength={200}
                          disabled={!canEdit}
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-md border border-dashed border-border p-3 bg-muted/30">
                        <div className="space-y-1">
                          <Label className="text-xs flex items-center gap-1">
                            <Palette className="w-3 h-3" /> Text colour
                          </Label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.color || "#000000"}
                              onChange={(e) => updateStyle(f.key, { color: e.target.value })}
                              disabled={!canEdit}
                              className="w-9 h-9 rounded border border-border bg-background cursor-pointer disabled:opacity-50"
                            />
                            <Input
                              value={style.color || ""}
                              placeholder="default"
                              onChange={(e) => updateStyle(f.key, { color: e.target.value })}
                              disabled={!canEdit}
                              className="h-9 text-xs"
                            />
                          </div>
                        </div>
                        {f.supportsHighlight && (
                          <div className="space-y-1">
                            <Label className="text-xs flex items-center gap-1">
                              <Palette className="w-3 h-3" /> Highlight colour
                            </Label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={style.highlightColor || "#e8651a"}
                                onChange={(e) =>
                                  updateStyle(f.key, { highlightColor: e.target.value })
                                }
                                disabled={!canEdit}
                                className="w-9 h-9 rounded border border-border bg-background cursor-pointer disabled:opacity-50"
                              />
                              <Input
                                value={style.highlightColor || ""}
                                placeholder="brand orange"
                                onChange={(e) =>
                                  updateStyle(f.key, { highlightColor: e.target.value })
                                }
                                disabled={!canEdit}
                                className="h-9 text-xs"
                              />
                            </div>
                          </div>
                        )}
                        <div className="space-y-1">
                          <Label className="text-xs">Font size (px)</Label>
                          <Input
                            type="number"
                            min={10}
                            max={120}
                            value={style.size ?? ""}
                            placeholder="auto"
                            onChange={(e) =>
                              updateStyle(f.key, {
                                size: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                            disabled={!canEdit}
                            className="h-9 text-xs"
                          />
                        </div>
                      </div>

                      <div
                        className="text-xs text-muted-foreground border-l-2 border-primary/40 pl-3 py-1"
                        style={{
                          color: style.color || undefined,
                          fontSize: style.size ? `${style.size}px` : undefined,
                        }}
                      >
                        <span className="font-semibold mr-1">Preview:</span>
                        <RichText
                          text={value}
                          highlightClassName={
                            style.highlightColor
                              ? ""
                              : f.key === "hero.title"
                              ? "text-primary"
                              : "text-gradient"
                          }
                          highlightStyle={
                            style.highlightColor
                              ? { color: style.highlightColor }
                              : undefined
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))
        )}
    </div>
  );
}
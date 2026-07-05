import { Link } from "react-router-dom";
import { Heart, Trash2, MapPin, Star, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useWishlist } from "@/hooks/useWishlist";
import { getCollegeImage } from "@/utils/collegeImages";
import { getCollegePath } from "@/utils/collegeUrls";

interface Props {
  trigger?: React.ReactNode;
}

export function WishlistSheet({ trigger }: Props) {
  const { items, count, remove, clear } = useWishlist();

  return (
    <Sheet>
      <SheetTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="icon" className="relative" aria-label="Wishlist">
            <Heart className="w-5 h-5" />
            {count > 0 && (
              <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 text-[10px] flex items-center justify-center">
                {count}
              </Badge>
            )}
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md flex flex-col">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-primary fill-primary" />
            My Wishlist ({count})
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto -mx-6 px-6 mt-4">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <Heart className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No colleges saved yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Click the Save button on any college to add it here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.id} className="bg-card border border-border rounded-lg p-3 flex gap-3">
                  <Link to={getCollegePath(item)} className="flex-shrink-0">
                    <img
                      src={item.image_url || getCollegeImage(item.id)}
                      alt={item.name}
                      className="w-16 h-16 rounded-md object-cover"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link to={getCollegePath(item)} className="block">
                      <h4 className="font-semibold text-sm truncate hover:text-primary">{item.name}</h4>
                    </Link>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                      {(item.city || item.state) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {[item.city, item.state].filter(Boolean).join(", ")}
                        </span>
                      )}
                      {item.rating && (
                        <span className="flex items-center gap-1">
                          <Star className="w-3 h-3 text-accent fill-accent" />
                          {item.rating}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => remove(item.id)}
                    className="text-muted-foreground hover:text-destructive p-1"
                    aria-label="Remove"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {count > 0 && (
          <div className="border-t border-border pt-4 flex gap-2">
            <Button variant="outline" size="sm" onClick={clear} className="gap-2">
              <Trash2 className="w-4 h-4" /> Clear All
            </Button>
            <Link to="/compare" className="flex-1">
              <Button size="sm" className="w-full">Compare Saved</Button>
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
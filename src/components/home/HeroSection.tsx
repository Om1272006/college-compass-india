import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, GraduationCap, Building, BookOpen, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import college1 from "@/assets/college-1.jpg";
import college2 from "@/assets/college-2.jpg";
import college3 from "@/assets/college-3.jpg";
import college4 from "@/assets/college-4.jpg";
import college5 from "@/assets/college-5.jpg";
import college6 from "@/assets/college-6.jpg";

const stats = [
  { icon: Building, value: "15,000+", label: "Colleges Listed" },
  { icon: BookOpen, value: "500+", label: "Courses Available" },
  { icon: Users, value: "2M+", label: "Students Helped" },
  { icon: GraduationCap, value: "50+", label: "Entrance Exams" },
];

const collegeImages = [college1, college2, college3, college4, college5, college6];

export function HeroSection() {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/colleges?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  // Duplicate images for seamless infinite loop
  const scrollImages = [...collegeImages, ...collegeImages];

  return (
    <section className="relative overflow-hidden">
      {/* Scrolling College Collage Background */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Row 1 - scrolls left */}
        <div className="absolute top-0 left-0 w-full h-1/2 overflow-hidden">
          <div className="flex gap-4 animate-scroll-left" style={{ width: "max-content" }}>
            {scrollImages.map((img, i) => (
              <img
                key={`row1-${i}`}
                src={img}
                alt="College campus"
                className="h-[300px] w-[450px] object-cover rounded-2xl flex-shrink-0"
                loading="lazy"
              />
            ))}
          </div>
        </div>

        {/* Row 2 - scrolls right (offset) */}
        <div className="absolute bottom-0 left-0 w-full h-1/2 overflow-hidden">
          <div className="flex gap-4 animate-scroll-right" style={{ width: "max-content" }}>
            {[...scrollImages].reverse().map((img, i) => (
              <img
                key={`row2-${i}`}
                src={img}
                alt="College campus"
                className="h-[300px] w-[450px] object-cover rounded-2xl flex-shrink-0"
                loading="lazy"
              />
            ))}
          </div>
        </div>

        {/* Overlay for text readability */}
        <div className="absolute inset-0 bg-background/75 z-10" />
      </div>

      <div className="container mx-auto px-4 py-16 md:py-24 relative z-20">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-secondary px-4 py-1.5 rounded-full text-sm font-medium text-secondary-foreground mb-6 animate-fade-in">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse-soft" />
            India's Most Trusted Education Portal
          </div>

          {/* Heading */}
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-6 animate-fade-in">
            Find Your Perfect{" "}
            <span className="text-gradient">College</span> in India
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto animate-fade-in">
            Discover 15,000+ colleges across India. Compare courses, fees, placements, 
            and make informed decisions for your future.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="max-w-2xl mx-auto mb-10 animate-fade-in">
            <div className="flex flex-col sm:flex-row gap-3 p-2 bg-card rounded-xl shadow-lg border border-border">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search colleges, courses, exams..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-12 h-12 border-0 bg-transparent focus-visible:ring-0 text-base"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 px-8 shadow-orange">
                Search
              </Button>
            </div>
          </form>

          {/* Quick Links */}
          <div className="flex flex-wrap justify-center gap-2 mb-12 animate-fade-in">
            <span className="text-sm text-muted-foreground">Popular:</span>
            {["IIT", "NIT", "AIIMS", "IIM", "Top Engineering", "Top MBA"].map((term) => (
              <button
                key={term}
                onClick={() => navigate(`/colleges?search=${term}`)}
                className="text-sm text-primary hover:text-primary/80 font-medium transition-colors"
              >
                {term}
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 animate-fade-in">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center p-4 bg-card/80 backdrop-blur-sm rounded-xl">
                <div className="w-12 h-12 bg-secondary rounded-full flex items-center justify-center mx-auto mb-3">
                  <stat.icon className="w-6 h-6 text-primary" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-foreground">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

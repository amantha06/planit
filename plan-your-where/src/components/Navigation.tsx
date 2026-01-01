import { Home, Map, Users, Calendar, Plus } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const Navigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  
  const navItems = [
    { icon: Home, label: "Home", path: "/home" },
    { icon: Map, label: "Map", path: "/map" },
    { icon: Users, label: "Circles", path: "/circles" },
    { icon: Calendar, label: "Schedule", path: "/schedule" },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-sm border-t border-border z-50">
      <div className="max-w-2xl mx-auto px-2">
        <div className="flex items-center justify-around h-16 relative">
          {navItems.slice(0, 2).map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg transition-colors duration-200",
                location.pathname === item.path
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className={cn(
                "w-5 h-5 transition-transform duration-200",
                location.pathname === item.path && "scale-105"
              )} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          ))}
          
          {/* Floating Add Button - Calm primary style */}
          <Button
            size="icon"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full shadow-lg bg-primary hover:bg-primary/90 transition-all duration-200 hover:scale-105 active:scale-95"
            onClick={() => {
              if (location.pathname === "/circles") {
                window.dispatchEvent(new CustomEvent("openCreateCircle"));
              } else if (location.pathname === "/map") {
                navigate("/schedule");
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent("openAddEvent"));
                }, 100);
              } else {
                navigate("/schedule");
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent("openAddEvent"));
                }, 100);
              }
            }}
          >
            <Plus className="w-5 h-5" />
          </Button>
          
          {navItems.slice(2).map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg transition-colors duration-200",
                location.pathname === item.path
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className={cn(
                "w-5 h-5 transition-transform duration-200",
                location.pathname === item.path && "scale-105"
              )} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;

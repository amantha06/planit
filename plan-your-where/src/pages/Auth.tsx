import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Clock, Users, Shield } from "lucide-react";
import { DemoModeButton, HiddenDemoTrigger } from "@/components/DemoModeButton";

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        
        toast({
          title: "Welcome back",
          description: "You're now signed in.",
        });
        navigate("/");
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw error;
        
        toast({
          title: "Account created",
          description: "Please check your email to verify your account.",
        });
        setIsLogin(true);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: isLogin ? "Unable to sign in" : "Unable to create account",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-secondary/50 flex-col justify-between p-12">
        <div>
          <HiddenDemoTrigger>
            <img 
              src="/planit_logo.png" 
              alt="PlanIt Logo" 
              className="h-12 w-auto"
            />
          </HiddenDemoTrigger>
        </div>
        
        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-semibold text-foreground tracking-tight mb-3">
              Know when your network overlaps
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Coordinate meetups effortlessly. See estimated locations, plan trips, and connect with your circles—all with privacy you control.
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-6">
            <FeatureItem 
              icon={<Clock className="w-5 h-5" />}
              title="Time-aware"
              description="See past, present, and estimated future"
            />
            <FeatureItem 
              icon={<Users className="w-5 h-5" />}
              title="Circle-based"
              description="Share only with people you choose"
            />
            <FeatureItem 
              icon={<MapPin className="w-5 h-5" />}
              title="Trip planning"
              description="Know when friends visit your city"
            />
            <FeatureItem 
              icon={<Shield className="w-5 h-5" />}
              title="Privacy-first"
              description="Approve before any location is shared"
            />
          </div>
        </div>
        
        <p className="text-sm text-muted-foreground">
          Your data stays yours. We never sell location information.
        </p>
      </div>

      {/* Right side - Auth form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8 text-center">
            <HiddenDemoTrigger>
              <img 
                src="/planit_logo.png" 
                alt="PlanIt Logo" 
                className="h-10 w-auto mx-auto mb-3"
              />
            </HiddenDemoTrigger>
            <p className="text-sm text-muted-foreground">
              Know when your network overlaps
            </p>
          </div>

          {/* Tab switcher */}
          <div className="flex gap-1 p-1 bg-secondary rounded-lg mb-8">
            <button
              type="button"
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2.5 px-4 text-sm font-medium rounded-md transition-all duration-200 ${
                isLogin 
                  ? "bg-card text-foreground shadow-sm" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2.5 px-4 text-sm font-medium rounded-md transition-all duration-200 ${
                !isLogin 
                  ? "bg-card text-foreground shadow-sm" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Create account
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleAuth} className="space-y-5">
            {!isLogin && (
              <div className="space-y-2 animate-fade-in">
                <Label htmlFor="name" className="text-sm font-medium">
                  Name
                </Label>
                <Input
                  id="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11"
                  autoComplete="name"
                />
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11"
                autoComplete="email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="h-11"
                autoComplete={isLogin ? "current-password" : "new-password"}
              />
              {!isLogin && (
                <p className="text-xs text-muted-foreground">
                  At least 6 characters
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-11 font-medium"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {isLogin ? "Signing in..." : "Creating account..."}
                </span>
              ) : (
                isLogin ? "Sign in" : "Create account"
              )}
            </Button>

            {/* Demo Mode */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Or</span>
              </div>
            </div>

            <div className="flex justify-center">
              <DemoModeButton />
            </div>
          </form>

          {/* Footer on mobile */}
          <div className="lg:hidden mt-8 pt-6 border-t border-border">
            <p className="text-xs text-muted-foreground text-center">
              Your data stays yours. We never sell location information.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Feature item component
function FeatureItem({ 
  icon, 
  title, 
  description 
}: { 
  icon: React.ReactNode; 
  title: string; 
  description: string;
}) {
  return (
    <div className="space-y-2">
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
        {icon}
      </div>
      <h3 className="font-medium text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

export default Auth;

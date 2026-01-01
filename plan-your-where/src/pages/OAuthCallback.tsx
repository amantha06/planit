import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { calendarService } from "@/services/calendarService";
import { Card } from "@/components/ui/card";

const OAuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  useEffect(() => {
    const handleCallback = async () => {
      if (error) {
        console.error("OAuth error:", error);
        navigate("/schedule?error=oauth_failed");
        return;
      }

      if (code) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            // Handle the OAuth callback
            await calendarService.handleOAuthCallback(code, session.user.id);
            navigate("/schedule?success=calendar_connected");
          } else {
            navigate("/auth");
          }
        } catch (err) {
          console.error("Error handling OAuth callback:", err);
          navigate("/schedule?error=connection_failed");
        }
      } else {
        navigate("/schedule");
      }
    };

    handleCallback();
  }, [code, error, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Card className="p-8 max-w-sm">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <h2 className="text-lg font-semibold mb-2">Connecting Calendar...</h2>
          <p className="text-sm text-muted-foreground">
            Please wait while we connect your Google Calendar
          </p>
        </div>
      </Card>
    </div>
  );
};

export default OAuthCallback;


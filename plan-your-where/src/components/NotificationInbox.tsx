/**
 * Notification Inbox - In-app notifications for demos
 * Shows network overlaps, friend requests, predictions
 */

import { useState } from "react";
import { Bell, Users, MapPin, Calendar, Check, X, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDemo, DemoNotification } from "@/contexts/DemoContext";
import { formatDistanceToNow, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const NotificationIcon = ({ type }: { type: DemoNotification["type"] }) => {
  switch (type) {
    case "network_overlap":
      return <Users className="w-4 h-4 text-accent" />;
    case "friend_request":
      return <Users className="w-4 h-4 text-primary" />;
    case "prediction_ready":
      return <MapPin className="w-4 h-4 text-accent" />;
    case "trip_reminder":
      return <Calendar className="w-4 h-4 text-primary" />;
    default:
      return <Bell className="w-4 h-4 text-muted-foreground" />;
  }
};

const NotificationBadgeColor = {
  network_overlap: "bg-accent/10 text-accent border-accent/30",
  friend_request: "bg-primary/10 text-primary border-primary/30",
  prediction_ready: "bg-accent/10 text-accent border-accent/30",
  trip_reminder: "bg-primary/10 text-primary border-primary/30",
};

export function NotificationInbox() {
  const { notifications, unreadCount, markNotificationRead, isDemo } = useDemo();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const handleNotificationClick = (notification: DemoNotification) => {
    markNotificationRead(notification.id);
    
    // Navigate based on notification type
    switch (notification.type) {
      case "network_overlap":
        navigate("/home");
        break;
      case "friend_request":
        navigate("/circles");
        break;
      case "prediction_ready":
        navigate("/map");
        break;
      case "trip_reminder":
        navigate("/home");
        break;
    }
    
    setIsOpen(false);
  };

  const handleMarkAllRead = () => {
    notifications.forEach(n => markNotificationRead(n.id));
  };

  // Don't show if not in demo mode
  if (!isDemo) return null;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-accent text-[10px] font-bold text-white rounded-full flex items-center justify-center animate-pulse-soft">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        align="end" 
        className="w-80 p-0"
        sideOffset={8}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground">Notifications</h3>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground h-7"
              onClick={handleMarkAllRead}
            >
              <Check className="w-3 h-3 mr-1" />
              Mark all read
            </Button>
          )}
        </div>

        {/* Notification list */}
        <ScrollArea className="max-h-80">
          {notifications.length === 0 ? (
            <div className="p-6 text-center">
              <Bell className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  className={cn(
                    "w-full p-4 text-left hover:bg-secondary/50 transition-colors",
                    !notification.is_read && "bg-accent/5"
                  )}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex gap-3">
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                      NotificationBadgeColor[notification.type]
                    )}>
                      <NotificationIcon type={notification.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn(
                          "text-sm",
                          !notification.is_read && "font-medium"
                        )}>
                          {notification.title}
                        </p>
                        {!notification.is_read && (
                          <div className="w-2 h-2 bg-accent rounded-full flex-shrink-0 mt-1.5" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        {formatDistanceToNow(parseISO(notification.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        {notifications.length > 0 && (
          <div className="px-4 py-2 border-t border-border">
            <p className="text-xs text-muted-foreground text-center">
              Demo notifications · Real-time in production
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Notification Toast Trigger - Simulates push notifications during demo
 */
export function useDemoNotifications() {
  const { isDemo, addNotification } = useDemo();

  const triggerOverlapNotification = (contactName: string, city: string, days: number) => {
    if (!isDemo) return;
    
    addNotification({
      type: "network_overlap",
      title: "Network Overlap Detected!",
      message: `${contactName} will be in ${city}. ${days} days overlap!`,
      is_read: false,
      data: { contact_name: contactName, city, days },
    });
  };

  const triggerFriendRequestNotification = (name: string) => {
    if (!isDemo) return;
    
    addNotification({
      type: "friend_request",
      title: "New Connection Request",
      message: `${name} wants to connect with you`,
      is_read: false,
      data: { name },
    });
  };

  const triggerPredictionNotification = (count: number) => {
    if (!isDemo) return;
    
    addNotification({
      type: "prediction_ready",
      title: "Predictions Updated",
      message: `${count} new location predictions generated`,
      is_read: false,
      data: { count },
    });
  };

  return {
    triggerOverlapNotification,
    triggerFriendRequestNotification,
    triggerPredictionNotification,
  };
}

export default NotificationInbox;


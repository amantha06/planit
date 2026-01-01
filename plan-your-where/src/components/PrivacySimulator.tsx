/**
 * Privacy Simulator - Debug panel for demo mode
 * Shows privacy controls and their immediate effect on map markers
 */

import { useState } from "react";
import { Settings, Shield, Eye, EyeOff, MapPin, Clock, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useDemo } from "@/contexts/DemoContext";
import { cn } from "@/lib/utils";

export function PrivacySimulator() {
  const { isDemo, privacySettings, updatePrivacySettings } = useDemo();
  const [isOpen, setIsOpen] = useState(false);

  // Don't show if not in demo mode
  if (!isDemo) return null;

  const getGranularityLabel = () => {
    switch (privacySettings.locationGranularity) {
      case "exact": return "Exact address";
      case "neighborhood": return "Neighborhood";
      case "city": return "City only";
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 border-dashed"
        >
          <Shield className="w-4 h-4 text-accent" />
          <span className="hidden sm:inline">Privacy</span>
          <Badge variant="secondary" className="text-[10px] px-1.5">
            Demo
          </Badge>
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        align="end" 
        className="w-80 p-0"
        sideOffset={8}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-border bg-secondary/30">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-foreground">Privacy Simulator</h3>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            See how privacy settings affect what others see
          </p>
        </div>

        <div className="p-4 space-y-4">
          {/* Share Live Location */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {privacySettings.shareLiveLocation ? (
                <Eye className="w-4 h-4 text-primary" />
              ) : (
                <EyeOff className="w-4 h-4 text-muted-foreground" />
              )}
              <Label htmlFor="live-location" className="font-normal">
                Share Live Location
              </Label>
            </div>
            <Switch
              id="live-location"
              checked={privacySettings.shareLiveLocation}
              onCheckedChange={(checked) => 
                updatePrivacySettings({ shareLiveLocation: checked })
              }
            />
          </div>

          {/* Share Predictions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {privacySettings.sharePredictions ? (
                <MapPin className="w-4 h-4 text-accent" />
              ) : (
                <MapPin className="w-4 h-4 text-muted-foreground" />
              )}
              <Label htmlFor="predictions" className="font-normal">
                Share Predictions
              </Label>
            </div>
            <Switch
              id="predictions"
              checked={privacySettings.sharePredictions}
              onCheckedChange={(checked) => 
                updatePrivacySettings({ sharePredictions: checked })
              }
            />
          </div>

          {/* Require Approval */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {privacySettings.requireApproval ? (
                <Check className="w-4 h-4 text-warning" />
              ) : (
                <Check className="w-4 h-4 text-muted-foreground" />
              )}
              <Label htmlFor="approval" className="font-normal">
                Require Approval
              </Label>
            </div>
            <Switch
              id="approval"
              checked={privacySettings.requireApproval}
              onCheckedChange={(checked) => 
                updatePrivacySettings({ requireApproval: checked })
              }
            />
          </div>

          <Separator />

          {/* Location Granularity */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" />
              <Label className="font-medium">Location Granularity</Label>
            </div>
            <RadioGroup
              value={privacySettings.locationGranularity}
              onValueChange={(value: "exact" | "neighborhood" | "city") => 
                updatePrivacySettings({ locationGranularity: value })
              }
              className="grid grid-cols-3 gap-2"
            >
              <Label
                htmlFor="exact"
                className={cn(
                  "flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent/10 hover:border-accent/50 cursor-pointer transition-colors",
                  privacySettings.locationGranularity === "exact" && "border-primary bg-primary/5"
                )}
              >
                <RadioGroupItem value="exact" id="exact" className="sr-only" />
                <MapPin className="w-4 h-4 mb-1" />
                <span className="text-xs">Exact</span>
              </Label>
              <Label
                htmlFor="neighborhood"
                className={cn(
                  "flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent/10 hover:border-accent/50 cursor-pointer transition-colors",
                  privacySettings.locationGranularity === "neighborhood" && "border-primary bg-primary/5"
                )}
              >
                <RadioGroupItem value="neighborhood" id="neighborhood" className="sr-only" />
                <div className="w-4 h-4 mb-1 rounded-full border-2 border-current" />
                <span className="text-xs">Area</span>
              </Label>
              <Label
                htmlFor="city"
                className={cn(
                  "flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent/10 hover:border-accent/50 cursor-pointer transition-colors",
                  privacySettings.locationGranularity === "city" && "border-primary bg-primary/5"
                )}
              >
                <RadioGroupItem value="city" id="city" className="sr-only" />
                <div className="w-4 h-4 mb-1 rounded border-2 border-current" />
                <span className="text-xs">City</span>
              </Label>
            </RadioGroup>
          </div>

          <Separator />

          {/* Current Settings Summary */}
          <Card className="p-3 bg-secondary/30">
            <p className="text-xs font-medium text-foreground mb-2">
              What others see:
            </p>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li className="flex items-center gap-1.5">
                {privacySettings.shareLiveLocation ? (
                  <Check className="w-3 h-3 text-primary" />
                ) : (
                  <span className="w-3 h-3 text-destructive">✗</span>
                )}
                {privacySettings.shareLiveLocation 
                  ? `Live location (${getGranularityLabel()})`
                  : "Live location hidden"
                }
              </li>
              <li className="flex items-center gap-1.5">
                {privacySettings.sharePredictions ? (
                  <Check className="w-3 h-3 text-accent" />
                ) : (
                  <span className="w-3 h-3 text-destructive">✗</span>
                )}
                {privacySettings.sharePredictions 
                  ? `Future predictions${privacySettings.requireApproval ? " (after approval)" : ""}`
                  : "Predictions hidden"
                }
              </li>
            </ul>
          </Card>

          {/* Note */}
          <p className="text-xs text-muted-foreground text-center">
            Changes apply immediately to map view
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Privacy Status Badge - Shows current privacy level inline
 */
export function PrivacyStatusBadge() {
  const { isDemo, privacySettings } = useDemo();

  if (!isDemo) return null;

  const isFullySharing = privacySettings.shareLiveLocation && privacySettings.sharePredictions;
  const isPartiallySharing = privacySettings.shareLiveLocation || privacySettings.sharePredictions;

  if (isFullySharing) {
    return (
      <Badge variant="outline" className="bg-primary/5 text-primary border-primary/30">
        <Eye className="w-3 h-3 mr-1" />
        Sharing
      </Badge>
    );
  }

  if (isPartiallySharing) {
    return (
      <Badge variant="outline" className="bg-warning/5 text-warning border-warning/30">
        <Shield className="w-3 h-3 mr-1" />
        Limited
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="bg-muted text-muted-foreground">
      <EyeOff className="w-3 h-3 mr-1" />
      Private
    </Badge>
  );
}

export default PrivacySimulator;


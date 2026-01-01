import { useState, useRef, useEffect, useCallback } from "react";
import { MapPin, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

interface LocationSuggestion {
  id: string;
  place_name: string;
  center: [number, number]; // [longitude, latitude]
  context?: Array<{ id: string; text: string }>;
}

interface SelectedLocation {
  name: string;
  latitude: number;
  longitude: number;
}

interface LocationAutocompleteProps {
  value?: string;
  onLocationSelect: (location: SelectedLocation | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function LocationAutocomplete({
  value,
  onLocationSelect,
  placeholder = "Search for a location...",
  className,
  disabled = false,
}: LocationAutocompleteProps) {
  const [query, setQuery] = useState(value || "");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout>();

  // Fetch suggestions from Mapbox Geocoding API
  const fetchSuggestions = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSuggestions([]);
      return;
    }

    if (!MAPBOX_TOKEN) {
      console.error("Mapbox token not configured");
      return;
    }

    setIsLoading(true);
    try {
      const endpoint = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
        searchQuery
      )}.json`;
      
      const params = new URLSearchParams({
        access_token: MAPBOX_TOKEN,
        autocomplete: "true",
        limit: "5",
        types: "place,locality,neighborhood,address,poi",
        language: "en",
      });

      const response = await fetch(`${endpoint}?${params}`);
      if (!response.ok) throw new Error("Failed to fetch suggestions");

      const data = await response.json();
      setSuggestions(data.features || []);
      setIsOpen(true);
      setSelectedIndex(-1);
    } catch (error) {
      console.error("Error fetching location suggestions:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(query);
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, fetchSuggestions]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || suggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case "Enter":
        e.preventDefault();
        if (selectedIndex >= 0 && suggestions[selectedIndex]) {
          handleSelect(suggestions[selectedIndex]);
        }
        break;
      case "Escape":
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  // Handle selection
  const handleSelect = (suggestion: LocationSuggestion) => {
    const [longitude, latitude] = suggestion.center;
    const location: SelectedLocation = {
      name: suggestion.place_name,
      latitude,
      longitude,
    };

    setQuery(suggestion.place_name);
    setSuggestions([]);
    setIsOpen(false);
    setSelectedIndex(-1);
    onLocationSelect(location);
  };

  // Clear selection
  const handleClear = () => {
    setQuery("");
    setSuggestions([]);
    onLocationSelect(null);
    inputRef.current?.focus();
  };

  // Format suggestion for display
  const formatSuggestion = (suggestion: LocationSuggestion) => {
    const parts = suggestion.place_name.split(", ");
    const primary = parts[0];
    const secondary = parts.slice(1).join(", ");
    return { primary, secondary };
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value) {
              onLocationSelect(null);
            }
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="pl-10 pr-10"
          autoComplete="off"
        />
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground animate-spin" />
        )}
        {!isLoading && query && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Dropdown suggestions */}
      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-elevated overflow-hidden">
          <ul className="py-1 max-h-60 overflow-auto">
            {suggestions.map((suggestion, index) => {
              const { primary, secondary } = formatSuggestion(suggestion);
              const isSelected = index === selectedIndex;

              return (
                <li key={suggestion.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(suggestion)}
                    className={cn(
                      "w-full px-3 py-2.5 text-left flex items-start gap-3 transition-colors",
                      isSelected
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted/50"
                    )}
                  >
                    <MapPin
                      className={cn(
                        "w-4 h-4 mt-0.5 flex-shrink-0",
                        isSelected ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "font-medium text-sm truncate",
                          isSelected ? "text-primary" : "text-foreground"
                        )}
                      >
                        {primary}
                      </p>
                      {secondary && (
                        <p className="text-xs text-muted-foreground truncate">
                          {secondary}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="px-3 py-2 bg-muted/30 border-t border-border">
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <span>Powered by</span>
              <span className="font-medium">Mapbox</span>
            </p>
          </div>
        </div>
      )}

      {/* No results message */}
      {isOpen && query.length >= 2 && suggestions.length === 0 && !isLoading && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-elevated p-4">
          <p className="text-sm text-muted-foreground text-center">
            No locations found for "{query}"
          </p>
        </div>
      )}
    </div>
  );
}

export type { SelectedLocation };


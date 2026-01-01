import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { predictionService } from "@/services/predictionService";

/**
 * Hook to automatically generate and refresh predictions
 */
export function usePredictions(userId: string | undefined, enabled: boolean = true) {
  const queryClient = useQueryClient();

  // Generate predictions
  const { data: predictions, isLoading } = useQuery({
    queryKey: ["predictions", userId],
    queryFn: async () => {
      if (!userId) return [];
      return await predictionService.generatePredictions(userId, 24);
    },
    enabled: enabled && !!userId,
    refetchInterval: 60 * 60 * 1000, // Regenerate every hour
  });

  // Also fetch existing predictions
  const { data: existingPredictions } = useQuery({
    queryKey: ["existingPredictions", userId],
    queryFn: async () => {
      if (!userId) return [];
      const now = new Date();
      const future = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      return await predictionService.getPredictions(userId, now, future);
    },
    enabled: enabled && !!userId,
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });

  return {
    predictions: existingPredictions || predictions || [],
    isLoading,
  };
}


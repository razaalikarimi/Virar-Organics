"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled app error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafcf9] px-4 text-center">
      <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
      <h1 className="text-2xl font-bold text-gray-900">Something went wrong</h1>
      <p className="text-gray-500 mt-2 max-w-md text-sm">
        An unexpected error occurred. Please try again.
      </p>
      <Button
        onClick={reset}
        className="mt-6 bg-green-600 hover:bg-green-700 text-white"
      >
        Try Again
      </Button>
    </div>
  );
}

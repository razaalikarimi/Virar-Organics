import Link from "next/link";
import { Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafcf9] px-4 text-center">
      <Leaf className="h-12 w-12 text-green-600 mb-4" />
      <h1 className="text-4xl font-bold text-gray-900">404 — Page Not Found</h1>
      <p className="text-gray-500 mt-2 max-w-md">
        The page you are looking for doesn&apos;t exist or has been moved.
      </p>
      <Link href="/">
        <Button className="mt-6 bg-green-600 hover:bg-green-700 text-white">
          Back to Virar Organics
        </Button>
      </Link>
    </div>
  );
}

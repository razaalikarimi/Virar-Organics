import { Navbar } from "@/components/store/Navbar";
import { Leaf } from "lucide-react";
import Link from "next/link";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#fafcf9]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-green-100 bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <div className="flex items-center gap-2 text-green-700 font-semibold">
            <Leaf className="h-4 w-4 text-green-600" />
            <span>Virar Organics</span>
          </div>
          <p>100% Certified Organic Foods • Virar, Maharashtra</p>
          <div className="flex gap-4">
            <Link href="/enquiry" className="hover:text-green-700">
              Bulk Orders
            </Link>
            <Link href="/orders" prefetch={false} className="hover:text-green-700">
              My Orders
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

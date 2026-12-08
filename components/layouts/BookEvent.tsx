"use client";
import Image from "next/image";
import Link from "next/link";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getAccountHref } from "@/lib/current-user";

export default function BookEvent() {
  const { isLoggedIn, user } = useCurrentUser();
  const accountHref = getAccountHref(user);

  return (
    <section className="py-20 bg-[#0047AB]">
      <div className="max-w-4xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="max-w-md">
          <h2 className="text-4xl font-bold mb-4 text-white leading-tight">
            Book Your Perfect Event Today
          </h2>
          <p className="text-white mb-8 text-sm">
            {isLoggedIn
              ? "Continue planning from your account and reserve the ideal venue for your next event."
              : "Join us now to explore and reserve the ideal venue for your next event."}
          </p>
          <div className="flex gap-4">
            <Link
              href={isLoggedIn ? accountHref : "/signup"}
              className="px-4 py-2 bg-white text-[#081127] hover:bg-gray-100 rounded-md font-medium text-sm"
            >
              {isLoggedIn ? "Open dashboard" : "Sign up"}
            </Link>
            {!isLoggedIn && (
              <Link
                href="/login"
                className="px-4 py-2 bg-transparent border border-white hover:bg-white hover:text-[#081127] text-white rounded-md font-medium text-sm transition-colors"
              >
                Login
              </Link>
            )}
          </div>
        </div>
        <div>
          <Image
            src="/bookEvent.webp"
            alt="bookEvent"
            className="w-[400px] h-[300px] object-contain"
            width={400}
            height={300}
            sizes="(max-width: 768px) 100vw, 400px"
          />
        </div>
      </div>
    </section>
  );
}
